/**
 * handler 层测试（R4a：page / lifecycle / effect / inject / handler-render）。
 *
 * 用"把 useXxx(Handler) 挂到空构造函数上"的方式测试，不需要真实 FormCreate 实例；
 * 这样每个行为都能单独断言，避免等到 R5 集成才发现语义偏差。
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Mitt } from '../../utils';
import { deepGet } from '../frame/util';
import useEffect from './effect';
import useInject from './inject';
import useLifecycle from './lifecycle';
import usePage from './page';
import useRender from './render';

function makeHandlerClass(...users: Array<(H: any) => void>) {
  class H {}
  users.forEach((u) => u(H));
  return H;
}

function makeBus() {
  return Mitt();
}

describe('core/handler（page / lifecycle / effect / inject / render）', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // @cost ~1ms
  it('page：初始化 first/limit/pageEnd；hook:updated 自动翻页在 v3.3.6 是死路径（保留上游行为）', () => {
    const H = makeHandlerClass(usePage);
    const rules = new Array(30).fill(0).map((_, i) => ({ field: 'f' + i }));
    const h: any = new H();
    h.rules = rules;
    h.options = { page: true };
    h.bus = makeBus();
    h.api = {};
    h.vm = { emit: vi.fn() };
    h.loadRule = vi.fn();
    h.refresh = vi.fn();

    h.usePage();
    expect(h.first).toBe(25);
    expect(h.limit).toBe(31);
    expect(h.pageEnd).toBe(false);

    // 上游用数组当 bus 的事件键（`bus.$on(EVENT, pageFn)`），且全仓没有任何地方 emit
    // 'hook:updated' / 'hook:mounted'（已 grep 确认），所以自动翻页实际不会发生。
    h.bus.$emit('hook:updated');
    expect(h.first).toBe(25);
    expect(h.loadRule).not.toHaveBeenCalled();
    expect(h.vm.emit).not.toHaveBeenCalled();
  });

  // @cost ~1ms
  it('page：options.page 为对象时支持 first/limit 覆盖', () => {
    const H = makeHandlerClass(usePage);
    const h: any = new H();
    h.rules = new Array(10).fill(0);
    h.options = { page: { first: '3', limit: '2' } };
    h.bus = makeBus();
    h.api = {};
    h.vm = { emit: vi.fn() };
    h.loadRule = vi.fn();
    h.refresh = vi.fn();
    h.usePage();
    expect(h.first).toBe(3);
    expect(h.limit).toBe(2);
    expect(h.pageEnd).toBe(false);
  });

  // @cost ~1ms
  it('lifecycle：分页未完时挂起 mounted，page-end 后再触发', () => {
    const H = makeHandlerClass(useLifecycle);
    const h: any = new H();
    h.bus = makeBus();
    h.lifecycle = vi.fn();
    h.pageEnd = false;
    h.mounted();
    expect(h.lifecycle).not.toHaveBeenCalled();
    h.bus.$emit('page-end');
    expect(h.isMounted).toBe(true);
    expect(h.lifecycle).toHaveBeenCalledWith('mounted');
  });

  // @cost ~1ms
  it('lifecycle 依次调 targetFormDriver / vm.emit / emitEvent', () => {
    const H = makeHandlerClass(useLifecycle);
    const h: any = new H();
    h.api = { a: 1 };
    h.fc = { targetFormDriver: vi.fn() };
    h.vm = { emit: vi.fn() };
    h.emitEvent = vi.fn();
    h.lifecycle('created');
    expect(h.fc.targetFormDriver).toHaveBeenCalledWith('created', h.api, h.fc);
    expect(h.vm.emit).toHaveBeenCalledWith('created', h.api);
    expect(h.emitEvent).toHaveBeenCalledWith('created', h.api);
  });

  // @cost ~1ms
  it('emitEvent：options.onXxx 与 onXxx 两种键名都支持，并转发到 bus', () => {
    const H = makeHandlerClass(useLifecycle);
    const h: any = new H();
    h.bus = makeBus();
    h.options = { onCreated: 'function(){ return }' };
    const busFn = vi.fn();
    h.bus.$on('created', busFn);
    h.emitEvent('created', 1);
    expect(busFn).toHaveBeenCalledWith(1);
    // toCase('on-created') === 'onCreated'
    h.options = { 'on-created': 'function(){ return }' };
    h.emitEvent('created', 2);
    expect(busFn).toHaveBeenCalledTimes(2);
  });

  // @cost ~1ms
  it('targetHook：调用自身 hook 与父级 deepXxx 钩子，入参键名保持上游契约', () => {
    const H = makeHandlerClass(useLifecycle);
    const h: any = new H();
    h.api = { api: true };
    h.vm = { props: { option: { o: 1 } } };
    const childHook = vi.fn();
    const deepHook = vi.fn();
    const parent: any = { rule: { field: 'p' }, prop: { hook: { deepUpdated: deepHook } }, parent: null };
    const ctx: any = { rule: { field: 'c' }, prop: { hook: { updated: childHook } }, parent };
    h.targetHook(ctx, 'updated', { x: 1 });
    expect(childHook).toHaveBeenCalledTimes(1);
    const arg = childHook.mock.calls[0][0];
    expect(arg.x).toBe(1);
    expect(arg.self).toBe(ctx.rule);
    expect(arg.rule).toBe(ctx.rule);
    // 自身 hook 没有父级参数（上游 run(hook) 不传 p）
    expect(arg.parent).toBeUndefined();
    expect(arg.$f).toBe(h.api);
    expect(arg.api).toBe(h.api);
    expect(arg.option).toEqual({ o: 1 });
    expect(arg.args).toEqual([1]);
    expect(deepHook).toHaveBeenCalledTimes(1);
    // 父级 deepXxx 钩子拿到的 parent 是父规则
    expect(deepHook.mock.calls[0][0].parent).toBe(parent.rule);
  });

  // @cost ~1ms
  it('effect.useProvider：注册 provider 并按类型订阅 bus 频道', () => {
    const H = makeHandlerClass(useEffect);
    const h: any = new H();
    h.bus = makeBus();
    h.getType = (t: string) => t;
    const provider: any = { name: 'fetch', components: ['input'], fetch: vi.fn(), input: true };
    h.fc = { providers: { fetch: provider } };
    h.providers = {};
    h.useProvider();
    expect(provider._c).toEqual(['input']);
    expect(provider._used).toEqual(['input']);
    h.bus.$emit('p:fetch:input:1', 'fetch', [{ value: 1 }, { field: 'a' }, {}]);
    expect(provider.fetch).toHaveBeenCalledWith({ value: 1 }, { field: 'a' }, {});
  });

  // @cost ~1ms
  it('effect.emitEffect：按 $xxx / effect.xxx 展开并派发，带 ctx 时注入 getProp/clearProp/mergeProp', () => {
    const H = makeHandlerClass(useEffect);
    const h: any = new H();
    h.bus = makeBus();
    h.getType = (t: string) => t;
    h.providers = {
      required: { input: false, _used: ['input'] },
      disabled: { input: false, _used: ['input'] },
    };
    const received: any[] = [];
    h.bus.$on('p:required:*:0', (event: string, args: any[]) => received.push([event, args]));
    h.bus.$on('p:disabled:*:0', (event: string, args: any[]) => received.push([event, args]));
    const ctx: any = {
      id: 'c1',
      rule: { type: 'input', field: 'a', $required: true, effect: { disabled: true } },
      effectData: () => ({}),
      clearEffectData: () => undefined,
    };
    h.emitEffect({ ctx, rule: ctx.rule, input: true, type: 'input' }, 'watch');
    expect(received).toHaveLength(2);
    expect(received[0][1][0].value).toBe(true);
    expect(received[1][1][0].value).toBe(true);
    expect(typeof received[0][1][0].getProp).toBe('function');
  });

  // @cost ~1ms
  it('effect.getEffect 优先 $name，其次 effect.name', () => {
    const H = makeHandlerClass(useEffect);
    const h: any = new H();
    expect(h.getEffect({ $required: true, effect: { required: false } }, 'required')).toBe(true);
    expect(h.getEffect({ effect: { required: false } }, 'required')).toBe(false);
    expect(h.getEffect({}, 'required')).toBeUndefined();
  });

  // @cost ~1ms
  it('inject：parseEvent 把函数包成注入式（首参为上下文），字符串事件解析为函数', () => {
    const H = makeHandlerClass(useInject);
    const h: any = new H();
    h.bus = makeBus();
    h.vm = { props: { rule: [], option: {} }, emit: vi.fn(), emitsOptions: {} };
    h.api = { api: true };
    h.options = {};
    const raw = vi.fn(function (this: any, inject: any, a: number) {
      return [inject, a];
    });
    const rule: any = {};
    const wrapped = h.parseEvent(rule, raw, true);
    expect(wrapped).not.toBe(raw);
    const result = wrapped(5);
    expect(result[1]).toBe(5);
    expect(result[0].api).toBe(h.api);
    expect(result[0].args).toEqual([5]);

    const fromString = h.parseEvent(rule, 'function(a){return a*2}', false);
    expect(fromString(3)).toBe(6);
  });

  // @cost ~1ms
  it('inject：parseEmit 生成 emit 事件，带前缀时用 toLine 拼事件名', () => {
    const H = makeHandlerClass(useInject);
    const h: any = new H();
    h.bus = makeBus();
    h.api = {};
    h.options = {};
    h.vm = { props: { rule: [], option: {} }, emit: vi.fn(), emitsOptions: {} };
    const ctx: any = {
      rule: { field: 'user', emit: ['change', { name: 'focus', prefix: 'my' }], inject: false },
      computed: {},
    };
    const event = h.parseEmit(ctx);
    expect(Object.keys(event)).toEqual(['change', 'focus']);
    event.change(1);
    expect(h.vm.emit).toHaveBeenCalledWith('user-change', 1);
    expect(h.vm.emit).toHaveBeenCalledWith('emit-event', 'user-change', 1);
    expect(ctx.computed.on).toBe(event);
    expect(h.vm.emitsOptions['user-change']).toBeNull();

    // 上游 parseEmit 不支持 `emit: [['change']]` 这种嵌套数组（会走到 toCase 报错），
    // 这里把这个行为固定下来，避免以后"顺手修"改变契约。
    const ctx2: any = { rule: { field: 'u', emit: [['change']] }, computed: {} };
    expect(() => h.parseEmit(ctx2)).toThrow();
  });

  // @cost ~1ms
  it('inject：loadStrVar 支持单变量返回原值、默认值、多变量拼接与路径取值', () => {
    const H = makeHandlerClass(useInject);
    const h: any = new H();
    const store: any = { a: 1, nested: { b: 2 }, nul: null };
    h.fc = { getLoadData: (k: string) => deepGet(store, k) };
    expect(h.loadStrVar('{{a}}')).toBe(1);
    expect(h.loadStrVar('x-{{a}}')).toBe('x-1');
    expect(h.loadStrVar('{{nul || fallback}}')).toBe('fallback');
    expect(h.loadStrVar('{{nested.b}}')).toBe(2);
    expect(h.loadStrVar('无变量')).toBe('无变量');
    // 带引号的单变量按字面量返回
    expect(h.loadStrVar("{{'abc'}}")).toBe('abc');
  });

  // @cost ~1ms
  it('inject：loadFetchVar 解析 action/headers/data/query 里的模板变量', () => {
    const H = makeHandlerClass(useInject);
    const h: any = new H();
    h.fc = { getLoadData: (k: string) => ({ token: 'tk', id: 7 } as any)[k] };
    const opt = h.loadFetchVar({
      action: '/api/{{token}}',
      headers: { auth: '{{token}}' },
      data: { id: '{{id}}' },
      query: { q: '{{token}}' },
    });
    expect(opt.action).toBe('/api/tk');
    expect(opt.headers).toEqual({ auth: 'tk' });
    expect(opt.data).toEqual({ id: 7 });
    expect(opt.query).toEqual({ q: 'tk' });
  });

  // @cost ~1ms
  it('handler/render：bindNextTick 合并为一次调用，render 在 unique>0 时走 $render', () => {
    vi.useFakeTimers();
    const H = makeHandlerClass(useRender);
    const h: any = new H();
    h.loadedId = 0;
    h.$render = { render: vi.fn(() => 'vn') };
    h.vm = { setupState: { unique: 2 } };
    const fn = vi.fn();
    h.bindNextTick(fn);
    h.bindNextTick(fn);
    vi.advanceTimersByTime(10);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(h.render()).toBe('vn');

    h.vm.setupState.unique = 0;
    expect(h.render()).toEqual([]);
    expect(h.vm.setupState.unique).toBe(1);
  });
});
