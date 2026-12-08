import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import StyleConfig, { decomposeStyle, recomposeStyle } from './style/StyleConfig';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k };
const wrap = (node: any) => createElement(DesignerProvider, { state: baseState }, node);

describe('designer/components（D4a-4：StyleConfig）', () => {
  // @cost ~2ms
  it('decomposeStyle：按键表分组、borderRadius 先摘出、opacity/scale 归一', () => {
    const parts = decomposeStyle({
      marginTop: '8px',
      padding: '4px',
      width: '100px',
      overflow: 'auto',
      position: 'absolute',
      top: '0px',
      borderTopStyle: 'solid',
      borderRadius: '4px',
      fontFamily: 'Arial',
      backgroundImage: 'url(/a.png)',
      opacity: '0.5',
      scale: '1.2',
      customKey: 'x',
    });
    expect(parts.space.marginTop).toBe('8px');
    expect(parts.space.padding).toBe('4px');
    expect(parts.size.width).toBe('100px');
    expect(parts.position.position).toBe('absolute');
    expect(parts.border.borderTopStyle).toBe('solid');
    expect(parts.radius).toBe('4px');
    expect(parts.font.fontFamily).toBe('Arial');
    expect(parts.background.backgroundImage).toBe('url(/a.png)');
    expect(parts.opacity).toBe(50);
    expect(parts.scale).toBe(120);
    expect(parts.formData.customKey).toBe('x');
  });

  // @cost ~2ms
  it('recomposeStyle：opacity/scale 百分比输出、styleKey 覆盖自定义键、空值剔除', () => {
    const style = recomposeStyle({
      space: { marginTop: '8px' },
      size: {},
      position: {},
      border: {},
      font: {},
      background: {},
      radius: '4px',
      color: '#fff',
      boxShadow: '',
      opacity: 50,
      scale: 120,
      formData: { marginTop: '1px', customKey: '' },
    });
    expect(style.opacity).toBe('50%');
    expect(style.scale).toBe('120%');
    expect(style.borderRadius).toBe('4px');
    expect(style.color).toBe('#fff');
    expect(style.marginTop).toBe('1px');
    expect(style.customKey).toBeUndefined();
    expect(style.boxShadow).toBeUndefined();
  });

  // @cost ~2ms
  it('recomposeStyle：100% 的 opacity/scale 不输出', () => {
    const style = recomposeStyle({
      space: {},
      size: {},
      position: {},
      border: {},
      font: {},
      background: {},
      radius: '',
      color: '',
      boxShadow: '',
      opacity: 100,
      scale: 100,
      formData: {},
    });
    expect(style.opacity).toBeUndefined();
    expect(style.scale).toBeUndefined();
  });

  // @cost ~30ms
  it('StyleConfig：渲染各子面板与两个滑杆', () => {
    const html = renderToStaticMarkup(
      wrap(createElement(StyleConfig, { value: { marginTop: '8px', opacity: '50%', color: '#fff' } })),
    );
    expect(html).toContain('_fd-style-config');
    expect(html).toContain('ant-slider');
    expect(html).toContain('style.opacity');
    expect(html).toContain('style.scale');
    expect(html).toContain('_fd-color-input');
  });

  // @cost ~5ms
  it('注册：StyleConfig 可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('StyleConfig')).toBe(StyleConfig);
  });
});
