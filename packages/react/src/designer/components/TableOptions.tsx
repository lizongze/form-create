/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/TableOptions.vue`。
 *
 * 表格式选项编辑器（属性面板里 `选项` 的"结构"模式）：
 * - `valueType = 'string'`：把字符串数组编辑成 `{value}` 行；
 * - `valueType = 'object'`：把对象编辑成 `{label, value}` 行（回写时只保留 label/value 都非空的行）；
 * - 默认：数组对象逐行编辑；
 * - `column[].value === true` 的列用 `ValueInput`（保持原始类型），其余用 `Input`；
 * - 新增/删除行、`max` 限制、`onInput` 的"必填列都填了才回写"规则。
 */
import { Button, Input, Table } from 'antd';
import { useEffect, useState } from 'react';

import ValueInput from './ValueInput';
import { copy } from '../../utils';
import { emitFieldValue, fieldValue, useDesignerT } from '../designerState';

export interface TableOptionsProps {
  value?: any;
  modelValue?: any;
  column?: any[];
  valueType?: string;
  max?: number;
  size?: 'small' | 'middle' | 'large';
  disabled?: boolean;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
}

const DEFAULT_COLUMN = [
  { label: 'label', key: 'label' },
  { label: 'value', key: 'value' },
];

export function TableOptions(props: TableOptionsProps) {
  const t = useDesignerT();
  const current = fieldValue(props, []);
  const column = props.column || DEFAULT_COLUMN;

  const tidyModelValue = (modelValue: any): any[] => {
    if (props.valueType === 'string') {
      return (modelValue || []).map((value: any) => ({ value: '' + value }));
    } else if (props.valueType === 'object') {
      return Object.keys(modelValue || {}).map((label) => ({ label, value: modelValue[label] }));
    }
    return [...(modelValue || [])].map((v: any) => copy(v));
  };

  const [rows, setRows] = useState<any[]>(() => tidyModelValue(current));

  useEffect(() => {
    setRows(tidyModelValue(fieldValue(props, [])));
  }, [JSON.stringify(current)]);

  const tidyValue = (list: any[]): any => {
    if (props.valueType === 'object') {
      const obj: Record<string, any> = {};
      list.forEach((v) => {
        if (v.label && v.value) {
          obj[v.label] = v.value;
        }
      });
      return obj;
    }
    return list.map((v) => (props.valueType === 'string' ? v.value : { ...v }));
  };

  const input = (list: any[]) => {
    const value = tidyValue(list);
    emitFieldValue(props, value);
  };

  const checkAndInput = (list: any[], item: any) => {
    if (column.length === 1 && '' === item[column[0].key]) {
      return;
    }
    const flag = column.every((v: any) => {
      if (v.required === false) {
        return true;
      }
      if (['object', 'string'].indexOf(props.valueType || '') > -1) {
        return item[v.key] !== undefined && item[v.key] !== '' && item[v.key] !== null;
      }
      return item[v.key] !== undefined;
    });
    if (flag) {
      input(list);
    }
  };

  const updateCell = (index: number, key: string, val: any, immediate?: boolean) => {
    const next = rows.map((row, i) => (i === index ? { ...row, [key]: val } : row));
    setRows(next);
    if (immediate) {
      checkAndInput(next, next[index]);
    }
  };

  const del = (index: number) => {
    const next = rows.filter((_, i) => i !== index);
    setRows(next);
    input(next);
  };

  const add = () => {
    const next = column.reduce((initial: any, v: any) => {
      initial[v.key] = '';
      return initial;
    }, {});
    setRows([...rows, next]);
  };

  const columns: any[] = column.map((col: any) => ({
    title: col.label,
    dataIndex: col.key,
    key: col.key,
    render: (_: any, record: any, index: number) =>
      col.value ? (
        <ValueInput
          size={props.size || 'small'}
          value={record[col.key]}
          disabled={props.disabled}
          onChange={(n: any) => updateCell(index, col.key, n, true)}
        />
      ) : (
        <Input
          size={props.size || 'small'}
          value={record[col.key]}
          disabled={props.disabled}
          onChange={(e) => updateCell(index, col.key, e.target.value)}
          onBlur={() => checkAndInput(rows, rows[index])}
          onPressEnter={() => checkAndInput(rows, rows[index])}
        />
      ),
  }));

  if (!props.disabled) {
    columns.push({
      title: '',
      width: '40px',
      dataIndex: 'handle',
      key: 'handle',
      render: (_: any, __: any, index: number) => (
        <i className="fc-icon icon-delete" onClick={() => del(index)} />
      ),
    });
  }

  return (
    <div className="_td-table-opt">
      <Table
        dataSource={rows}
        columns={columns}
        size={props.size || 'small'}
        rowKey={(_record: any, index?: number) => String(index)}
        bordered
        pagination={false}
        style={{ width: '100%' }}
      />
      <div className="_td-table-opt-handle">
        {!props.max || props.max > rows.length ? (
          <Button type="link" size="small" onClick={add}>
            <i className="fc-icon icon-add" /> {t('tableOptions.add')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

TableOptions.displayName = 'TableOptions';

export default TableOptions;
