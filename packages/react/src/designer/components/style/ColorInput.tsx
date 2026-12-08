/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/ColorInput.vue`。
 *
 * 颜色输入：文本框 + 取色器（`input[type=color]` 放在 addonAfter），值同步回写。
 */
import { Input } from 'antd';
import { useEffect, useState } from 'react';

import { emitFieldValue, fieldValue } from '../../designerState';

export interface ColorInputProps {
  value?: string;
  modelValue?: string;
  onChange?: (value: string) => void;
  onUpdateValue?: (value: string) => void;
}

export function ColorInput(props: ColorInputProps) {
  const current = fieldValue(props, '');
  const [value, setValue] = useState<string>(current || '');

  useEffect(() => {
    setValue(current || '');
  }, [current]);

  const onChange = (v: string) => {
    setValue(v);
    emitFieldValue(props, v);
  };

  return (
    <div className="_fd-color-input">
      <Input
        type="text"
        allowClear
        value={value}
        onChange={(e) => onChange(e.target.value)}
        suffix={
          <input
            type="color"
            value={value || '#000000'}
            onChange={(e) => onChange(e.target.value)}
            style={{
              display: 'block',
              padding: 0,
              width: 30,
              margin: 0,
              height: 22,
              cursor: 'pointer',
              border: '0 none',
              background: 'transparent',
            }}
          />
        }
      />
    </div>
  );
}

ColorInput.displayName = 'ColorInput';

export default ColorInput;
