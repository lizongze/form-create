import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import FormCreateFactory from './index';
import Manager, { createManager } from '../factory/manager';

/**
 * 用「最小 manager + input 解析器」跑通整条链路：
 * FormCreateFactory → FormCreate 实例 → Handler（装载/渲染）→ Render → React 元素 → SSR 字符串。
 * 这是 R5b 的集成冒烟：不需要 DOM，也不依赖 antd 适配层（R6 才接入）。
 */
function createTestFormCreate() {
  const Fc: any = FormCreateFactory({
    manager: {
      render(slotBag: any) {
        const children = slotBag.getSlot('default');
        return createElement('form', { className: 'fc-form' }, ...children);
      },
      makeWrap(_ctx: any, vn: any) {
        return createElement('div', { className: 'fc-field' }, vn);
      },
      getDefaultOptions() {
        return { form: {} };
      },
    },
    version: 'test',
    ui: 'test',
    attrs: {
      normal: ['col', 'wrap'],
      array: ['className'],
      key: ['title', 'info'],
    },
  });

  Fc.parser('input', {
    render(_children: any, ctx: any) {
      return ctx.vNode.make('input', ctx.prop);
    },
  });

  return Fc;
}

describe('core/frame（factory + FormCreate + Handler 组装冒烟）', () => {
  // @cost ~40ms
  it('SSR 渲染一条 input 规则：工厂 → 实例 → 装载 → 渲染 → 元素', () => {
    const Fc = createTestFormCreate();
    const html = renderToStaticMarkup(
      createElement(Fc, {
        rule: [{ type: 'input', field: 'a', title: '姓名', value: '张三' }],
        option: {},
      }),
    );
    expect(html).toContain('class="fc-form"');
    expect(html).toContain('class="fc-field"');
    expect(html).toContain('<input');
    expect(html).toContain('value="张三"');
  });

  // @cost ~40ms
  it('fapi 通过 onReady 暴露，可取值/改值/取规则', () => {
    const Fc = createTestFormCreate();
    let fapi: any;
    renderToStaticMarkup(
      createElement(Fc, {
        rule: [{ type: 'input', field: 'a', value: '1' }],
        option: {},
        onReady: (api: any) => {
          fapi = api;
        },
      }),
    );
    expect(fapi).toBeTruthy();
    expect(fapi.fields()).toEqual(['a']);
    expect(fapi.getValue('a')).toBe('1');
    fapi.setValue('a', '2');
    expect(fapi.getValue('a')).toBe('2');
    expect(fapi.getRule('a').type).toBe('input');
    expect(fapi.toJson()).toContain('"field":"a"');
  });

  // @cost ~30ms
  it('option 通过 manager 合并后进入 fapi.config', () => {
    const Fc = createTestFormCreate();
    let fapi: any;
    renderToStaticMarkup(
      createElement(Fc, {
        rule: [{ type: 'input', field: 'a' }],
        option: { form: { labelWidth: '120px' }, submitBtn: { show: false } },
        onReady: (api: any) => {
          fapi = api;
        },
      }),
    );
    expect(fapi.config.form.labelWidth).toBe('120px');
    expect(fapi.config.submitBtn.show).toBe(false);
    expect(fapi.config.submitBtn).toBeDefined();
  });

  // @cost ~30ms
  it('管理器工厂 createManager 与 Fc.parser/component/use 扩展点可用', () => {
    const Fc = createTestFormCreate();
    expect(typeof Fc.create).toBe('function');
    expect(typeof Fc.parser).toBe('function');
    expect(typeof Fc.component).toBe('function');
    expect(typeof Fc.maker.input).toBe('function');
    expect(typeof Fc.version).toBe('string');
    const Custom = createManager({ marker: 1 });
    expect(new Custom({ vm: { refs: {} } } as any).marker).toBe(1);
  });

  // @cost ~30ms
  it('重复字段会触发 repeat-field 事件回调（onRepeatField）', () => {
    const Fc = createTestFormCreate();
    const onRepeat = vi.fn();
    renderToStaticMarkup(
      createElement(Fc, {
        rule: [
          { type: 'input', field: 'dup' },
          { type: 'input', field: 'dup' },
        ],
        option: {},
        onRepeatField: onRepeat,
      }),
    );
    expect(onRepeat).toHaveBeenCalled();
  });
});
