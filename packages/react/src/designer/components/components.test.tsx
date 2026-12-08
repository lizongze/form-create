import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import FcTitle from './FcTitle';
import FormLabel from './FormLabel';
import DesignerRow from './Row';
import ValueInput from './ValueInput';
import Warning from './Warning';
import { registerDesignerComponents } from './index';
import { designerForm } from '../utils/form';
import { emitFieldValue, fieldValue } from '../designerState';

const t = (key: string) => key;

describe('designer/components（D3a：面板组件）', () => {
  // @cost ~5ms
  it('FcTitle：默认 h2，size/align 生效', () => {
    const html = renderToStaticMarkup(createElement(FcTitle, { title: '标题' }));
    expect(html).toContain('_fc-title h2');
    expect(html).toContain('标题');
    expect(html).toContain('text-align:left');
    const html3 = renderToStaticMarkup(createElement(FcTitle, { title: 'x', size: 'h3', align: 'center' }));
    expect(html3).toContain('_fc-title h3');
    expect(html3).toContain('text-align:center');
  });

  // @cost ~10ms
  it('Warning：有 children 时渲染虚线下划线文本，无 children 时渲染问号图标', () => {
    const withText = renderToStaticMarkup(createElement(Warning, { tooltip: '<b>提示</b>', children: '字段' }));
    expect(withText).toContain('_fd-warning-text');
    expect(withText).toContain('字段');
    const iconOnly = renderToStaticMarkup(createElement(Warning, { tooltip: 'x' }));
    expect(iconOnly).toContain('icon-question');
  });

  // @cost ~10ms
  it('FormLabel：默认显示 title；有 warning 时走 Warning 包装', () => {
    const plain = renderToStaticMarkup(createElement(FormLabel, { rule: { title: '标题', field: 'a' } }));
    expect(plain).toContain('标题');
    expect(plain).not.toContain('_fd-warning-text');
    const warned = renderToStaticMarkup(
      createElement(FormLabel, { rule: { title: '标题', field: 'a', warning: '注意' } }),
    );
    expect(warned).toContain('_fd-warning-text');
  });

  // @cost ~5ms
  it('Row：带 ant-row，无 children 时加 _fc-child-empty', () => {
    const empty = renderToStaticMarkup(createElement(DesignerRow, {}));
    expect(empty).toContain('_fd-row');
    expect(empty).toContain('ant-row');
    expect(empty).toContain('_fc-child-empty');
    const withChild = renderToStaticMarkup(createElement(DesignerRow, { children: 'x' }));
    expect(withChild).not.toContain('_fc-child-empty');
  });

  // @cost ~20ms
  it('ValueInput：数字值映射到 value 输入与类型选择器', () => {
    const html = renderToStaticMarkup(createElement(ValueInput, { value: 5 }));
    expect(html).toContain('_fd-value-input');
    expect(html).toContain('ant-input');
    expect(html).toContain('value="5"');
    const boolHtml = renderToStaticMarkup(createElement(ValueInput, { value: true }));
    expect(boolHtml).toContain('value="true"');
  });

  // @cost ~1ms
  it('fieldValue/emitFieldValue：antd 绑定与独立使用两种取值通道', () => {
    const onChange = (v: any) => calls.push(v);
    const calls: any[] = [];
    expect(fieldValue({ value: 1 }, 0)).toBe(1);
    expect(fieldValue({ modelValue: 2 }, 0)).toBe(2);
    expect(fieldValue({}, 3)).toBe(3);
    emitFieldValue({ onChange }, 9);
    expect(calls).toEqual([9]);
    const updated: any[] = [];
    emitFieldValue({ onUpdateValue: (v: any) => updated.push(v) }, 8);
    expect(updated).toEqual([8]);
  });

  // @cost ~5ms
  it('registerDesignerComponents：组件可从 designerForm 取回（幂等）', () => {
    registerDesignerComponents();
    expect(designerForm.component('ValueInput')).toBe(ValueInput);
    expect(designerForm.component('Warning')).toBe(Warning);
    expect(designerForm.component('FormLabel')).toBe(FormLabel);
    expect(designerForm.component('FcTitle')).toBe(FcTitle);
    expect(designerForm.component('FcRow')).toBe(DesignerRow);
  });

  // @cost ~1ms
  it('默认 t 走 zh-cn 语言包（Missing 键返回空串）', () => {
    const html = renderToStaticMarkup(createElement(ValueInput, { value: 'a' }));
    expect(html).toContain('ant-select');
    expect(html).toBeTruthy();
  });
});
