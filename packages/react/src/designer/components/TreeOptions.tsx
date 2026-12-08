/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/TreeOptions.vue`。
 *
 * 树形选项编辑器（`tree`/`treeSelect`/`cascader` 的"结构"模式）：
 * - 节点 `label` 用 `Input`、`value` 用 `ValueInput`（保留类型）；
 * - 三个行内按钮：同级新增、子级新增、删除；
 * - `$parent` 用 `addParentReference` 挂成非枚举引用，删除/新增据此定位父节点；
 * - 空数组时补一个 `{}`，保证始终可编辑。
 */
import { Input, Tree } from 'antd';
import { useState } from 'react';

import ValueInput from './ValueInput';
import { deepCopy } from '../../utils';
import { addParentReference } from '../utils';
import { emitFieldValue, fieldValue, useDesignerT } from '../designerState';

export interface TreeOptionsProps {
  value?: any[];
  modelValue?: any[];
  columns?: { label?: string; value?: string };
  disabled?: boolean;
  onChange?: (value: any[]) => void;
  onUpdateValue?: (value: any[]) => void;
}

export function TreeOptions(props: TreeOptionsProps) {
  const t = useDesignerT();
  const initial = fieldValue(props, []) as any[];
  const [list, setList] = useState<any[]>(() => {
    const copyList = deepCopy(initial || []);
    return copyList.length ? copyList : [{}];
  });
  const [, forceRender] = useState(0);
  const rerender = () => forceRender((v) => v + 1);

  const overColumns = props.columns
    ? { label: props.columns.label || 'label', value: props.columns.value || 'value' }
    : { label: 'label', value: 'value' };

  const change = () => {
    emitFieldValue(props, deepCopy(list));
  };

  // 每次渲染重建 $parent 引用（构建 treeData 时同时渲染行内控件）
  const nodes = addParentReference(list);

  const buildTreeData = (data: any[], path = '0'): any[] =>
    (data || []).map((node, index) => {
      const key = path + '-' + index;
      return {
        key,
        data: node,
        title: node,
        children: node.children && node.children.length ? buildTreeData(node.children, key) : undefined,
      };
    });

  const addNode = (node: any) => {
    const parent = node.data.$parent;
    if (parent) {
      if (!Array.isArray(parent.children)) parent.children = [];
      parent.children.push({});
    } else {
      nodes.push({});
    }
    rerender();
  };

  const appendNode = (data: any) => {
    if (!data.children) {
      data.children = [];
    }
    data.children.push({});
    rerender();
  };

  const removeNode = (node: any) => {
    const parent = node.data.$parent;
    if (parent) {
      parent.children.splice(parent.children.indexOf(node.data), 1);
      if (!parent.children.length) {
        delete parent.children;
      }
    } else {
      nodes.splice(nodes.indexOf(node.data), 1);
    }
    rerender();
    change();
  };

  const updateField = (data: any, key: string, value: any, immediate?: boolean) => {
    data[key] = value;
    rerender();
    if (immediate) {
      change();
    }
  };

  return (
    <div className="_fd-tree-opt">
      <Tree
        treeData={buildTreeData(nodes) as any}
        selectable={false}
        virtual={false}
        titleRender={(node: any) => {
          const data = node.data;
          return (
            <div className="_fd-tree-opt-node">
              <Input
                className="_fd-tree-opt-first"
                size="small"
                disabled={props.disabled}
                value={data[overColumns.label]}
                onChange={(e) => updateField(data, overColumns.label, e.target.value)}
                onBlur={change}
              />
              <ValueInput
                className="_fd-tree-opt-last"
                size="small"
                value={data[overColumns.value]}
                disabled={props.disabled}
                onChange={(v: any) => updateField(data, overColumns.value, v)}
                onBlur={change}
                onChangeType={change}
                suffix={
                  props.disabled ? undefined : (
                    <>
                      <div className="_fd-tree-opt-btn" onClick={() => addNode({ data })}>
                        <i className="fc-icon icon-add" />
                      </div>
                      <div className="_fd-tree-opt-btn" onClick={() => appendNode(data)}>
                        <i className="fc-icon icon-add-child" />
                      </div>
                      <div
                        className="_fd-tree-opt-btn _fd-tree-opt-danger"
                        onClick={() => removeNode({ data })}
                      >
                        <i className="fc-icon icon-delete" />
                      </div>
                    </>
                  )
                }
              />
            </div>
          );
        }}
      />
      <div style={{ display: 'none' }}>{t('props.options')}</div>
    </div>
  );
}

TreeOptions.displayName = 'TreeOptions';

export default TreeOptions;
