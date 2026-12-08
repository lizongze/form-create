/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/tableForm/TableForm.tsx`（上游 `TableForm.vue`，13,355 B）。
 *
 * 表格表单：把 `columns` 展成「表头 + 每行一组字段」的原生 table 规则树，交给内嵌的 form-create 表单渲染；
 * 行数据通过 `fapi.getChildrenFormData/setChildrenFormData` 在「行规则树」与「modelValue」之间搬运。
 *
 * 关键语义（逐行保留）：
 * - `loadRule`：序号列（`showIndex !== false`）+ 可见列（`hidden !== true`）+ 操作列；`copyTrs` 存一行模板的 JSON；
 * - `updateTable`：modelValue 变化时按需 `addRaw`/`setRawData`，空数据用 `emptyRule` 占位；
 * - `updateValue`：逐行 `getChildrenFormData` 合并旧值，`filterEmptyColumn` 时过滤全空行，JSON 比较后才 emit；
 * - `addRaw/delRaw/updateRaw`：操作列图标点击删除、序号列 innerText 更新、`min/max/beforeRemove` 约束；
 * - `getColspan`：可见列 + （预览或不可删除 ? 1 : 2） - （不显示序号 ? 1 : 0）。
 */
import { Button } from 'antd';
import { useEffect, useRef, useState } from 'react';

import { translateVar } from '../../utils/language';
import { emitFieldValue, fieldValue } from '../../designerState';

export interface TableFormProps {
  formCreateInject?: any;
  value?: any[];
  modelValue?: any[];
  columns: any[];
  filterEmptyColumn?: boolean;
  deletable?: boolean;
  addable?: boolean;
  options?: any;
  min?: number;
  max?: number;
  disabled?: boolean;
  showIndex?: boolean;
  beforeRemove?: (ctx: { index: number; row: any }) => any;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
  onAdd?: (len: number) => void;
  onDelete?: (index: number) => void;
}

export function TableForm(props: TableFormProps) {
  const inject = props.formCreateInject || {};
  const Form = inject.form && inject.form.$form ? inject.form.$form() : null;
  const t = inject.t || ((k: string) => k);
  const columns = props.columns || [];
  const showIndex = props.showIndex !== false;
  const deletable = props.deletable !== false;
  const addable = props.addable !== false;
  const filterEmptyColumn = props.filterEmptyColumn !== false;
  const current = fieldValue(props, []) as any[];

  const trsRef = useRef<any[]>([]);
  const copyTrsRef = useRef('');
  const oldValueRef = useRef('');
  const fapiRef = useRef<any>(null);
  const headerRef = useRef<any[]>([]);
  const [rule, setRule] = useState<any[]>(() => {
    loadRule();
    trsRef.current = [emptyRule()];
    return makeRuleTree();
  });

  function tl(text: string) {
    const api = inject.api;
    return translateVar(text, api && api.t ? (key: string) => api.t(key) : null);
  }

  function getColspan() {
    const visibleCols = columns.filter((column: any) => column.hidden !== true).length;
    let extra = inject.preview || !deletable ? 1 : 2;
    if (!showIndex) {
      extra -= 1;
    }
    return visibleCols + extra;
  }

  function emptyRule() {
    return ({
    type: 'tr',
    _isEmpty: true,
    native: true,
    subRule: true,
    children: [
      {
        type: 'td',
        style: { textAlign: 'center' },
        native: true,
        subRule: true,
        props: { colspan: getColspan() },
        children: [t('dataEmpty') || '暂无数据'],
      },
    ],
  });
  }

  function makeRuleTree(): any[] {
    return [
      {
        type: 'table',
        native: true,
        class: '_fc-tf-table',
        props: { border: '1', cellspacing: '0', cellpadding: '0' },
        children: [
          {
            type: 'thead',
            native: true,
            children: [{ type: 'tr', native: true, children: headerRef.current }],
          },
          {
            type: 'tbody',
            native: true,
            children: trsRef.current,
          },
        ],
      },
    ];
  }

  const syncRule = () => {
    setRule(makeRuleTree());
  };

  function loadRule() {
    const header: any[] = [];
    const body: any[] = [];
    if (showIndex) {
      header.push({ type: 'th', native: true, class: '_fc-tf-head-idx' });
      body.push({ type: 'td', class: '_fc-tf-idx', native: true, props: { innerText: '0' } });
    }
    columns.forEach((column: any) => {
      if (column.hidden !== true) {
        header.push({
          type: 'th',
          native: true,
          style: { ...(column.style || {}), textAlign: column.align || 'center' },
          class: column.required ? '_fc-tf-head-required' : '',
          props: { innerText: tl(column.label) },
        });
        body.push({ type: 'td', native: true, children: [...(column.rule || [])] });
      }
    });
    header.push({
      type: 'th',
      native: true,
      class: '_fc-tf-edit fc-clock',
      props: { innerText: t('operation') || '操作' },
    });
    body.push({
      type: 'td',
      native: true,
      class: '_fc-tf-btn fc-clock',
      children: [{ type: 'i', native: true, class: 'fc-icon icon-delete', props: {} }],
    });
    headerRef.current = header;
    copyTrsRef.current = inject.form && inject.form.toJson
      ? inject.form.toJson([{ type: 'tr', native: true, subRule: true, children: body }])
      : '';
  }

  const updateRaw = (tr: any) => {
    const idx = trsRef.current.indexOf(tr);
    if (showIndex) {
      tr.children[0].props.innerText = idx + 1;
    }
    const lastCell = tr.children[tr.children.length - 1];
    if (lastCell && lastCell.children && lastCell.children[0]) {
      lastCell.children[0].props.onClick = () => {
        delRaw(idx);
      };
    }
  };

  const addRaw = (flag?: boolean) => {
    if (flag && props.disabled) return;
    if (!copyTrsRef.current || !inject.form) return;
    const tr = inject.form.parseJson(copyTrsRef.current)[0];
    if (trsRef.current.length === 1 && trsRef.current[0]._isEmpty) {
      trsRef.current.splice(0, 1);
    }
    trsRef.current.push(tr);
    updateRaw(tr);
    if (flag) {
      props.onAdd && props.onAdd(trsRef.current.length);
      updateValue();
    }
  };

  const addEmpty = () => {
    trsRef.current = [emptyRule()];
  };

  const clearEmpty = () => {
    if (trsRef.current[0] && trsRef.current[0]._isEmpty) {
      trsRef.current.splice(0, 1);
    }
  };

  const setRawData = (idx: number, formData: any) => {
    const raw = trsRef.current[idx];
    const fapi = fapiRef.current;
    if (raw && fapi && fapi.setChildrenFormData) {
      fapi.setChildrenFormData(raw, formData, true);
    }
  };

  const updateTable = () => {
    const values = current || [];
    const str = JSON.stringify(values);
    if (oldValueRef.current === str) {
      return;
    }
    oldValueRef.current = str;
    trsRef.current = trsRef.current.splice(0, values.length);
    if (!values.length) {
      addEmpty();
    } else {
      clearEmpty();
    }
    values.forEach((data, idx) => {
      if (!trsRef.current[idx]) {
        addRaw();
      }
      setRawData(idx, data || {});
    });
    syncRule();
  };

  const updateValue = () => {
    const fapi = fapiRef.current;
    if (!fapi) return;
    const values = trsRef.current
      .map((tr, idx) => {
        return {
          ...((current || [])[idx] || {}),
          ...(fapi.getChildrenFormData ? fapi.getChildrenFormData(tr) : {}),
        };
      })
      .filter((v: any) => {
        if (!filterEmptyColumn) return true;
        if (v === undefined || v === null) return false;
        let flag = false;
        Object.keys(v).forEach((k) => {
          flag = flag || (v[k] !== undefined && v[k] !== '' && v[k] !== null);
        });
        return flag;
      });
    const str = JSON.stringify(values);
    if (str !== oldValueRef.current) {
      oldValueRef.current = str;
      emitFieldValue(props, values);
    }
  };

  const delRaw = async (idx: number) => {
    if (props.disabled || !deletable || ((props.min || 0) > 0 && trsRef.current.length <= (props.min as number))) {
      return;
    }
    if (props.beforeRemove) {
      const result = await props.beforeRemove({ index: idx, row: (current || [])[idx] || {} });
      if (result === false) {
        return;
      }
    }
    trsRef.current.splice(idx, 1);
    updateValue();
    if (trsRef.current.length) {
      trsRef.current.forEach((tr) => updateRaw(tr));
    } else {
      addEmpty();
    }
    props.onDelete && props.onDelete(idx);
    syncRule();
  };

  // 首次构建规则；modelValue 变化时同步
  useEffect(() => {
    loadRule();
    updateTable();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!rule.length) return;
    updateTable();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(current)]);

  // showIndex / preview / deletable 变化时重建表头与列宽
  useEffect(() => {
    loadRule();
    syncRule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showIndex, deletable, inject.preview]);

  const onFormChange = () => {
    updateValue();
  };

  return (
    <div
      className={
        '_fc-table-form' + (props.disabled ? ' _fc-disabled' : '') + (!deletable ? ' _fc-undeletable' : '')
      }
    >
      {Form && rule.length ? (
        <Form
          rule={rule}
          option={props.options || { submitBtn: false, resetBtn: false }}
          extendOption
          disabled={props.disabled}
          onUpdateApi={(api: any) => {
            fapiRef.current = api;
          }}
          onChange={onFormChange}
        />
      ) : null}
      {addable && (!props.max || props.max > trsRef.current.length) ? (
        <Button type="link" className="fc-clock" disabled={props.disabled} onClick={() => addRaw(true)}>
          <i className="fc-icon icon-add-circle" style={{ fontWeight: 700 }} />
          {t('add') || '添加'}
        </Button>
      ) : null}
    </div>
  );
}

TableForm.displayName = 'TableForm';

export default TableForm;
