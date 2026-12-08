import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import ShadowContent, { buildShadow, parseShadow } from './style/ShadowContent';
import ShadowInput, { SHADOW_PRESETS } from './style/ShadowInput';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k };
const wrap = (node: any) => createElement(DesignerProvider, { state: baseState }, node);

describe('designer/components（D4a-3b：ShadowInput / ShadowContent）', () => {
  // @cost ~1ms
  it('parseShadow：数值/单位/颜色解析与位置映射', () => {
    const { form, position } = parseShadow('3px 5px 7px 2px #CBCBCB');
    expect(form.x).toBe(3);
    expect(form.y).toBe(5);
    expect(form.vague).toBe(7);
    expect(form.extend).toBe(2);
    expect(form.color).toBe('#CBCBCB');
    expect(form.x_unit).toBe('px');
    expect(typeof position.left).toBe('number');
  });

  // @cost ~1ms
  it('parseShadow：rgba 与 inset 分支', () => {
    const rgba = parseShadow('1px 2px 3px 4px rgba(0, 0, 0, 0.5)');
    expect(rgba.form.color).toBe('rgba(0, 0, 0, 0.5)');
    expect(rgba.form.x).toBe(1);
    const inset = parseShadow('1px 2px 3px 4px #000 inset');
    expect(inset.form.type).toBe('inset');
  });

  // @cost ~1ms
  it('buildShadow：全 0 为空串、inset 追加标记、单位拼接', () => {
    const base: any = {
      color: '#000',
      type: 'external',
      x: 0,
      y: 0,
      vague: 0,
      extend: 0,
      x_unit: 'px',
      y_unit: '%',
      vague_unit: 'rem',
      extend_unit: 'em',
    };
    expect(buildShadow(base)).toBe('');
    expect(buildShadow({ ...base, x: 2, type: 'inset' })).toBe('2px 0% 0rem 0em #000 inset');
  });

  // @cost ~20ms
  it('ShadowInput：输入框 + 预设入口', () => {
    const html = renderToStaticMarkup(wrap(createElement(ShadowInput, { value: '3px 5px 7px 2px #CBCBCB' })));
    expect(html).toContain('_fd-shadow-input');
    expect(html).toContain('icon-setting');
    expect(SHADOW_PRESETS).toHaveLength(3);
  });

  // @cost ~20ms
  it('ShadowContent：渲染模式选择、颜色、四个数值项与取点方块', () => {
    const html = renderToStaticMarkup(wrap(createElement(ShadowContent, { value: '3px 5px 7px 2px #CBCBCB' })));
    expect(html).toContain('_fd-shadow-content');
    expect(html).toContain('_fd-sc-box');
    expect(html).toContain('center-spot');
    expect((html.match(/ant-input-number|ant-input/g) || []).length).toBeGreaterThanOrEqual(4);
  });

  // @cost ~5ms
  it('注册：ShadowInput/ShadowContent 可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('ShadowInput')).toBe(ShadowInput);
    expect(designerForm.component('ShadowContent')).toBe(ShadowContent);
  });
});
