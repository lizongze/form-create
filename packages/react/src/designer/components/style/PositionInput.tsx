/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/PositionInput.vue`。
 *
 * 定位配置：`position`（static/relative/absolute/fixed/sticky）+ 上右下左偏移（`SizeInput`，
 * 图标按方向旋转）。空值键在回写时剔除。
 */
import { Select } from 'antd';
import { useEffect, useState } from 'react';

import ConfigItem from './ConfigItem';
import SizeInput from './SizeInput';
import { emitFieldValue, fieldValue, useDesignerT } from '../../designerState';

export interface PositionInputProps {
  value?: Record<string, any>;
  modelValue?: Record<string, any>;
  onChange?: (value: Record<string, any>) => void;
  onUpdateValue?: (value: Record<string, any>) => void;
}

const POSITION_KEYS = ['position', 'left', 'right', 'top', 'bottom'];
const POSITION_TYPES = ['static', 'relative', 'absolute', 'fixed', 'sticky'];

export function tidyPositionValue(value: Record<string, any>): Record<string, string> {
  const style: Record<string, string> = {};
  POSITION_KEYS.forEach((k) => {
    style[k] = (value || {})[k] || '';
  });
  return style;
}

export function buildPositionValue(style: Record<string, string>): Record<string, string> {
  return Object.keys(style).reduce((acc: Record<string, string>, key) => {
    if (style[key] !== '') {
      acc[key] = style[key];
    }
    return acc;
  }, {});
}

export function PositionInput(props: PositionInputProps) {
  const t = useDesignerT();
  const current = fieldValue(props, {});
  const [style, setStyle] = useState<Record<string, string>>(() => tidyPositionValue(current));

  useEffect(() => {
    setStyle(tidyPositionValue(fieldValue(props, {})));
  }, [JSON.stringify(current)]);

  const patch = (next: Record<string, string>) => {
    setStyle(next);
    emitFieldValue(props, buildPositionValue(next));
  };

  const positionType = POSITION_TYPES.map((v) => ({ label: t('style.position.' + v), value: v }));

  const items: Array<{ key: string; rotate: number }> = [
    { key: 'left', rotate: 0 },
    { key: 'top', rotate: 90 },
    { key: 'bottom', rotate: -90 },
    { key: 'right', rotate: 180 },
  ];

  return (
    <div className="_fd-pos-input">
      <ConfigItem
        label={t('style.position.name')}
        append={
          <div className="_fd-pos-con">
            {items.map((item) => (
              <div className="_fd-pos-item" key={item.key}>
                <div className="_fd-pos-icon" style={{ transform: 'rotate(' + item.rotate + 'deg)' }}>
                  <i className="fc-icon icon-position-left" />
                </div>
                <SizeInput
                  value={style[item.key]}
                  onChange={(v) => patch({ ...style, [item.key]: v })}
                />
              </div>
            ))}
          </div>
        }
      >
        <Select
          allowClear
          value={style.position || undefined}
          onChange={(v) => patch({ ...style, position: v || '' })}
          options={positionType}
        />
      </ConfigItem>
    </div>
  );
}

PositionInput.displayName = 'PositionInput';

export default PositionInput;
