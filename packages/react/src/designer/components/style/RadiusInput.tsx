/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/RadiusInput.vue`。
 *
 * 圆角配置：总圆角（四角同步）+ 四角单独编辑。
 * - 值是一个 CSS `border-radius` 简写字符串；`tidyValue` 按 CSS 规则展开 1/2/3/4 个值；
 * - `updateCom`：四角相同时总圆角显示该值，否则清空；
 * - `onInput`：四角都为空 → 空串；否则拼 `left top right bottom`（空角补 `0px`）；
 * - `batch`：把总圆角写到四角。
 * 单位只保留 `px/%`。
 */
import { useEffect, useState } from 'react';

import ConfigItem from './ConfigItem';
import SizeInput from './SizeInput';
import { emitFieldValue, fieldValue, useDesignerT } from '../../designerState';

export interface RadiusInputProps {
  value?: string;
  modelValue?: string;
  onChange?: (value: string) => void;
  onUpdateValue?: (value: string) => void;
}

const UNITS = ['px', '%'];

export function tidyRadiusValue(value?: string): Record<string, string> {
  const style: Record<string, string> = { com: '', left: '', right: '', top: '', bottom: '' };
  if (!value) {
    return style;
  }
  let split = (value || '').split(' ').filter((v) => v !== '');
  if (split.length === 1) {
    split = [split[0], split[0], split[0], split[0]];
  } else if (split.length === 2) {
    split = [split[0], split[1], split[0], split[1]];
  } else if (split.length === 3) {
    split = [split[0], split[1], split[2], split[1]];
  }
  style.left = split[0] || '';
  style.top = split[1] || '';
  style.right = split[2] || '';
  style.bottom = split[3] || '';
  style.com = commonRadius(style);
  return style;
}

export function commonRadius(style: Record<string, string>): string {
  const { left, top, right, bottom } = style;
  if (left && top === left && right === left && bottom === left) {
    return left;
  }
  return '';
}

export function buildRadiusValue(style: Record<string, string>): string {
  if ('' === `${style.left}${style.top}${style.right}${style.bottom}`.trim()) {
    return '';
  }
  return `${style.left || '0px'} ${style.top || '0px'} ${style.right || '0px'} ${style.bottom || '0px'}`;
}

export function RadiusInput(props: RadiusInputProps) {
  const t = useDesignerT();
  const current = fieldValue(props, '');
  const [style, setStyle] = useState<Record<string, string>>(() => tidyRadiusValue(current));

  useEffect(() => {
    setStyle(tidyRadiusValue(fieldValue(props, '')));
  }, [JSON.stringify(current)]);

  const patch = (next: Record<string, string>) => {
    setStyle({ ...next, com: commonRadius(next) });
    emitFieldValue(props, buildRadiusValue(next));
  };

  const batch = (value: string) => {
    const next = { ...style, com: value, left: value, right: value, top: value, bottom: value };
    setStyle(next);
    emitFieldValue(props, buildRadiusValue(next));
  };

  const items: Array<{ key: string; rotate: number }> = [
    { key: 'left', rotate: 180 },
    { key: 'top', rotate: -90 },
    { key: 'bottom', rotate: 90 },
    { key: 'right', rotate: 0 },
  ];

  return (
    <div className="_fd-radius-input">
      <ConfigItem
        label={t('style.borderRadius')}
        append={
          <div className="_fd-radius-con">
            {items.map((item) => (
              <div className="_fd-radius-item" key={item.key}>
                <div className="_fd-radius-icon" style={{ transform: 'rotate(' + item.rotate + 'deg)' }}>
                  <i className="fc-icon icon-radius" />
                </div>
                <SizeInput
                  unit={UNITS}
                  value={style[item.key]}
                  onChange={(v) => patch({ ...style, [item.key]: v })}
                />
              </div>
            ))}
          </div>
        }
      >
        <SizeInput unit={UNITS} value={style.com} onChange={batch} />
      </ConfigItem>
    </div>
  );
}

RadiusInput.displayName = 'RadiusInput';

export default RadiusInput;
