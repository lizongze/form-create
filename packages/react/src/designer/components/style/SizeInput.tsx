/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/SizeInput.vue`。
 *
 * 尺寸输入：数值 + 单位下拉（默认 `auto/px/%/vh/vw/em/rem`）。
 * - `parseValue`：`auto` 走 idx=0；否则按 `unit` 匹配字符串后缀，匹配不到用 `defaultUnit`；
 * - `submit`：数字为空 → 空串；否则拼 `${num}${unit[idx]}`
 * - `changeType`：切到 `auto` 时直接回写 `'auto'`；无参调用时在 0..4 之间循环。
 */
import { Button, Dropdown, InputNumber } from 'antd';
import { useEffect, useState } from 'react';

import { isNull } from '../../utils';
import { emitFieldValue, fieldValue } from '../../designerState';

export interface SizeInputProps {
  value?: string;
  modelValue?: string;
  size?: 'small' | 'middle' | 'large';
  unit?: string[];
  defaultUnit?: string;
  onChange?: (value: string) => void;
  onUpdateValue?: (value: string) => void;
}

const DEFAULT_UNIT = ['auto', 'px', '%', 'vh', 'vw', 'em', 'rem'];

export function SizeInput(props: SizeInputProps) {
  const unit = props.unit || DEFAULT_UNIT;
  const current = fieldValue(props, '') || '';
  const defaultUnit = props.defaultUnit || 'px';

  const parse = (value: string) => {
    if (value !== 'auto') {
      let idx = Math.max(unit.indexOf(defaultUnit), 0);
      unit.forEach((v, i) => {
        if ((value || '').indexOf(v) > -1) {
          idx = i;
        }
      });
      return { idx, num: isNull(value) ? null : parseFloat(value || '0') };
    }
    return { idx: 0, num: 0 };
  };

  const initial = parse(current);
  const [idx, setIdx] = useState<number>(initial.idx);
  const [num, setNum] = useState<number | null>(initial.num);

  useEffect(() => {
    const next = parse(fieldValue(props, '') || '');
    setIdx(next.idx);
    setNum(next.num);
  }, [JSON.stringify(current)]);

  const submit = () => {
    const value = !isNull(num) ? '' + num + unit[idx] : '';
    emitFieldValue(props, value);
  };

  const changeType = (nextIdx?: number) => {
    let target = idx;
    if (nextIdx !== undefined) {
      if (idx === nextIdx) {
        return;
      }
      target = nextIdx;
    } else {
      target = idx + 1;
      if (target > 4) {
        target = 0;
      }
    }
    setIdx(target);
    if (unit[target] === 'auto') {
      emitFieldValue(props, 'auto');
    } else {
      const value = !isNull(num) ? '' + num + unit[target] : '';
      emitFieldValue(props, value);
    }
  };

  if (unit[idx] === 'auto') {
    return (
      <div className="_fd-size-input">
        <Button size={props.size} style={{ width: 150 }} onClick={() => changeType()}>
          {unit[idx]}
        </Button>
      </div>
    );
  }

  return (
    <div className="_fd-size-input">
      <InputNumber
        size={props.size}
        value={num}
        onChange={(v) => setNum(v as number | null)}
        onPressEnter={submit}
      />
      <Dropdown
        trigger={['click']}
        menu={{
          items: unit.map((name, i) => ({ key: name, label: <div>{name}</div>, onClick: () => changeType(i) })),
        }}
      >
        <Button size={props.size}>{unit[idx]}</Button>
      </Dropdown>
    </div>
  );
}

SizeInput.displayName = 'SizeInput';

export default SizeInput;
