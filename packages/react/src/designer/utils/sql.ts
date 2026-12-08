/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/utils/sql.js`（15,607 B，逐行对照）。
 *
 * SQL 导出：把设计器规则树转成 MySQL 建表语句，并支持「旧表结构 → 新表结构」的 ALTER 差分。
 * 纯函数、无框架依赖；`_fc:` 标记写在列注释里，用于跨版本稳定匹配同一字段（重命名也能识别）。
 *
 * 类型策略：上游是 JS，这里只补参数/返回值类型（不做逻辑改写），保持行为逐行一致。
 */
const DEFAULT_DECIMAL = { precision: 10, scale: 2 };
const FC_ID_MARKER = '|_fc:';
const SYSTEM_COLUMNS = new Set(['id', 'parent_id']);

function sanitizeName(name: any, fallback = 'fc_form') {
    const value = String(name || '')
        .trim()
        .replace(/[^a-zA-Z0-9_\u4e00-\u9fa5]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');
    return value || fallback;
}

function escapeComment(text: any) {
    return String(text || '')
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "''");
}

function unescapeComment(text: any) {
    return String(text || '')
        .replace(/\\'/g, "'")
        .replace(/\\\\/g, '\\');
}

function parseTypeName(value: any) {
    const raw = String(value).toLowerCase().trim();
    return (raw.includes('|') ? raw.split('|')[0].trim() : raw) || 'string';
}

function normalizeSqlTypeConfig(value: any) {
    if (value == null || value === '') {
        return { type: 'string' };
    }
    if (typeof value === 'string') {
        const type = parseTypeName(value);
        return type === 'decimal' ? { type: 'decimal', ...DEFAULT_DECIMAL } : { type };
    }
    if (typeof value === 'object' && value.type) {
        const type = parseTypeName(value.type);
        if (type === 'decimal') {
            return {
                type: 'decimal',
                precision: value.precision ?? DEFAULT_DECIMAL.precision,
                scale: value.scale ?? DEFAULT_DECIMAL.scale,
            };
        }
        return { type };
    }
    return { type: 'string' };
}

function resolveSqlType(rule: any, dragRule: any) {
    let sqlType = dragRule?.sqlType;
    if (typeof sqlType === 'function') {
        sqlType = sqlType(rule);
    }
    return sqlType ? normalizeSqlTypeConfig(sqlType) : { type: 'string' };
}

function getDragRule(rule: any, dragRuleList: any) {
    return rule._menu || dragRuleList?.[rule._fc_drag_tag] || dragRuleList?.[rule.type];
}

function resolveTitle(rule: any, getTitle: any) {
    if (typeof getTitle === 'function') {
        const title = getTitle(rule);
        if (title) {
            return title;
        }
    }
    return rule.field;
}

function getSubFormType(rule: any, dragRule: any) {
    if (rule.type === 'fcJson') {
        const type = rule.props?.type;
        if (type === 'array' || type === 'object') {
            return type;
        }
        return '';
    }
    const subForm = dragRule?.subForm;
    return subForm === 'array' || subForm === 'object' ? subForm : '';
}

function isColumnContainer(rule: any) {
    const tag = rule._fc_drag_tag || rule.type;
    return tag === 'tableFormColumn' || tag === 'stepFormItem';
}

function getSubFormChildren(rule: any) {
    const props = rule.props || {};
    if (Array.isArray(props.rule) && props.rule.length) {
        return props.rule;
    }
    if (Array.isArray(props.columns) && props.columns.length) {
        return props.columns.reduce((list: any, column: any) => list.concat(column.rule || []), []);
    }
    if (Array.isArray(props.steps) && props.steps.length) {
        return props.steps.reduce((list: any, step: any) => list.concat(step.rule || []), []);
    }
    if (Array.isArray(rule.children) && rule.children.length) {
        if (isColumnContainer(rule.children[0])) {
            return rule.children.reduce((list: any, item: any) => list.concat(item.children || []), []);
        }
        return rule.children;
    }
    return [];
}

function isSubFormContainer(rule: any, dragRule: any) {
    return !!getSubFormType(rule, dragRule) && getSubFormChildren(rule).length > 0;
}

function isRequired(rule: any) {
    return !!rule.$required;
}

function typeToColumnDef(typeInfo: any, options: any = {}) {
    if (options.primary) {
        return 'INT NOT NULL AUTO_INCREMENT';
    }
    const config = normalizeSqlTypeConfig(typeInfo);
    const nullability = options.required ? 'NOT NULL' : 'NULL';
    let def;
    switch (config.type) {
        case 'decimal':
            def = `DECIMAL(${config.precision},${config.scale})`;
            break;
        case 'float':
            def = 'DOUBLE';
            break;
        case 'number':
            def = 'INT';
            break;
        case 'date':
            def = 'TIMESTAMP';
            break;
        case 'boolean':
            def = 'TINYINT(1)';
            break;
        case 'object':
        case 'array':
            def = 'JSON';
            break;
        case 'text':
            def = 'TEXT';
            break;
        default:
            def = 'VARCHAR(255)';
    }
    return `${def} ${nullability}`;
}

function formatColumnComment(title: any, fcId: any) {
    const value = fcId ? `${title || ''}${FC_ID_MARKER}${fcId}` : title || '';
    return escapeComment(value);
}

function parseColumnComment(comment: any) {
    const text = unescapeComment(comment || '');
    const idx = text.lastIndexOf(FC_ID_MARKER);
    if (idx > -1) {
        return {
            title: text.slice(0, idx),
            fcId: text.slice(idx + FC_ID_MARKER.length),
        };
    }
    return { title: text, fcId: '' };
}

function enrichColumnMeta(column: any) {
    if (column.title != null && column.fcId != null) {
        return column;
    }
    const parsed = parseColumnComment(column.comment || column.title || '');
    column.title = column.title ?? (parsed.title || column.field);
    column.fcId = column.fcId || parsed.fcId || '';
    return column;
}

function buildColumnFragment(column: any) {
    enrichColumnMeta(column);
    const def = column.def || typeToColumnDef(column.type, column);
    return `\`${column.field}\` ${def} COMMENT '${formatColumnComment(column.title || column.field, column.fcId)}'`;
}

function parseCreateTableSQL(sql: any) {
    if (!sql || typeof sql !== 'string') {
        return null;
    }
    const nameMatch = sql.match(/CREATE\s+TABLE\s+`([^`]+)`/i);
    const bodyMatch = sql.match(/\(\s*([\s\S]*?)\s*PRIMARY\s+KEY/is);
    if (!nameMatch || !bodyMatch) {
        return null;
    }
    const columns: any[] = [];
    bodyMatch[1].split('\n').forEach(line => {
        const trimmed = line.trim().replace(/,$/, '');
        if (!trimmed.startsWith('`')) {
            return;
        }
        const colMatch = trimmed.match(/^`([^`]+)`\s+(.+?)\s+COMMENT\s+'((?:[^'\\]|\\.)*)'\s*$/i);
        if (!colMatch) {
            return;
        }
        const [, field, def, commentRaw] = colMatch;
        const comment = unescapeComment(commentRaw);
        const { title, fcId } = parseColumnComment(comment);
        columns.push({ field, def: def.trim(), comment, title, fcId });
    });
    if (!columns.length) {
        return null;
    }
    const commentMatch = sql.match(/COMMENT='((?:[^'\\]|\\.)*)'\s*;/);
    return {
        name: nameMatch[1],
        comment: commentMatch ? unescapeComment(commentMatch[1]) : nameMatch[1],
        columns,
    };
}

function parseSqlTableList(tables: any) {
    const parsed: any[] = [];
    const failed = new Set();
    (tables || []).forEach((item: any) => {
        const schema = item?.sql ? parseCreateTableSQL(item.sql) : null;
        if (schema) {
            parsed.push(schema);
            return;
        }
        if (item?.name) {
            failed.add(item.name);
        }
    });
    return { parsed, failed };
}

function columnSignature(column: any) {
    enrichColumnMeta(column);
    return `${column.def}::${column.title}`;
}

function indexBusinessColumns(columns: any) {
    const byFcId = new Map();
    const byField = new Map();
    (columns || []).forEach((column: any) => {
        enrichColumnMeta(column);
        if (SYSTEM_COLUMNS.has(column.field)) {
            return;
        }
        byField.set(column.field, column);
        if (column.fcId) {
            byFcId.set(column.fcId, column);
        }
    });
    return { byFcId, byField };
}

function diffTableColumns(name: any, oldSchema: any, newSchema: any) {
    const alters: any[] = [];
    const oldIndex = indexBusinessColumns(oldSchema.columns);
    const newIndex = indexBusinessColumns(newSchema.columns);
    const matchedOldFcIds = new Set();
    const matchedNewFcIds = new Set();
    const matchedOldFields = new Set();
    const matchedNewFields = new Set();

    newIndex.byFcId.forEach((newCol, fcId) => {
        const oldCol = oldIndex.byFcId.get(fcId);
        if (!oldCol) {
            return;
        }
        matchedOldFcIds.add(fcId);
        matchedNewFcIds.add(fcId);
        matchedOldFields.add(oldCol.field);
        matchedNewFields.add(newCol.field);
        if (oldCol.field !== newCol.field) {
            alters.push({
                name,
                action: 'renameColumn',
                field: newCol.field,
                sql: `ALTER TABLE \`${name}\` CHANGE COLUMN \`${oldCol.field}\` ${buildColumnFragment(newCol)};`,
            });
            return;
        }
        if (columnSignature(oldCol) !== columnSignature(newCol)) {
            alters.push({
                name,
                action: 'modifyColumn',
                field: newCol.field,
                sql: `ALTER TABLE \`${name}\` MODIFY COLUMN ${buildColumnFragment(newCol)};`,
            });
        }
    });

    newIndex.byFcId.forEach((newCol, fcId) => {
        if (matchedNewFcIds.has(fcId)) {
            return;
        }
        matchedNewFields.add(newCol.field);
        alters.push({
            name,
            action: 'addColumn',
            field: newCol.field,
            sql: `ALTER TABLE \`${name}\` ADD COLUMN ${buildColumnFragment(newCol)};`,
        });
    });

    oldIndex.byFcId.forEach((oldCol, fcId) => {
        if (matchedOldFcIds.has(fcId)) {
            return;
        }
        matchedOldFields.add(oldCol.field);
        alters.push({
            name,
            action: 'dropColumn',
            field: oldCol.field,
            sql: `ALTER TABLE \`${name}\` DROP COLUMN \`${oldCol.field}\`;`,
        });
    });

    newIndex.byField.forEach((newCol, field) => {
        if (newCol.fcId || matchedNewFields.has(field)) {
            return;
        }
        matchedNewFields.add(field);
        alters.push({
            name,
            action: 'addColumn',
            field,
            sql: `ALTER TABLE \`${name}\` ADD COLUMN ${buildColumnFragment(newCol)};`,
        });
    });

    oldIndex.byField.forEach((oldCol, field) => {
        if (oldCol.fcId || matchedOldFields.has(field)) {
            return;
        }
        if (!newIndex.byField.has(field)) {
            alters.push({
                name,
                action: 'dropColumn',
                field,
                sql: `ALTER TABLE \`${name}\` DROP COLUMN \`${field}\`;`,
            });
            return;
        }
        const newCol = newIndex.byField.get(field);
        matchedOldFields.add(field);
        matchedNewFields.add(field);
        if (columnSignature(oldCol) !== columnSignature(newCol)) {
            alters.push({
                name,
                action: 'modifyColumn',
                field,
                sql: `ALTER TABLE \`${name}\` MODIFY COLUMN ${buildColumnFragment(newCol)};`,
            });
        }
    });

    return alters;
}

export function diffSqlAlter(oldTables: any, newTables: any) {
    const { parsed: oldSchemas, failed: oldFailed } = parseSqlTableList(oldTables);
    const { parsed: newSchemas, failed: newFailed } = parseSqlTableList(newTables);
    const skipTables = new Set([...oldFailed, ...newFailed]);
    const oldMap = new Map(oldSchemas.map(item => [item.name, item]));
    const newMap = new Map(newSchemas.map(item => [item.name, item]));
    const newSqlMap = new Map((newTables || []).map((item: any) => [item.name, item.sql]));
    const alters: any[] = [];

    oldMap.forEach((_, name) => {
        if (skipTables.has(name) || newMap.has(name)) {
            return;
        }
        alters.push({ name, action: 'dropTable', sql: `DROP TABLE \`${name}\`;` });
    });

    newMap.forEach((schema, name) => {
        if (skipTables.has(name) || oldMap.has(name)) {
            return;
        }
        alters.push({
            name,
            action: 'createTable',
            sql: newSqlMap.get(name) || generateCreateTableSQL(schema),
        });
    });

    newMap.forEach((newSchema, name) => {
        if (skipTables.has(name) || !oldMap.has(name)) {
            return;
        }
        alters.push(...diffTableColumns(name, oldMap.get(name), newSchema));
    });

    return alters;
}

export function sqlAlterTemplate(oldTables: any, rules: any, dragRuleList: any, options: any = {}) {
    return diffSqlAlter(oldTables, sqlTemplate(rules, dragRuleList, options));
}

function generateCreateTableSQL(table: any) {
    const columnLines = table.columns.map((column: any) => `  ${buildColumnFragment(column)}`);
    const comment = escapeComment(table.comment || table.name);
    return `CREATE TABLE \`${table.name}\` (\n${columnLines.join(',\n')},\n  PRIMARY KEY (\`id\`)\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='${comment}';`;
}

function createTable(name: any, comment: any) {
    return {
        name,
        comment: comment || name,
        columns: [{ field: 'id', type: 'number', title: 'ID', primary: true } as any],
        subTables: [],
    };
}

function processRule(item: any, dragRuleList: any, table: any, getTitle: any) {
    if (typeof item === 'string') {
        return;
    }
    if (item.type === 'DragBox') {
        walkRules(item.children, dragRuleList, table, getTitle);
        return;
    }
    if (item.type === 'DragTool') {
        if (item.children?.[0]) {
            processRule(item.children[0], dragRuleList, table, getTitle);
        }
        return;
    }

    const rule = item;
    const dragRule = getDragRule(rule, dragRuleList);

    if (!rule.field) {
        const subChildren = getSubFormChildren(rule);
        if (subChildren.length) {
            walkRules(subChildren, dragRuleList, table, getTitle);
        } else if (rule.children?.length) {
            walkRules(rule.children, dragRuleList, table, getTitle);
        }
        return;
    }

    const title = resolveTitle(rule, getTitle);
    const columnBase = {
        field: rule.field,
        title,
        fcId: rule._fc_id,
        required: isRequired(rule),
    };

    if (isSubFormContainer(rule, dragRule)) {
        table.columns.push({
            ...columnBase,
            type: normalizeSqlTypeConfig(getSubFormType(rule, dragRule)),
        });
        const subTable = createTable(`${table.name}_${sanitizeName(rule.field, 'detail')}`, title);
        subTable.columns.push({
            field: 'parent_id',
            type: 'number',
            title: '主表ID',
            required: false,
        });
        walkRules(getSubFormChildren(rule), dragRuleList, subTable, getTitle);
        table.subTables.push(subTable);
        return;
    }

    table.columns.push({
        ...columnBase,
        type: resolveSqlType(rule, dragRule),
    });
}

function walkRules(rules: any, dragRuleList: any, table: any, getTitle: any) {
    (rules || []).forEach((item: any) => processRule(item, dragRuleList, table, getTitle));
}

function buildSqlTables(rules: any, dragRuleList: any, options: any = {}) {
    const mainTable = createTable(
        sanitizeName(options.formCreateFormName || options.formName, 'fc_form'),
        options.formCreateFormName || options.formName || '表单数据'
    );
    walkRules(rules, dragRuleList, mainTable, options.getTitle);
    const tables: any[] = [];
    const flatten = (table: any) => {
        tables.push({ name: table.name, comment: table.comment, columns: table.columns });
        (table.subTables || []).forEach(flatten);
    };
    flatten(mainTable);
    return tables;
}

export function sqlTemplate(rules: any, dragRuleList: any, options: any = {}) {
    return buildSqlTables(rules, dragRuleList, options).map(table => ({
        name: table.name,
        sql: generateCreateTableSQL(table),
    }));
}
