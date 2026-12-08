/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/FieldInput.vue`。
 *
 * 字段 ID 输入：无候选字段时是带"自动生成"按钮的 `Input`；有候选（`config.fieldList`）时是 `TreeSelect`。
 * 关键行为逐条保留：
 * - 只允许字母开头、自动去除全/半角空格、`.` 替换为 `_`；
 * - `checkFieldUnique !== false` 时在同级/子表单里查重，冲突提示并回退旧值；
 * - 从候选树选中节点时，按 `node.update` 上抛（`mergeRule` + `updateRuleFormData`）；
 * - `emit('changeField', {field, oldField, rule})` 通知设计器；
 * - 监听 `bus.$on('dragEnd')` 重新计算候选树。
 *
 * React 差异：`designer.setupState` 从 `useDesigner()` 取；`$emit('update:modelValue')` → `onChange`/`onUpdateValue`。
 */
import { Input, TreeSelect } from 'antd';
import { useEffect, useMemo, useRef, useState } from 'react';

import { copyTextToClipboard } from '../utils';
import errorMessage from '../utils/message';
import { emitFieldValue, fieldValue, useDesigner } from '../designerState';
import { uniqueId } from '../../utils';

export interface FieldInputProps {
  value?: string;
  modelValue?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
  onUpdateValue?: (value: string) => void;
}

export function FieldInput(props: FieldInputProps) {
  const designer = useDesigner();
  const t = designer.t;
  const current = fieldValue(props, '') || '';
  const activeRule = designer.activeRule;
  const fieldReadonly = !!designer.fieldReadonly;
  const relationField = !(designer.props && designer.props.config && designer.props.config.relationField === false);
  const fieldLeafSelectable = !(
    designer.props &&
    designer.props.config &&
    designer.props.config.fieldLeafSelectable === false
  );

  const [value, setValue] = useState<string>(current);
  const oldValueRef = useRef<string>('');
  const activeNodeRef = useRef<any>(null);
  const [treeKey, setTreeKey] = useState(1);

  useEffect(() => {
    setValue(current);
  }, [current]);

  useEffect(() => {
    const bus = designer.bus;
    if (!bus || !bus.$on) return undefined;
    const updateKey = () => setTreeKey((v) => v + 1);
    bus.$on('dragEnd', updateKey);
    return () => bus.$off && bus.$off('dragEnd', updateKey);
  }, [designer.bus]);

  const isSubform = !!(activeRule && activeRule._menu && activeRule._menu.subForm);

  const removeLeafNodes = (tree: any[]): any[] => {
    if (!Array.isArray(tree) || tree.length === 0) {
      return tree;
    }
    const recurse = (nodes: any[]): any[] =>
      nodes.filter((node) => {
        if (node.children && node.children.length > 0) {
          node.children = recurse(node.children);
          return true;
        }
        return false;
      });
    return recurse(tree);
  };

  const findChildrenById = (tree: any[], id: string): any[] | null => {
    if (!Array.isArray(tree)) {
      return null;
    }
    for (const node of tree) {
      if (node.value === id) {
        return node.children || [];
      }
      if (node.children) {
        const result = findChildrenById(node.children, id);
        if (result !== null) {
          return result;
        }
      }
    }
    return null;
  };

  const configFieldList = (designer.props && designer.props.config && designer.props.config.fieldList) || [];

  const getSubChildren = (): any[] => {
    const subChildren = designer.getSubFormChildren
      ? designer.getSubFormChildren(activeRule) || []
      : [];
    return Array.isArray(subChildren) && subChildren.length ? subChildren : designer.children || [];
  };

  const getSubFieldChildren = (): any[] => {
    const list: any[] = [];
    const getRule = (children: any[]) => {
      children &&
        children.forEach((rule) => {
          if (rule && rule._fc_drag_tag && rule.field) {
            list.push({ ...rule, children: [] });
          } else if (rule && rule.children) {
            getRule(rule.children);
          }
        });
      return list;
    };
    return getRule(getSubChildren());
  };

  const fieldList = useMemo(() => {
    if (!treeKey || !relationField) {
      return configFieldList;
    }
    let list = configFieldList;
    if (isSubform) {
      const subformFieldList = designer.fieldList || [];
      const _fieldList = fieldLeafSelectable ? subformFieldList : removeLeafNodes(JSON.parse(JSON.stringify(subformFieldList)));
      return _fieldList.length ? _fieldList : subformFieldList;
    }
    let ctx = activeRule && activeRule.__fc__ && activeRule.__fc__.parent;
    while (ctx) {
      if (ctx.rule && ctx.rule._menu && ['array', 'object'].indexOf(ctx.rule._menu.subForm) > -1) {
        const _fieldList = findChildrenById(list, ctx.rule.field) || list;
        if (_fieldList.length) {
          list = _fieldList;
        }
        break;
      }
      ctx = ctx.parent;
    }
    return list;
  }, [treeKey, JSON.stringify(configFieldList), isSubform, fieldLeafSelectable]);

  const copy = () => copyTextToClipboard(current);

  const checkValue = (): string => {
    const oldField = oldValueRef.current;
    const field = (value || '').replace(/[\s\　]/g, '');
    if (!field) {
      errorMessage(t('computed.fieldEmpty'));
      return oldField;
    } else if (!/^[a-zA-Z]/.test(field)) {
      errorMessage(t('computed.fieldChar'));
      return oldField;
    } else if (oldField !== field) {
      let next = field;
      const flag = next.indexOf('.') > -1;
      if (flag) {
        next = next.split('.').join('_');
      }
      if (
        (designer.getConfig ? designer.getConfig('checkFieldUnique') : undefined) !== false &&
        getSubFieldChildren().filter((v) => v.field === next).length > 0
      ) {
        errorMessage(t('computed.fieldExist', { label: next }));
        return oldField;
      }
      if (flag) {
        return next;
      }
    }
    oldValueRef.current = '';
    return field;
  };

  const updateRule = (node: any) => {
    const update = { ...(node.update || {}) };
    if (!update.title) {
      update.title = node.label;
    }
    if (designer.mergeRule) designer.mergeRule(activeRule, update);
    if (designer.updateRuleFormData) designer.updateRuleFormData();
  };

  const onInput = () => {
    if (value !== current) {
      setValue(checkValue());
      if (value !== current) {
        const node = activeNodeRef.current;
        activeNodeRef.current = null;
        oldValueRef.current = value;
        if (designer.emit) {
          designer.emit('changeField', { field: value, oldField: current, rule: activeRule });
        }
        emitFieldValue(props, value);
        if (node) {
          updateRule(node);
        }
      }
    }
  };

  const onFocus = () => {
    oldValueRef.current = value;
  };

  const makeField = () => {
    oldValueRef.current = value;
    const next = uniqueId();
    setValue(next);
    if (next !== current && designer.emit) {
      designer.emit('changeField', { field: next, oldField: current, rule: activeRule });
    }
    emitFieldValue(props, next);
  };

  const currentChange = (next: any, node: any) => {
    activeNodeRef.current = node;
    setValue(next);
    oldValueRef.current = value;
    if (next !== current) {
      if (designer.emit) {
        designer.emit('changeField', { field: next, oldField: current, rule: activeRule });
      }
      emitFieldValue(props, next);
      if (node) updateRule(node);
    }
  };

  if (!fieldList || !fieldList.length) {
    return (
      <div className="_fd-field-input">
        <i className="fc-icon icon-group" onClick={copy} />
        <Input
          value={value}
          readOnly={fieldReadonly || props.disabled}
          disabled={fieldReadonly || props.disabled}
          size="small"
          onFocus={onFocus}
          onChange={(e) => setValue(e.target.value)}
          onBlur={onInput}
          suffix={
            fieldReadonly ? undefined : <i className="fc-icon icon-auto" onClick={makeField} />
          }
        />
      </div>
    );
  }

  return (
    <div className="_fd-field-input">
      <i className="fc-icon icon-group" onClick={copy} />
      <TreeSelect
        popupClassName="_fd-tree-select-dropdown"
        value={value || undefined}
        showSearch
        disabled={props.disabled}
        styles={{ popup: { root: { maxHeight: '400px', overflow: 'auto' } } } as any}
        treeDefaultExpandAll
        treeData={fieldList}
        size="small"
        treeNodeFilterProp="label"
        onChange={(next: any, _label: any, extra: any) => currentChange(next, extra && extra.node)}
      />
    </div>
  );
}

FieldInput.displayName = 'FieldInput';

export default FieldInput;
