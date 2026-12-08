/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/BoxSizeInput.vue`。
 *
 * 盒尺寸配置：宽/高/最小宽高/最大宽高（`SizeInput`）+ 溢出方式（visible/hidden/scroll/auto）。
 * - 折叠标题右侧显示"已配置"（`struct.configured`）；
 * - `tidyValue` 用空串补齐 7 个键；
 * - `onInput` 剔除空值；`changeOverflow` 再次点击同一项会取消（置空）。
 */
import { Form, Radio, Tooltip } from 'antd';
import { useEffect, useState } from 'react';

import ConfigItem from './ConfigItem';
import SizeInput from './SizeInput';
import { emitFieldValue, fieldValue, useDesignerT } from '../../designerState';

export interface BoxSizeInputProps {
  value?: Record<string, any>;
  modelValue?: Record<string, any>;
  onChange?: (value: Record<string, any>) => void;
  onUpdateValue?: (value: Record<string, any>) => void;
}

export const BOX_SIZE_KEYS = [
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
] as const;

export const BOX_OVERFLOW = [
  { value: 'visible', icon: 'icon-eye' },
  { value: 'hidden', icon: 'icon-eye-close' },
  { value: 'scroll', icon: 'icon-scroll' },
  { value: 'auto', text: 'Auto' },
];

export function tidyBoxSizeValue(value: Record<string, any>): Record<string, string> {
  const style: Record<string, string> = {
    width: '',
    minWidth: '',
    maxWidth: '',
    height: '',
    minHeight: '',
    maxHeight: '',
    overflow: '',
  };
  if (value) {
    Object.keys(style).forEach((k) => {
      if (value[k]) {
        style[k] = value[k];
      }
    });
  }
  return style;
}

export function buildBoxSizeValue(style: Record<string, string>): Record<string, string> {
  return Object.keys(style).reduce((acc: Record<string, string>, key) => {
    if (style[key] !== '') {
      acc[key] = style[key];
    }
    return acc;
  }, {});
}

export function BoxSizeInput(props: BoxSizeInputProps) {
  const t = useDesignerT();
  const current = fieldValue(props, {});
  const [boxStyle, setBoxStyle] = useState<Record<string, string>>(() => tidyBoxSizeValue(current));

  useEffect(() => {
    setBoxStyle(tidyBoxSizeValue(fieldValue(props, {})));
  }, [JSON.stringify(current)]);

  const patch = (next: Record<string, string>) => {
    setBoxStyle(next);
    emitFieldValue(props, buildBoxSizeValue(next));
  };

  const changeOverflow = (val: string) => {
    patch({ ...boxStyle, overflow: boxStyle.overflow === val ? '' : val });
  };

  return (
    <div className="_fd-box-size-input">
      <ConfigItem
        label={t('props.size')}
        info={Object.keys(current || {}).length > 0 ? t('struct.configured') : ''}
        append={
          <Form layout="vertical" size="small">
            {BOX_SIZE_KEYS.map((key) => (
              <Form.Item label={t('style.' + key)} key={key}>
                <SizeInput
                  value={boxStyle[key]}
                  onChange={(v) => patch({ ...boxStyle, [key]: v })}
                />
              </Form.Item>
            ))}
            <Form.Item label={t('style.overflow.name')} style={{ gridColumn: 'span 2' }}>
              <Radio.Group value={boxStyle.overflow || undefined}>
                {BOX_OVERFLOW.map((item) => (
                  <Tooltip title={t('style.overflow.' + item.value)} placement="top" key={item.value}>
                    <Radio.Button value={item.value} onClick={() => changeOverflow(item.value)}>
                      {item.text ? <span style={{ fontSize: 12, lineHeight: '16px' }}>Auto</span> : <i className={'fc-icon ' + item.icon} />}
                    </Radio.Button>
                  </Tooltip>
                ))}
              </Radio.Group>
            </Form.Item>
          </Form>
        }
      />
    </div>
  );
}

BoxSizeInput.displayName = 'BoxSizeInput';

export default BoxSizeInput;
