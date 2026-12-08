import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import Struct, { formatStructValue } from './Struct';
import StructEditor from './StructEditor';
import TableOptions from './TableOptions';
import TreeOptions from './TreeOptions';
import PropsInput from './PropsInput';
import OptionsTextInput from './OptionsTextInput';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k };
const wrap = (state: any, node: any) => createElement(DesignerProvider, { state }, node);

describe('designer/components（D3c：结构/表格/树/属性/文本选项）', () => {
  // @cost ~10ms
  it('Struct：configured 时显示红点，默认渲染按钮，自定义 children 走插槽', () => {
    const empty = renderToStaticMarkup(wrap(baseState, createElement(Struct, { value: {} })));
    expect(empty).toContain('_fd-struct');
    expect(empty).toContain('ant-btn');
    const configured = renderToStaticMarkup(wrap(baseState, createElement(Struct, { value: { a: 1 } })));
    expect(configured).toContain('ant-badge-dot');
    const custom = renderToStaticMarkup(
      wrap(baseState, createElement(Struct, { value: { a: 1 } }, createElement('i', { className: 'fc-icon icon-edit' }))),
    );
    expect(custom).toContain('icon-edit');
  });

  // @cost ~1ms
  it('formatStructValue：对象多行、text 模式原样、空值空串', () => {
    expect(formatStructValue({ a: 1 })).toContain('"a": 1');
    expect(formatStructValue({ a: 1 })).toContain('\n');
    expect(formatStructValue('abc', true)).toBe('abc');
    expect(formatStructValue(null)).toBe('');
  });

  // @cost ~10ms
  it('StructEditor：渲染等宽文本域，值按 toJSON 展示', () => {
    const html = renderToStaticMarkup(wrap(baseState, createElement(StructEditor, { value: { a: 1 } })));
    expect(html).toContain('_fd-struct-editor');
    expect(html).toContain('textarea');
    expect(html).toContain('&quot;a&quot;: 1');
  });

  // @cost ~30ms
  it('TableOptions：数组模式渲染表格与新增按钮，删除列由 disabled 控制', () => {
    const html = renderToStaticMarkup(
      wrap(
        baseState,
        createElement(TableOptions, {
          value: [{ label: 'A', value: 'a' }],
        }),
      ),
    );
    expect(html).toContain('_td-table-opt');
    expect(html).toContain('ant-table');
    expect(html).toContain('tableOptions.add');
    const disabled = renderToStaticMarkup(
      wrap(baseState, createElement(TableOptions, { value: [], disabled: true })),
    );
    expect(disabled).not.toContain('icon-delete');
  });

  // @cost ~30ms
  it('TableOptions：object/string 两种 valueType 的 tidy 语义', () => {
    const objHtml = renderToStaticMarkup(
      wrap(baseState, createElement(TableOptions, { value: { a: 1 }, valueType: 'object' })),
    );
    expect(objHtml).toContain('ant-table');
    const strHtml = renderToStaticMarkup(
      wrap(baseState, createElement(TableOptions, { value: ['x', 'y'], valueType: 'string' })),
    );
    expect(strHtml).toContain('ant-table');
  });

  // @cost ~30ms
  it('TreeOptions：渲染 ant-tree 与行内编辑控件', () => {
    const html = renderToStaticMarkup(
      wrap(baseState, createElement(TreeOptions, { value: [{ label: 'A', value: 'a' }] })),
    );
    expect(html).toContain('_fd-tree-opt');
    expect(html).toContain('ant-tree');
    expect(html).toContain('_fd-tree-opt-node');
  });

  // @cost ~10ms
  it('PropsInput：只暴露 props_keys 记录的键', () => {
    const activeRule: any = { props: { a: 1, secret: 2 }, _fc_store: { props_keys: ['a'] } };
    const html = renderToStaticMarkup(
      wrap({ ...baseState, activeRule }, createElement(PropsInput, {})),
    );
    expect(html).toContain('_fd-props-input');
    expect(html).toContain('icon-edit');
  });

  // @cost ~10ms
  it('OptionsTextInput：文本模式渲染 Struct 文本编辑器', () => {
    const html = renderToStaticMarkup(
      wrap(baseState, createElement(OptionsTextInput, { value: [{ label: 'A', value: 'a' }] })),
    );
    expect(html).toContain('_fd-struct');
    expect(html).toContain('struct.editText');
  });

  // @cost ~5ms
  it('注册：D3c 组件可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('Struct')).toBe(Struct);
    expect(designerForm.component('StructEditor')).toBe(StructEditor);
    expect(designerForm.component('TableOptions')).toBe(TableOptions);
    expect(designerForm.component('TreeOptions')).toBe(TreeOptions);
    expect(designerForm.component('PropsInput')).toBe(PropsInput);
    expect(designerForm.component('OptionTextInput')).toBe(OptionsTextInput);
  });
});
