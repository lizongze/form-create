/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/BackgroundInput.vue`。
 *
 * 背景配置：颜色 + 图片 URL/本地文件 + 尺寸（cover/contain/auto/自定义 X×Y）+ 重复方式 + 位置 X/Y。
 * 关键语义（逐行保留）：
 * - `tidyValue` 把 `backgroundImage: url(...)` 反解成 URL 输入框的值；
 * - `parseBackgroundSize` 识别预设值，否则按空格拆成 X/Y 并标记 `custom`；
 * - `onSizeChange` 用 `auto` 补齐缺省轴；`onPositionChange` 用 `0` 补齐；
 * - `onInput` 组装时丢弃空字符串键；
 * - 本地文件用 `FileReader` 转 dataURL。
 */
import { Form, Input, Select } from 'antd';
import { useEffect, useState } from 'react';

import ConfigItem from './ConfigItem';
import ColorInput from './ColorInput';
import SizeInput from './SizeInput';
import { emitFieldValue, fieldValue, useDesignerT } from '../../designerState';

export interface BackgroundInputProps {
  value?: Record<string, any>;
  modelValue?: Record<string, any>;
  onChange?: (value: Record<string, any>) => void;
  onUpdateValue?: (value: Record<string, any>) => void;
}

export interface BackgroundValue {
  backgroundColor: string;
  backgroundImageUrl: string;
  backgroundStyle: Record<string, string>;
  backgroundSizeX: string;
  backgroundSizeY: string;
  backgroundPositionX: string;
  backgroundPositionY: string;
  sizeSelectValue: string;
}

export function parseBackgroundSize(size: string): { sizeSelectValue: string; x: string; y: string } {
  if (!size) {
    return { sizeSelectValue: '', x: '', y: '' };
  }
  if (size === 'cover' || size === 'contain' || size === 'auto') {
    return { sizeSelectValue: size, x: '', y: '' };
  }
  const parts = size.split(/\s+/);
  return { sizeSelectValue: 'custom', x: parts[0] || '', y: parts[1] || '' };
}

export function parseBackgroundPosition(position: string): { x: string; y: string } {
  if (!position) {
    return { x: '', y: '' };
  }
  const parts = position.split(/\s+/);
  return { x: parts[0] || '', y: parts[1] || '' };
}

export function tidyBackgroundValue(value: Record<string, any>): BackgroundValue {
  const v = value || {};
  const bgImage = v.backgroundImage || '';
  let backgroundImageUrl = '';
  if (bgImage) {
    const match = bgImage.match(/url\(['"]?([^'"]+)['"]?\)/);
    backgroundImageUrl = match ? match[1] : bgImage;
  }
  const size = parseBackgroundSize(v.backgroundSize || '');
  const position = parseBackgroundPosition(v.backgroundPosition || '');
  return {
    backgroundColor: v.backgroundColor || '',
    backgroundImageUrl,
    backgroundStyle: {
      backgroundImage: bgImage,
      backgroundSize: v.backgroundSize || '',
      backgroundPosition: v.backgroundPosition || '',
      backgroundRepeat: v.backgroundRepeat || '',
    },
    backgroundSizeX: size.x,
    backgroundSizeY: size.y,
    backgroundPositionX: position.x,
    backgroundPositionY: position.y,
    sizeSelectValue: size.sizeSelectValue,
  };
}

export function buildBackgroundValue(state: BackgroundValue): Record<string, any> {
  const style: Record<string, any> = {
    backgroundColor: state.backgroundColor || '',
    ...Object.keys(state.backgroundStyle).reduce((acc: Record<string, any>, key) => {
      if (state.backgroundStyle[key] !== '') {
        acc[key] = state.backgroundStyle[key];
      }
      return acc;
    }, {}),
  };
  Object.keys(style).forEach((k) => {
    if (style[k] === '') {
      delete style[k];
    }
  });
  return style;
}

export function BackgroundInput(props: BackgroundInputProps) {
  const t = useDesignerT();
  const current = fieldValue(props, {});
  const [state, setState] = useState<BackgroundValue>(() => tidyBackgroundValue(current));

  useEffect(() => {
    setState(tidyBackgroundValue(fieldValue(props, {})));
  }, [JSON.stringify(current)]);

  const patch = (next: Partial<BackgroundValue>, silent?: boolean) => {
    const merged = { ...state, ...next };
    setState(merged);
    if (!silent) {
      emitFieldValue(props, buildBackgroundValue(merged));
    }
  };

  const sizeType = (() => {
    const size = t('style.background.size') || {};
    return [
      { label: size.cover || 'cover', value: 'cover' },
      { label: size.contain || 'contain', value: 'contain' },
      { label: size.auto || 'auto', value: 'auto' },
    ];
  })();

  const repeatType = (() => {
    const repeat = t('style.background.repeat') || {};
    return ['no-repeat', 'repeat', 'repeat-x', 'repeat-y', 'round', 'space'].map((v) => ({
      label: repeat[v] || v,
      value: v,
    }));
  })();

  const onSizeSelectChange = (value: string) => {
    const style = { ...state.backgroundStyle };
    let x = state.backgroundSizeX;
    let y = state.backgroundSizeY;
    if (!value) {
      style.backgroundSize = '';
      x = '';
      y = '';
    } else if (value === 'custom') {
      if (x || y) {
        style.backgroundSize = [x || 'auto', y || 'auto'].join(' ');
      } else {
        style.backgroundSize = '';
      }
    } else {
      style.backgroundSize = value;
      x = '';
      y = '';
    }
    patch({
      sizeSelectValue: value,
      backgroundStyle: style,
      backgroundSizeX: x,
      backgroundSizeY: y,
    });
  };

  const onSizeChange = (axis: 'x' | 'y') => (value: string) => {
    const style = { ...state.backgroundStyle };
    const x = axis === 'x' ? value : state.backgroundSizeX;
    const y = axis === 'y' ? value : state.backgroundSizeY;
    style.backgroundSize = x || y ? [x || 'auto', y || 'auto'].join(' ') : '';
    patch({ backgroundStyle: style, backgroundSizeX: x, backgroundSizeY: y });
  };

  const onPositionChange = (axis: 'x' | 'y') => (value: string) => {
    const style = { ...state.backgroundStyle };
    const x = axis === 'x' ? value : state.backgroundPositionX;
    const y = axis === 'y' ? value : state.backgroundPositionY;
    style.backgroundPosition = x || y ? [x || '0', y || '0'].join(' ') : '';
    patch({ backgroundStyle: style, backgroundPositionX: x, backgroundPositionY: y });
  };

  const onImageUrlChange = (url: string) => {
    patch({
      backgroundImageUrl: url,
      backgroundStyle: { ...state.backgroundStyle, backgroundImage: url ? `url(${url})` : '' },
    });
  };

  const handleImageInput = () => {
    if (typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e: any) => {
      const file = e.target.files && e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event: any) => {
          onImageUrlChange(event.target.result);
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  };

  return (
    <ConfigItem
      label={t('style.background.name')}
      append={
        <div className="_fd-background-input">
          <Form size="small" layout="vertical">
            <Form.Item label={t('style.background.image')} className="_fd-bg-image-item">
              <Input
                allowClear
                value={state.backgroundImageUrl}
                placeholder={t('style.background.placeholder')}
                onChange={(e) => onImageUrlChange(e.target.value)}
                onPressEnter={() => onImageUrlChange(state.backgroundImageUrl)}
                suffix={
                  <div style={{ cursor: 'pointer' }} onClick={handleImageInput}>
                    <i className="fc-icon icon-image" />
                  </div>
                }
              />
            </Form.Item>
            <div className="_fd-bg-size-repeat-row">
              <Form.Item label={t('style.background.size.name')} className="_fd-bg-size-item">
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  value={state.sizeSelectValue || undefined}
                  onChange={onSizeSelectChange}
                  options={[...sizeType, { label: t('style.background.size.custom') || 'custom', value: 'custom' }]}
                />
                {state.sizeSelectValue === 'custom' ? (
                  <div className="_fd-bg-size-custom">
                    <SizeInput value={state.backgroundSizeX} onChange={onSizeChange('x')} />
                    <span style={{ margin: '0 5px' }}>×</span>
                    <SizeInput value={state.backgroundSizeY} onChange={onSizeChange('y')} />
                  </div>
                ) : null}
              </Form.Item>
              <Form.Item label={t('style.background.repeat.name')} className="_fd-bg-repeat-item">
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  value={state.backgroundStyle.backgroundRepeat || undefined}
                  onChange={(v) => patch({ backgroundStyle: { ...state.backgroundStyle, backgroundRepeat: v || '' } })}
                  options={repeatType}
                />
              </Form.Item>
            </div>
            <Form.Item label={t('style.background.position')} className="_fd-bg-position-item">
              <div className="_fd-bg-position">
                <SizeInput value={state.backgroundPositionX} onChange={onPositionChange('x')} />
                <SizeInput value={state.backgroundPositionY} onChange={onPositionChange('y')} />
              </div>
            </Form.Item>
          </Form>
        </div>
      }
    >
      <ColorInput
        value={state.backgroundColor}
        onChange={(v) => patch({ backgroundColor: v })}
      />
    </ConfigItem>
  );
}

BackgroundInput.displayName = 'BackgroundInput';

export default BackgroundInput;
