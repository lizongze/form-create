/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/BorderInput.vue`。
 *
 * 边框配置：左侧"上/左/中/右/下"方位选择（边框字符按钮），右侧编辑该方位的
 * 线型（solid/dashed/dotted/double）、宽度（`SizeInput`）、颜色（`ColorInput`）。
 * - 中间 ╋ 表示整体（`active = ''`，键名 `borderStyle/borderColor/borderWidth`）；
 * - `borderStyleStr` 把非空项拼成 CSS 预览；
 * - 每次改动只更新当前方位的三个键，空值键在回写时被剔除。
 */
import { Select } from 'antd';
import { useEffect, useState } from 'react';

import ConfigItem from './ConfigItem';
import ColorInput from './ColorInput';
import SizeInput from './SizeInput';
import { toLine } from '../../../utils';
import { emitFieldValue, fieldValue, useDesignerT } from '../../designerState';

export interface BorderInputProps {
  value?: Record<string, any>;
  modelValue?: Record<string, any>;
  onChange?: (value: Record<string, any>) => void;
  onUpdateValue?: (value: Record<string, any>) => void;
}

const POSITIONS = ['Top', 'Left', 'Bottom', 'Right'];
const TYPES = ['Style', 'Color', 'Width'];
const LINE_TYPES = ['solid', 'dashed', 'dotted', 'double'];

export function borderKeys(): string[] {
  const keys: string[] = ['', ...POSITIONS].flatMap((side) => TYPES.map((type) => 'border' + side + type));
  return keys;
}

export function tidyBorderValue(value: Record<string, any>): Record<string, string> {
  const style: Record<string, string> = {};
  borderKeys().forEach((k) => {
    style[k] = (value || {})[k] || '';
  });
  return style;
}

export function buildBorderValue(style: Record<string, string>): Record<string, string> {
  return Object.keys(style).reduce((acc: Record<string, string>, key) => {
    if (style[key] !== '') {
      acc[key] = style[key];
    }
    return acc;
  }, {});
}

export function borderStyleObject(style: Record<string, string>): Record<string, string> {
  const obj: Record<string, string> = {};
  Object.keys(style).forEach((key) => {
    if (style[key] !== '') {
      obj[toLine(key)] = style[key];
    }
  });
  return obj;
}

export function borderPreview(style: Record<string, string>): string {
  let str = '';
  Object.keys(style).forEach((key) => {
    if (style[key] !== '') {
      str += toLine(key) + ': ' + style[key] + ';';
    }
  });
  return str;
}

export function BorderInput(props: BorderInputProps) {
  const t = useDesignerT();
  const current = fieldValue(props, {});
  const [active, setActive] = useState('');
  const [borderStyle, setBorderStyle] = useState<Record<string, string>>(() => tidyBorderValue(current));

  useEffect(() => {
    setBorderStyle(tidyBorderValue(fieldValue(props, {})));
  }, [JSON.stringify(current)]);

  const patch = (next: Record<string, string>) => {
    setBorderStyle(next);
    emitFieldValue(props, buildBorderValue(next));
  };

  const pushSide = (type: string, value: string) => {
    const next = { ...borderStyle, ['border' + active + type]: value || '' };
    patch(next);
  };

  const curStyle = borderStyle['border' + active + 'Style'] || '';
  const curColor = borderStyle['border' + active + 'Color'] || '';
  const curWidth = borderStyle['border' + active + 'Width'] || '';

  const lineType = LINE_TYPES.map((k) => ({ value: k, label: t('style.' + k) }));

  const boxChar: Record<string, string> = { Top: '┳', Left: '┣', '': '╋', Right: '┫', Bottom: '┻' };

  return (
    <ConfigItem
      label={t('style.border')}
      append={
        <div className="_fd-border-input">
          <div className="_fd-bi-left">
            <div className="_fd-bil-row">
              <div
                className={'_fd-bil-col' + (active === 'Top' ? ' active' : '')}
                onClick={() => setActive('Top')}
              >
                ┳
              </div>
            </div>
            <div className="_fd-bil-row">
              <div
                className={'_fd-bil-col' + (active === 'Left' ? ' active' : '')}
                onClick={() => setActive('Left')}
              >
                ┣
              </div>
              <div className={'_fd-bil-col' + (active === '' ? ' active' : '')} onClick={() => setActive('')}>
                ╋
              </div>
              <div
                className={'_fd-bil-col' + (active === 'Right' ? ' active' : '')}
                onClick={() => setActive('Right')}
              >
                ┫
              </div>
            </div>
            <div className="_fd-bil-row">
              <div
                className={'_fd-bil-col' + (active === 'Bottom' ? ' active' : '')}
                onClick={() => setActive('Bottom')}
              >
                ┻
              </div>
            </div>
          </div>
          <div className="_fd-bi-right">
            <Select
              allowClear
              value={curStyle || undefined}
              onChange={(v) => pushSide('Style', v || '')}
              options={lineType.map((item) => ({
                value: item.value,
                label: (
                  <div className="_fd-bi-opt">
                    <div className={'_line ' + item.value} />
                  </div>
                ),
              }))}
            />
            <SizeInput value={curWidth} onChange={(v) => pushSide('Width', v)} />
            <ColorInput value={curColor} onChange={(v) => pushSide('Color', v)} />
          </div>
        </div>
      }
    >
      <div className="line-box" style={borderStyleObject(borderStyle) as any}>
        <div className="line-box-con" />
      </div>
    </ConfigItem>
  );
}

BorderInput.displayName = 'BorderInput';

export default BorderInput;
