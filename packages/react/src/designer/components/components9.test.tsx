import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import BackgroundInput, {
  buildBackgroundValue,
  parseBackgroundPosition,
  parseBackgroundSize,
  tidyBackgroundValue,
} from './style/BackgroundInput';
import BorderInput, { borderKeys, borderStyleObject, buildBorderValue, tidyBorderValue } from './style/BorderInput';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k };
const wrap = (node: any) => createElement(DesignerProvider, { state: baseState }, node);

describe('designer/components（D4a-2a：BackgroundInput / BorderInput）', () => {
  // @cost ~1ms
  it('parseBackgroundSize：空/预设/自定义三分支', () => {
    expect(parseBackgroundSize('')).toEqual({ sizeSelectValue: '', x: '', y: '' });
    expect(parseBackgroundSize('cover')).toEqual({ sizeSelectValue: 'cover', x: '', y: '' });
    expect(parseBackgroundSize('100px 50%')).toEqual({ sizeSelectValue: 'custom', x: '100px', y: '50%' });
  });

  // @cost ~1ms
  it('parseBackgroundPosition：按空格拆 X/Y', () => {
    expect(parseBackgroundPosition('')).toEqual({ x: '', y: '' });
    expect(parseBackgroundPosition('10px 20px')).toEqual({ x: '10px', y: '20px' });
  });

  // @cost ~1ms
  it('tidyBackgroundValue/buildBackgroundValue：url 反解与空值剔除', () => {
    const tidy = tidyBackgroundValue({
      backgroundColor: '#fff',
      backgroundImage: 'url(/a.png)',
      backgroundSize: 'cover',
      backgroundRepeat: 'no-repeat',
      backgroundPosition: 'center top',
    });
    expect(tidy.backgroundImageUrl).toBe('/a.png');
    expect(tidy.sizeSelectValue).toBe('cover');
    expect(tidy.backgroundPositionX).toBe('center');
    const built = buildBackgroundValue({ ...tidy, backgroundColor: '' });
    expect(built.backgroundImage).toBe('url(/a.png)');
    expect(built.backgroundColor).toBeUndefined();
  });

  // @cost ~1ms
  it('borderKeys/tidy/build/styleObject：15 个键与合并语义', () => {
    expect(borderKeys()).toHaveLength(15);
    const tidy = tidyBorderValue({ borderTopStyle: 'solid' });
    expect(tidy.borderTopStyle).toBe('solid');
    expect(tidy.borderLeftWidth).toBe('');
    const built = buildBorderValue({ ...tidy, borderTopColor: '' });
    expect(built.borderTopColor).toBeUndefined();
    expect(built.borderTopStyle).toBe('solid');
    expect(borderStyleObject({ borderTopStyle: 'solid', borderLeftWidth: '1px' })).toEqual({
      'border-top-style': 'solid',
      'border-left-width': '1px',
    });
  });

  // @cost ~20ms
  it('BackgroundInput：渲染 ConfigItem 与颜色输入', () => {
    const html = renderToStaticMarkup(wrap(createElement(BackgroundInput, { value: { backgroundColor: '#fff' } })));
    expect(html).toContain('_fd-config-item');
    expect(html).toContain('_fd-color-input');
  });

  // @cost ~20ms
  it('BorderInput：渲染方位按钮、线型选择与尺寸/颜色输入', () => {
    const html = renderToStaticMarkup(wrap(createElement(BorderInput, { value: { borderStyle: 'solid' } })));
    // append 面板默认折叠（与上游一致：点箭头展开），首屏只有标签与预览条
    expect(html).toContain('style.border');
    expect(html).toContain('line-box');
    expect(html).toContain('icon-down');
  });

  // @cost ~5ms
  it('注册：BackgroundInput/BorderInput 可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('BackgroundInput')).toBe(BackgroundInput);
    expect(designerForm.component('BorderInput')).toBe(BorderInput);
  });
});
