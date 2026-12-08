import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import BoxSizeInput, { buildBoxSizeValue, tidyBoxSizeValue } from './style/BoxSizeInput';
import BoxSpaceInput, { buildBoxSpaceValue, tidyBoxSpaceSize, tidyBoxSpaceValue } from './style/BoxSpaceInput';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k };
const wrap = (node: any) => createElement(DesignerProvider, { state: baseState }, node);

describe('designer/components（D4a-2b：BoxSizeInput / BoxSpaceInput）', () => {
  // @cost ~1ms
  it('tidyBoxSizeValue/buildBoxSizeValue：空串补齐与空值剔除', () => {
    const tidy = tidyBoxSizeValue({ width: '100px', overflow: 'auto' });
    expect(Object.keys(tidy)).toHaveLength(7);
    expect(tidy.width).toBe('100px');
    expect(tidy.height).toBe('');
    expect(buildBoxSizeValue({ ...tidy, width: '' })).toEqual({ overflow: 'auto' });
  });

  // @cost ~1ms
  it('tidyBoxSpaceSize：单位保留、纯数字补 px、auto 保留、非法置空', () => {
    expect(tidyBoxSpaceSize('12px')).toBe('12px');
    expect(tidyBoxSpaceSize('12')).toBe('12px');
    expect(tidyBoxSpaceSize('auto')).toBe('auto');
    expect(tidyBoxSpaceSize('abc')).toBe('');
    expect(tidyBoxSpaceSize('1.5rem')).toBe('1.5rem');
  });

  // @cost ~1ms
  it('tidyBoxSpaceValue/buildBoxSpaceValue：简写值补齐四方向', () => {
    const tidy = tidyBoxSpaceValue({ margin: '8px', padding: '4px' });
    expect(tidy.marginTop).toBe('8px');
    expect(tidy.marginLeft).toBe('8px');
    expect(tidy.paddingBottom).toBe('4px');
    expect(buildBoxSpaceValue({ ...tidy, marginTop: '' }).marginTop).toBeUndefined();
  });

  // @cost ~20ms
  it('BoxSizeInput：折叠行显示"已配置"信息', () => {
    const html = renderToStaticMarkup(wrap(createElement(BoxSizeInput, { value: { width: '10px' } })));
    expect(html).toContain('_fd-box-size-input');
    expect(html).toContain('struct.configured');
  });

  // @cost ~20ms
  it('BoxSpaceInput：渲染 margin/padding 四方向输入与锁/清空按钮', () => {
    const html = renderToStaticMarkup(wrap(createElement(BoxSpaceInput, { value: { margin: '8px' } })));
    expect(html).toContain('_fd-box-space-input');
    expect((html.match(/_fd-input/g) || []).length).toBeGreaterThanOrEqual(8);
    expect(html).toContain('icon-link2');
    expect(html).toContain('icon-delete-circle');
  });

  // @cost ~5ms
  it('注册：BoxSizeInput/BoxSpaceInput 可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('BoxSizeInput')).toBe(BoxSizeInput);
    expect(designerForm.component('BoxSpaceInput')).toBe(BoxSpaceInput);
  });
});
