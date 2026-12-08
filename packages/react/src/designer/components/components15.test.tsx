import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import TableForm from './tableForm/TableForm';
import TableFormView from './tableForm/TableFormView';
import TableFormColumnView from './tableForm/TableFormColumnView';
import { DesignerProvider } from '../designerState';
import viewForm, { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k };
const wrap = (node: any) => createElement(DesignerProvider, { state: baseState }, node);

describe('designer/components（D4b-2：TableForm 系列）', () => {
  // @cost ~10ms
  it('TableFormView：有子节点渲染 wrap，无子节点渲染空占位', () => {
    const empty = renderToStaticMarkup(wrap(createElement(TableFormView, {})));
    expect(empty).toContain('_fc-child-empty');
    const filled = renderToStaticMarkup(
      wrap(createElement(TableFormView, {}, createElement('span', {}, 'x'))),
    );
    expect(filled).toContain('_fd-tf-wrap');
  });

  // @cost ~10ms
  it('TableFormColumnView：标题/必填星号/宽度与颜色', () => {
    const html = renderToStaticMarkup(
      wrap(
        createElement(TableFormColumnView, {
          label: '姓名',
          required: true,
          width: 200,
          color: '#f00',
          align: 'left',
        }),
      ),
    );
    expect(html).toContain('_fd-tf-col');
    expect(html).toContain('_fd-tf-required');
    expect(html).toContain('width:200px');
    expect(html).toContain('color:#f00');
    expect(html).toContain('text-align:left');
  });

  // @cost ~40ms
  it('TableFormColumnView：label 支持 {{$t.x}} 变量翻译', () => {
    const html = renderToStaticMarkup(
      wrap(
        createElement(TableFormColumnView, {
          label: '{{$t.com.input.name}}',
          formCreateInject: { api: { t: (k: string) => (k === 'com.input.name' ? '姓名' : k) } },
        }),
      ),
    );
    expect(html).toContain('姓名');
  });

  // @cost ~60ms
  it('TableForm：渲染表头/序号列/操作列与添加按钮（空数据占位）', () => {
    const html = renderToStaticMarkup(
      wrap(
        createElement(TableForm, {
          columns: [{ label: '姓名', rule: [{ type: 'input', field: 'name' }] }],
          value: [],
          formCreateInject: {
            form: designerForm,
            t: (k: string) => k,
            preview: false,
          },
        }),
      ),
    );
    expect(html).toContain('_fc-table-form');
    expect(html).toContain('_fc-tf-head-idx');
    expect(html).toContain('_fc-tf-edit');
    // 测试里的 t 是恒等函数，空数据文案即 key dataEmpty`n    expect(html).toContain('dataEmpty');
    expect(html).toContain('icon-add-circle');
  });

  // @cost ~40ms
  it('TableForm：showIndex=false 时不渲染序号列', () => {
    const html = renderToStaticMarkup(
      wrap(
        createElement(TableForm, {
          columns: [{ label: '姓名', rule: [{ type: 'input', field: 'name' }] }],
          value: [],
          showIndex: false,
          formCreateInject: { form: designerForm, t: (k: string) => k },
        }),
      ),
    );
    expect(html).not.toContain('_fc-tf-head-idx');
  });

  // @cost ~5ms
  it('注册：TableForm/TableFormColumn/TableFormView 可从 designerForm 取回', () => {
    registerDesignerComponents();
    // addComponent('TableForm', TableForm, TableFormView)：designerForm 拿到预览件，viewForm 拿到编辑件
    expect(designerForm.component('TableForm')).toBe(TableFormView);
    expect(viewForm.component('TableForm')).toBe(TableForm);
    expect(designerForm.component('TableFormColumn')).toBe(TableFormColumnView);
  });
});
