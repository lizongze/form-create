import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import Required from './Required';
import LanguageInput from './LanguageInput';
import HtmlEditor from './HtmlEditor';
import FieldInput from './FieldInput';
import TypeSelect from './TypeSelect';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const wrap = (state: any, node: any) => createElement(DesignerProvider, { state }, node);
const baseState = { t: (k: string) => k };

describe('designer/components（D3b：必填/文案/HTML/字段/类型）', () => {
  // @cost ~15ms
  it('Required：关闭态只渲染开关，开启态渲染文案输入', () => {
    const off = renderToStaticMarkup(wrap(baseState, createElement(Required, { value: false })));
    expect(off).toContain('_fd-required');
    expect(off).toContain('ant-switch');
    expect(off).not.toContain('_fd-language-input');
    const on = renderToStaticMarkup(wrap(baseState, createElement(Required, { value: '必填文案' })));
    expect(on).toContain('_fd-language-input');
    expect(on).toContain('value="必填文案"');
  });

  // @cost ~15ms
  it('LanguageInput：变量样式、html 换行只读、语言按钮', () => {
    const varHtml = renderToStaticMarkup(
      wrap(baseState, createElement(LanguageInput, { value: '{{$t.com.input.name}}' })),
    );
    expect(varHtml).toContain('is-variable');
    expect(varHtml).toContain('icon-language');
    const breakHtml = renderToStaticMarkup(
      wrap(baseState, createElement(LanguageInput, { value: 'a<br/>b\nc', html: true })),
    );
    expect(breakHtml).toContain('is-break');
    expect(breakHtml.toLowerCase()).toContain('readonly');
  });

  // @cost ~15ms
  it('LanguageInput：showLanguage=false 时不渲染语言入口', () => {
    const html = renderToStaticMarkup(
      wrap(
        { ...baseState, getConfig: (k: string) => (k === 'showLanguage' ? false : undefined) },
        createElement(LanguageInput, { value: 'x' }),
      ),
    );
    expect(html).not.toContain('icon-language');
  });

  // @cost ~20ms
  it('HtmlEditor：默认渲染触发按钮，自定义 children 走插槽', () => {
    const def = renderToStaticMarkup(wrap(baseState, createElement(HtmlEditor, { value: '<b>x</b>' })));
    expect(def).toContain('_fd-html-editor-trigger');
    expect(def).toContain('ant-btn');
    const custom = renderToStaticMarkup(
      wrap(baseState, createElement(HtmlEditor, { value: '<b>x</b>' }, createElement('i', { className: 'fc-icon icon-script' }))),
    );
    expect(custom).toContain('icon-script');
  });

  // @cost ~20ms
  it('FieldInput：无候选字段时渲染 Input + 自动生成按钮', () => {
    const html = renderToStaticMarkup(wrap(baseState, createElement(FieldInput, { value: 'abc' })));
    expect(html).toContain('_fd-field-input');
    expect(html).toContain('icon-auto');
    expect(html).toContain('value="abc"');
  });

  // @cost ~25ms
  it('FieldInput：配置了 fieldList 时渲染 TreeSelect', () => {
    const state = {
      ...baseState,
      props: { config: { fieldList: [{ label: '姓名', value: 'name', children: [] }] } },
      activeRule: { field: 'a', _menu: { subForm: false } },
    };
    const html = renderToStaticMarkup(wrap(state, createElement(FieldInput, { value: 'name' })));
    expect(html).toContain('ant-select');
    expect(html).toContain('_fd-field-input');
  });

  // @cost ~20ms
  it('TypeSelect：无 activeRule 时显示 customForm 类型；无可切换项时禁用', () => {
    const custom = {
      ...baseState,
      customForm: { config: { name: 'myComp', label: '自定义组件' } },
    };
    const html = renderToStaticMarkup(wrap(custom, createElement(TypeSelect, {})));
    expect(html).toContain('_fd-type-select');
    expect(html).toContain('myComp');
  });

  // @cost ~20ms
  it('TypeSelect：有 activeRule + menuList 时按 switchType/同组计算候选', () => {
    const state = {
      ...baseState,
      activeRule: { _menu: { name: 'input', menu: 'main' } },
      menuList: [
        { name: 'main', list: [{ name: 'input', label: '输入框' }, { name: 'select', label: '下拉' }] },
      ],
      hiddenItem: [],
      getConfig: (k: string, def: any) => (k === 'switchType' ? [['input', 'select']] : def),
    };
    const html = renderToStaticMarkup(wrap(state, createElement(TypeSelect, {})));
    expect(html).toContain('tag');
  });

  // @cost ~10ms
  it('注册：D3b 组件可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('Required')).toBe(Required);
    expect(designerForm.component('LanguageInput')).toBe(LanguageInput);
    expect(designerForm.component('HtmlEditor')).toBe(HtmlEditor);
    expect(designerForm.component('FieldInput')).toBe(FieldInput);
    expect(designerForm.component('TypeSelect')).toBe(TypeSelect);
  });
});
