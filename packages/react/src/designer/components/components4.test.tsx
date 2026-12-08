import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import FnEditor, { FN_PREFIX, FN_SUFFIX, fnArgList, fnTidyValue } from './FnEditor';
import FnInput from './FnInput';
import FnConfig from './FnConfig';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k };
const wrap = (state: any, node: any) => createElement(DesignerProvider, { state }, node);

describe('designer/components（D3d-1：FnEditor / FnInput / FnConfig）', () => {
  // @cost ~1ms
  it('fnTidyValue：前缀函数反解、$FNX 去前缀、body 原样、函数值取函数体', () => {
    const idx = fnTidyValue({ value: FN_PREFIX + 'function foo(a){return a}' + FN_SUFFIX });
    expect(idx).toBe('return a');
    expect(fnTidyValue({ value: '$FNX:return 1', fnx: true, body: true })).toBe('return 1');
    expect(fnTidyValue({ value: 'return 2', body: true })).toBe('return 2');
    const fn = function foo(a: any) {
      return a;
    };
    expect(fnTidyValue({ value: fn })).toContain('return a');
    expect(fnTidyValue({ value: { __json: '$FNX:return 3' }, fnx: true, body: true })).toBe('return 3');
  });

  // @cost ~1ms
  it('fnArgList：字符串参数补 type=string，对象参数原样', () => {
    expect(fnArgList(['a', { name: 'b', info: 'x' }])).toEqual([
      { name: 'a', type: 'string' },
      { name: 'b', info: 'x' },
    ]);
    expect(fnArgList()).toEqual([]);
  });

  // @cost ~15ms
  it('FnEditor：头部打印 function 签名与参数，编辑区展示函数体', () => {
    const html = renderToStaticMarkup(
      wrap(
        baseState,
        createElement(FnEditor, {
          name: 'onChange',
          args: ['value', { name: 'api', info: '接口' }],
          value: FN_PREFIX + 'function onChange(value, api){return value}' + FN_SUFFIX,
        }),
      ),
    );
    expect(html).toContain('_fd-fn');
    expect(html).toContain('function onChange(');
    expect(html).toContain('value');
    expect(html).toContain('api');
    expect(html).toContain('textarea');
    expect(html).toContain('return value');
  });

  // @cost ~15ms
  it('FnInput：有值时显示配置点，按钮文案走 event.title', () => {
    const empty = renderToStaticMarkup(wrap(baseState, createElement(FnInput, { value: '' })));
    expect(empty).toContain('_fd-fn-input');
    expect(empty).toContain('event.title');
    const configured = renderToStaticMarkup(
      wrap(baseState, createElement(FnInput, { value: FN_PREFIX + 'function(){}' + FN_SUFFIX })),
    );
    expect(configured).toContain('ant-badge-dot');
  });

  // @cost ~15ms
  it('FnConfig：按已配置事件数显示 Badge count，按钮文案 event.title', () => {
    const html = renderToStaticMarkup(
      wrap(
        baseState,
        createElement(FnConfig, {
          value: { change: 'fn', blur: 'fn2' },
          eventConfig: [
            { name: 'change', info: '值改变' },
            { name: 'blur', info: '失焦' },
          ],
        }),
      ),
    );
    expect(html).toContain('_fd-fn-list');
    expect(html).toContain('event.title');
    expect(html).toContain('ant-badge-count');
  });

  // @cost ~5ms
  it('注册：Fn 系列可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('FnEditor')).toBe(FnEditor);
    expect(designerForm.component('FnInput')).toBe(FnInput);
    expect(designerForm.component('FnConfig')).toBe(FnConfig);
  });
});
