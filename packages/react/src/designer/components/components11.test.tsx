import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import FontInput, { buildFontValue, fontStyleObject, tidyFontValue } from './style/FontInput';
import PositionInput, { buildPositionValue, tidyPositionValue } from './style/PositionInput';
import RadiusInput, { buildRadiusValue, commonRadius, tidyRadiusValue } from './style/RadiusInput';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k };
const wrap = (node: any) => createElement(DesignerProvider, { state: baseState }, node);

describe('designer/components（D4a-3a：FontInput / PositionInput / RadiusInput）', () => {
  // @cost ~1ms
  it('tidyFontValue/buildFontValue/fontStyleObject：8 键补齐、空值剔除、toLine 转换', () => {
    const tidy = tidyFontValue({ fontSize: '14px', textAlign: 'center' });
    expect(Object.keys(tidy)).toHaveLength(8);
    expect(buildFontValue({ ...tidy, fontSize: '' })).toEqual({ textAlign: 'center' });
    expect(fontStyleObject({ fontSize: '14px', lineHeight: '20px' })).toEqual({
      'font-size': '14px',
      'line-height': '20px',
    });
  });

  // @cost ~1ms
  it('tidyPositionValue/buildPositionValue：5 键与空值剔除', () => {
    const tidy = tidyPositionValue({ position: 'absolute', left: '1px' });
    expect(Object.keys(tidy)).toHaveLength(5);
    expect(buildPositionValue({ ...tidy, left: '' })).toEqual({ position: 'absolute' });
  });

  // @cost ~1ms
  it('tidyRadiusValue：1/2/3/4 值的 CSS 展开规则', () => {
    expect(tidyRadiusValue('4px')).toMatchObject({ left: '4px', top: '4px', right: '4px', bottom: '4px' });
    expect(tidyRadiusValue('1px 2px')).toMatchObject({ left: '1px', top: '2px', right: '1px', bottom: '2px' });
    expect(tidyRadiusValue('1px 2px 3px')).toMatchObject({ left: '1px', top: '2px', right: '3px', bottom: '2px' });
    expect(tidyRadiusValue('1px 2px 3px 4px')).toMatchObject({
      left: '1px',
      top: '2px',
      right: '3px',
      bottom: '4px',
    });
  });

  // @cost ~1ms
  it('commonRadius/buildRadiusValue：四角相同才显示总圆角、空角补 0px、全空为空串', () => {
    expect(commonRadius({ left: '4px', top: '4px', right: '4px', bottom: '4px' })).toBe('4px');
    expect(commonRadius({ left: '4px', top: '2px', right: '4px', bottom: '4px' })).toBe('');
    expect(buildRadiusValue({ left: '4px', top: '', right: '', bottom: '' })).toBe('4px 0px 0px 0px');
    expect(buildRadiusValue({ left: '', top: '', right: '', bottom: '' })).toBe('');
  });

  // @cost ~20ms
  it('FontInput：预览块带 style，7 个表单项', () => {
    const html = renderToStaticMarkup(wrap(createElement(FontInput, { value: { fontSize: '14px' } })));
    expect(html).toContain('_fd-fi-box');
    expect(html).toContain('font-size:14px');
    // 展开面板默认折叠，首屏是预览块 + 箭头
    expect(html).toContain('icon-down');
  });

  // @cost ~20ms
  it('PositionInput / RadiusInput：渲染内容区与展开箭头', () => {
    const pos = renderToStaticMarkup(wrap(createElement(PositionInput, { value: { position: 'absolute' } })));
    expect(pos).toContain('_fd-pos-input');
    expect(pos).toContain('ant-select');
    const radius = renderToStaticMarkup(wrap(createElement(RadiusInput, { value: '4px' })));
    expect(radius).toContain('_fd-radius-input');
    expect(radius).toContain('_fd-size-input');
  });

  // @cost ~5ms
  it('注册：Font/Position/Radius 可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('FontInput')).toBe(FontInput);
    expect(designerForm.component('PositionInput')).toBe(PositionInput);
    expect(designerForm.component('RadiusInput')).toBe(RadiusInput);
  });
});
