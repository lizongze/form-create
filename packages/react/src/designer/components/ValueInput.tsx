/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/ValueInput.vue`。
 *
 * 带类型选择器的值输入：前缀 `Select` 在 `string/number/boolean` 之间切换，值按类型转换：
 * - `string` → `'' + val`
 * - `number` → `parseFloat(val) || 0`
 * - `boolean` → `val === 'true'`
 *
 * React 差异：`v-model` → `value`/`onChange`（antd），独立使用时退回 `modelValue`/`onUpdateValue`；
 * `$slots.addonAfter` → `props.addonAfter`；`change-type` 事件 → `props.onChangeType`。
 */
import { Input, Select } from 'antd';
import { useEffect, useRef, useState } from 'react';

import { useDesignerT } from '../designerState';
import { emitFieldValue, fieldValue } from '../designerState';

export interface ValueInputProps {
  value?: string | number | boolean;
  modelValue?: string | number | boolean;
  size?: 'small' | 'middle' | 'large';
  disabled?: boolean;
  addonAfter?: any;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
  onChangeType?: (type: string) => void;
  onBlur?: (...args: any[]) => void;
  [key: string]: any;
}

export function ValueInput(props: ValueInputProps) {
  const t = useDesignerT();
  const current = fieldValue(props, '');
  const [type, setType] = useState(() => (typeof current === 'number' ? '2' : typeof current === 'boolean' ? '3' : '1'));
  const [text, setText] = useState(() => (current == null ? '' : '' + current));
  const initRef = useRef(false);

  useEffect(() => {
    let nextType = '1';
    if (typeof current === 'number') {
      nextType = '2';
    } else if (typeof current === 'boolean') {
      nextType = '3';
    }
    setType(nextType);
    setText(current == null ? '' : '' + current);
    initRef.current = true;
  }, [JSON.stringify(current)]);

  const toValue = (val: any) => {
    if (type === '1') {
      return '' + val;
    } else if (type === '2') {
      return parseFloat(val) || 0;
    }
    return val === 'true';
  };

  const updateValue = (val: any) => {
    const next = toValue(val);
    emitFieldValue(props, next);
  };

  const changeType = (nextType: string) => {
    setType(nextType);
    const value = (() => {
      if (nextType === '1') return '' + text;
      if (nextType === '2') return parseFloat(text) || 0;
      return text === 'true';
    })();
    emitFieldValue(props, value);
    if (typeof props.onChangeType === 'function') {
      props.onChangeType(nextType);
    }
  };

  const onBlur = (...args: any[]) => {
    if (text !== toValue(current)) {
      updateValue(text);
    }
    if (typeof props.onBlur === 'function') {
      props.onBlur(...args);
    }
  };

  return (
    <Input
      className="_fd-value-input"
      size={props.size}
      disabled={props.disabled}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={onBlur}
      onPressEnter={() => updateValue(text)}
      addonBefore={
        <Select
          size={props.size}
          disabled={props.disabled}
          style={{ width: '100%' }}
          value={type}
          onChange={(v) => changeType(v)}
          options={[
            { value: '1', label: t('validate.types.string') },
            { value: '2', label: t('validate.types.number') },
            { value: '3', label: t('validate.types.boolean') },
          ]}
        />
      }
      suffix={props.addonAfter}
    />
  );
}

ValueInput.displayName = 'ValueInput';

export default ValueInput;
