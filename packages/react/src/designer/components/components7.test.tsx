import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import EventConfig, { loadFnStr } from './EventConfig';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k, activeRule: { _hook: {}, title: '字段' } };
const wrap = (state: any, node: any) => createElement(DesignerProvider, { state }, node);

describe('designer/components（D3d-2b：EventConfig）', () => {
  // @cost ~1ms
  it('loadFnStr：$FNX 去前缀、函数的 __json、$GLOBAL 原样、无值返回 undefined', () => {
    expect(loadFnStr('$FNX:return 1')).toBe('return 1');
    const fn: any = function foo() {};
    fn.__json = '$FNX:return 2';
    expect(loadFnStr(fn)).toBe('return 2');
    expect(loadFnStr('$GLOBAL:myFn')).toBe('$GLOBAL:myFn');
    expect(loadFnStr('')).toBeUndefined();
    expect(loadFnStr(undefined)).toBeUndefined();
  });

  // @cost ~20ms
  it('EventConfig：渲染事件入口与 Badge', () => {
    const html = renderToStaticMarkup(
      wrap(
        baseState,
        createElement(EventConfig, {
          value: { click: '$FNX:return 1' },
          componentName: 'input',
          eventName: ['change', 'blur'],
        }),
      ),
    );
    expect(html).toContain('_fd-event');
    expect(html).toContain('event.title');
    expect(html).toContain('ant-badge');
  });

  // @cost ~5ms
  it('注册：EventConfig 可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('EventConfig')).toBe(EventConfig);
  });
});
