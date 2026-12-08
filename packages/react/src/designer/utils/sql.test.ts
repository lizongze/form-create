import { describe, expect, it } from 'vitest';

import { diffSqlAlter, sqlAlterTemplate, sqlTemplate } from './sql';

const dragRuleList: any = {
  input: { name: 'input' },
  inputNumber: { name: 'inputNumber', sqlType: 'number' },
  datePicker: { name: 'datePicker', sqlType: 'date' },
  textarea: { name: 'textarea', sqlType: 'text' },
  switch: { name: 'switch', sqlType: 'boolean' },
  group: { name: 'group', subForm: 'array' },
};

const rule = (field: string, type: string, extra: any = {}) => ({
  field,
  type,
  title: '字段' + field,
  _fc_id: 'id_' + field,
  _fc_drag_tag: type,
  props: {},
  ...extra,
});

describe('designer/utils/sql（D5c-2：SQL 导出与审计差分）', () => {
  // @cost ~2ms
  it('sqlTemplate：字段转列、类型映射、_fc_id 写入注释', () => {
    const tables = sqlTemplate(
      [rule('code', 'input'), rule('amount', 'inputNumber'), rule('signDate', 'datePicker')],
      dragRuleList,
      { formName: '报名表', getTitle: (r: any) => r.title },
    );
    expect(tables).toHaveLength(1);
    expect(tables[0].name).toBe('报名表');
    const sql = tables[0].sql;
    expect(sql).toContain('CREATE TABLE `报名表`');
    expect(sql).toContain('`code` VARCHAR(255)');
    expect(sql).toContain('`amount` INT');
    expect(sql).toContain('`signDate` TIMESTAMP');
    expect(sql).toContain('|_fc:id_code');
    expect(sql).toContain('PRIMARY KEY (`id`)');
  });

  // @cost ~2ms
  it('sqlTemplate：$required → NOT NULL，可选字段 NULL', () => {
    const tables = sqlTemplate([rule('a', 'input', { $required: true }), rule('b', 'input')], dragRuleList, {});
    expect(tables[0].sql).toContain('`a` VARCHAR(255) NOT NULL');
    expect(tables[0].sql).toContain('`b` VARCHAR(255) NULL');
  });

  // @cost ~2ms
  it('sqlTemplate：子表单（group.props.rule）生成主表 JSON 列 + 子表', () => {
    const tables = sqlTemplate(
      [
        rule('apply', 'group', {
          props: { rule: [rule('inner', 'input')] },
        }),
      ],
      dragRuleList,
      { formName: '表单A' },
    );
    expect(tables).toHaveLength(2);
    expect(tables[0].sql).toContain('`apply` JSON');
    expect(tables[1].name).toContain('表单A_apply');
    expect(tables[1].sql).toContain('`parent_id` INT');
    expect(tables[1].sql).toContain('`inner` VARCHAR(255)');
  });

  // @cost ~3ms
  it('diffSqlAlter：新增字段 → ADD COLUMN，未变化 → 无 alter', () => {
    const v1 = sqlTemplate([rule('code', 'input')], dragRuleList, { formName: 'F' });
    const v2 = sqlTemplate([rule('code', 'input'), rule('phone', 'input')], dragRuleList, { formName: 'F' });
    const alters = diffSqlAlter(v1, v2);
    expect(alters).toHaveLength(1);
    expect(alters[0].action).toBe('addColumn');
    expect(alters[0].field).toBe('phone');
    expect(diffSqlAlter(v1, v1)).toHaveLength(0);
  });

  // @cost ~3ms
  it('diffSqlAlter：同 _fc_id 改字段名 → CHANGE COLUMN（审计可追溯重命名）', () => {
    // 同一 _fc_id 说明是同一个字段被改名（审计靠列注释里的 |_fc: 标记匹配）
    const v1 = sqlTemplate([rule('oldName', 'input', { _fc_id: 'id_same' })], dragRuleList, { formName: 'F' });
    const v2 = sqlTemplate([rule('newName', 'input', { _fc_id: 'id_same' })], dragRuleList, { formName: 'F' });
    const alters = diffSqlAlter(v1, v2);
    expect(alters.map((a: any) => a.action)).toContain('renameColumn');
    expect(alters[0].sql).toContain('CHANGE COLUMN `oldName`');
  });

  // @cost ~2ms
  it('diffSqlAlter：删除字段 → DROP COLUMN，删除整表 → DROP TABLE', () => {
    const v1 = sqlTemplate([rule('code', 'input'), rule('gone', 'input')], dragRuleList, { formName: 'F' });
    const v2 = sqlTemplate([rule('code', 'input')], dragRuleList, { formName: 'F' });
    const alters = diffSqlAlter(v1, v2);
    expect(alters.some((a: any) => a.action === 'dropColumn' && a.field === 'gone')).toBe(true);
    const other = sqlTemplate([rule('code', 'input')], dragRuleList, { formName: 'G' });
    const drop = diffSqlAlter(v1, other);
    expect(drop.some((a: any) => a.action === 'dropTable')).toBe(true);
    expect(drop.some((a: any) => a.action === 'createTable')).toBe(true);
  });

  // @cost ~2ms
  it('sqlAlterTemplate：包一层直接由旧表 + 新规则算差分', () => {
    const v1 = sqlTemplate([rule('code', 'input')], dragRuleList, { formName: 'F' });
    const v2 = sqlTemplate([rule('code', 'input'), rule('extra', 'input')], dragRuleList, { formName: 'F' });
    const alters = sqlAlterTemplate(v1, [rule('code', 'input'), rule('extra', 'input')], dragRuleList, { formName: 'F' });
    expect(alters).toHaveLength(1);
    expect(alters[0].action).toBe('addColumn');
    expect(alters[0].sql).toContain('ADD COLUMN');
    expect(alters[0].sql).toContain('`extra`');
  });

  // @cost ~1ms
  it('diffSqlAlter：旧 SQL 非法时跳过该表，不抛异常', () => {
    const alters = diffSqlAlter([{ name: 'bad', sql: 'not a create table' }], sqlTemplate([rule('a', 'input')], dragRuleList, { formName: 'F' }));
    expect(Array.isArray(alters)).toBe(true);
  });
});
