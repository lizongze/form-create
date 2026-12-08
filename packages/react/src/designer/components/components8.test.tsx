import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import ColorInput from './style/ColorInput';
import ConfigItem from './style/ConfigItem';
import SizeInput from './style/SizeInput';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k };
const wrap = (state: any, node: any) => createElement(DesignerProvider, { state }, node);

describe('designer/components（D4a-1：ColorInput / ConfigItem / SizeInput）', () => {
  // @cost ~10ms
  it('ColorInput：文本框 + 取色器，带当前值', () => {
    const html = renderToStaticMarkup(wrap(baseState, createElement(ColorInput, { value: '#ff0000' })));
    expect(html).toContain('_fd-color-input');
    expect(html).toContain('type="color"');
    expect(html).toContain('#ff0000');
  });

  // @cost ~10ms
  it('ConfigItem：label + info 渲染，带 append 时出现箭头', () => {
    const html = renderToStaticMarkup(
      wrap(baseState, createElement(ConfigItem, { label: '背景', info: 'auto' })),
    );
    expect(html).toContain('_fd-config-item');
    expect(html).toContain('背景');
    expect(html).toContain('_fd-ci-info');
    expect(html).not.toContain('icon-down');
    const withAppend = renderToStaticMarkup(
      wrap(
        baseState,
        createElement(ConfigItem, { label: '背景', append: createElement('span', {}, '面板') }),
      ),
    );
    expect(withAppend).toContain('icon-down');
  });

  // @cost ~10ms
  it('ConfigItem：children 优先于 info，warning 走 Warning 包装', () => {
    const html = renderToStaticMarkup(
      wrap(
        baseState,
        createElement(ConfigItem, {
          label: 'x',
          info: 'info',
          warning: '注意',
          children: createElement('i', { className: 'fc-icon icon-edit' }),
        }),
      ),
    );
    expect(html).toContain('icon-edit');
    expect(html).toContain('_fd-warning-text');
    expect(html).not.toContain('_fd-ci-info');
  });

  // @cost ~10ms
  it('SizeInput：普通数值渲染 InputNumber + 单位按钮；auto 渲染切换按钮', () => {
    const html = renderToStaticMarkup(wrap(baseState, createElement(SizeInput, { value: '12px' })));
    expect(html).toContain('_fd-size-input');
    expect(html).toContain('ant-input-number');
    expect(html).toContain('px');
    const auto = renderToStaticMarkup(wrap(baseState, createElement(SizeInput, { value: 'auto' })));
    expect(auto).toContain('auto');
    expect(auto).not.toContain('ant-input-number');
  });

  // @cost ~5ms
  it('注册：D4a-1 组件可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('ColorInput')).toBe(ColorInput);
    expect(designerForm.component('ConfigItem')).toBe(ConfigItem);
    expect(designerForm.component('SizeInput')).toBe(SizeInput);
  });
});
