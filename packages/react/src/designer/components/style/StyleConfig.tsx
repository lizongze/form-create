/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/StyleConfig.vue`。
 *
 * 样式面板总装：把规则的 `style` 对象拆成若干子面板（间距/尺寸/颜色/背景/边框/圆角/字体/阴影/定位/
 * 透明度/缩放/自定义），任一子面板变化后重新拼回完整 style。
 *
 * 关键语义（逐行保留）：
 * - `tidyStyle`：margin/padding 类键归 `space`、尺寸/定位/字体/背景按键表归组；`borderRadius` 先摘出再归 `border`；
 *   `opacity` 若 <1 视为小数并 ×100；`scale` 数字 >0 时 ×100；其余键留在 `formData`（自定义）；
 * - `onInput`：`formData` 里的 styleKey（含连字符写法）优先覆盖；`opacity` 仅在 `>=0 && <100` 输出百分比；
 *   `scale` 仅在 `!==100` 输出百分比；空值键剔除。
 */
import { Slider } from 'antd';
import { useEffect, useState } from 'react';

import ConfigItem from './ConfigItem';
import ColorInput from './ColorInput';
import BoxSpaceInput from './BoxSpaceInput';
import BoxSizeInput from './BoxSizeInput';
import BackgroundInput from './BackgroundInput';
import BorderInput from './BorderInput';
import RadiusInput from './RadiusInput';
import FontInput from './FontInput';
import ShadowInput from './ShadowInput';
import PositionInput from './PositionInput';
import TableOptions from '../TableOptions';
import { isNull } from '../../utils';
import { toCase, toLine } from '../../../utils';
import { emitFieldValue, fieldValue, useDesignerT } from '../../designerState';

export interface StyleConfigProps {
  value?: Record<string, any>;
  modelValue?: Record<string, any>;
  onChange?: (value: Record<string, any>) => void;
  onUpdateValue?: (value: Record<string, any>) => void;
}

export const FONT_KEYS = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'textDecoration',
  'textAlign',
  'lineHeight',
  'letterSpacing',
];

export const SIZE_KEYS = ['height', 'width', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'overflow'];

export const POSITION_KEYS = ['position', 'top', 'left', 'bottom', 'right'];

export const BACKGROUND_KEYS = [
  'backgroundColor',
  'backgroundImage',
  'backgroundSize',
  'backgroundPosition',
  'backgroundRepeat',
];

export const STYLE_KEYS = [
  'color',
  'scale',
  'borderRadius',
  'boxShadow',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'margin',
  'padding',
  'opacity',
  'borderStyle',
  'borderColor',
  'borderWidth',
  'borderTopStyle',
  'borderTopColor',
  'borderTopWidth',
  'borderLeftStyle',
  'borderLeftColor',
  'borderLeftWidth',
  'borderBottomStyle',
  'borderBottomColor',
  'borderBottomWidth',
  'borderRightStyle',
  'borderRightColor',
  'borderRightWidth',
  ...FONT_KEYS,
  ...SIZE_KEYS,
  ...POSITION_KEYS,
  ...BACKGROUND_KEYS,
];

export interface StyleParts {
  space: Record<string, any>;
  size: Record<string, any>;
  position: Record<string, any>;
  border: Record<string, any>;
  font: Record<string, any>;
  background: Record<string, any>;
  radius: string;
  color: string;
  boxShadow: string;
  opacity: number;
  scale: number;
  formData: Record<string, any>;
}

export function decomposeStyle(input?: Record<string, any>): StyleParts {
  const style = { ...(input || {}) };

  const space: Record<string, any> = {};
  Object.keys(style).forEach((k) => {
    const key = toCase(k);
    if (['margin', 'padding'].indexOf(k) > -1) {
      space[key] = style[k];
    } else if (k.indexOf('margin') > -1 || k.indexOf('padding') > -1) {
      space[key] = style[k];
    }
  });

  const size: Record<string, any> = {};
  SIZE_KEYS.forEach((k) => {
    if (style[k]) size[k] = style[k];
  });

  const position: Record<string, any> = {};
  POSITION_KEYS.forEach((k) => {
    if (style[k]) position[k] = style[k];
  });

  const radius = style.borderRadius || '';
  delete style.borderRadius;

  const border: Record<string, any> = {};
  Object.keys(style).forEach((k) => {
    if (k.indexOf('border') === 0) {
      border[k] = style[k];
    }
  });

  let opacity = isNull(style.opacity) ? 100 : parseFloat(style.opacity) || 0;
  if (opacity && opacity < 1) {
    opacity = opacity * 100;
  }

  let scale: any = style.scale;
  if (isNull(style.scale)) {
    scale = 100;
  } else if (isNaN(Number(scale))) {
    scale = parseFloat(scale) || 100;
  } else {
    scale = scale > 0 ? scale * 100 : 0;
  }

  const font: Record<string, any> = {};
  FONT_KEYS.forEach((k) => {
    if (style[k]) font[k] = style[k];
  });

  const background: Record<string, any> = {};
  BACKGROUND_KEYS.forEach((k) => {
    if (style[k]) background[k] = style[k];
  });

  const boxShadow = style.boxShadow || '';
  const color = style.color || '';

  STYLE_KEYS.forEach((k) => {
    delete style[k];
  });

  return {
    space,
    size,
    position,
    border,
    font,
    background,
    radius,
    color,
    boxShadow,
    opacity,
    scale,
    formData: style,
  };
}

export function recomposeStyle(parts: StyleParts): Record<string, any> {
  let temp = { ...parts.formData };
  const overStyle: Record<string, any> = {};
  STYLE_KEYS.forEach((k) => {
    if (temp[k]) {
      overStyle[k] = temp[k];
      delete temp[k];
    } else {
      const v = toLine(k);
      if (temp[v]) {
        overStyle[k] = temp[v];
        delete temp[v];
      }
    }
  });

  const style: Record<string, any> = {
    ...temp,
    color: parts.color || '',
    opacity: parts.opacity >= 0 && parts.opacity < 100 ? parts.opacity + '%' : '',
    borderRadius: parts.radius || '',
    boxShadow: parts.boxShadow || '',
    scale: parts.scale >= 0 && parts.scale !== 100 ? parts.scale + '%' : '',
    ...parts.space,
    ...parts.size,
    ...parts.border,
    ...parts.font,
    ...parts.position,
    ...parts.background,
    ...overStyle,
  };

  Object.keys(style).forEach((k) => {
    if (isNull(style[k])) {
      delete style[k];
    }
  });
  return style;
}

export function StyleConfig(props: StyleConfigProps) {
  const t = useDesignerT();
  const current = fieldValue(props, {});
  const [parts, setParts] = useState<StyleParts>(() => decomposeStyle(current));

  useEffect(() => {
    setParts(decomposeStyle(fieldValue(props, {})));
  }, [JSON.stringify(current)]);

  const update = (patch: Partial<StyleParts>) => {
    const next = { ...parts, ...patch };
    setParts(next);
    emitFieldValue(props, recomposeStyle(next));
  };

  return (
    <div className="_fd-style-config">
      <BoxSpaceInput value={parts.space} onChange={(v) => update({ space: v })} />
      <BoxSizeInput value={parts.size} onChange={(v) => update({ size: v })} />
      <ConfigItem label={t('style.color')}>
        <ColorInput value={parts.color} onChange={(v) => update({ color: v })} />
      </ConfigItem>
      <BackgroundInput value={parts.background} onChange={(v) => update({ background: v })} />
      <BorderInput value={parts.border} onChange={(v) => update({ border: v })} />
      <RadiusInput value={parts.radius} onChange={(v) => update({ radius: v })} />
      <FontInput value={parts.font} onChange={(v) => update({ font: v })} />
      <ShadowInput value={parts.boxShadow} onChange={(v) => update({ boxShadow: v })} />
      <PositionInput value={parts.position} onChange={(v) => update({ position: v })} />
      <ConfigItem label={t('style.opacity')} className="_fd-opacity-input">
        <Slider value={parts.opacity} onChange={(v) => update({ opacity: v as number })} />
        <span>{parts.opacity}%</span>
      </ConfigItem>
      <ConfigItem label={t('style.scale')} className="_fd-opacity-input">
        <Slider min={80} max={120} value={parts.scale} onChange={(v) => update({ scale: v as number })} />
        <span>{parts.scale}%</span>
      </ConfigItem>
      <ConfigItem
        label={t('props.custom')}
        info={Object.keys(parts.formData).length > 0 ? t('struct.configured') : ''}
        append={
          <TableOptions
            value={parts.formData}
            valueType="object"
            column={[
              { label: t('props.key'), key: 'label' },
              { label: t('props.value'), key: 'value' },
            ]}
            onChange={(v) => update({ formData: v })}
          />
        }
      />
    </div>
  );
}

StyleConfig.displayName = 'StyleConfig';

export default StyleConfig;
