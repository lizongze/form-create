import { afterEach, describe, expect, it, vi } from 'vitest';

import providers, { componentValidate } from './provider';

function makeFc(overrides: Record<string, any> = {}) {
  const fc: any = {
    $handle: {
      options: { globalData: {} },
      loadStrVar: vi.fn(() => 'v'),
      subRuleData: {},
      loadFetchVar: vi.fn((opt: any) => opt),
      beforeFetch: vi.fn(() => Promise.resolve()),
    },
    watchLoadData: vi.fn(() => vi.fn()),
    fetchCache: new Map(),
    targetRule: undefined,
    t: vi.fn((id: string) => 'T:' + id),
    create: { fetch: vi.fn() },
    ...overrides,
  };
  return fc;
}

function makeInject(value: any) {
  const prop: any = { props: {} };
  return {
    id: 'i1',
    value,
    getValue: vi.fn(() => value),
    getProp: vi.fn(() => prop),
    clearProp: vi.fn(),
  };
}

/** loaded 里第一件事是 nextTick，等一个微任务让它注册 */
const flushTick = () => Promise.resolve();

describe('core/frame/provider（属性副作用）', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // @cost ~30ms
  it('loadData：注册监听，回调经 debounce 后解析模板写入 prop 并 sync；deleted 解绑清属性', async () => {
    const fc = makeFc();
    const provider = (providers.loadData as any)(fc);
    const inject = makeInject({ attr: 'a' });
    const api = { sync: vi.fn() };
    provider.loaded(inject, {}, api);
    await flushTick();

    expect(fc.watchLoadData).toHaveBeenCalledTimes(1);
    expect(provider._fn.i1).toHaveLength(1);

    vi.useFakeTimers();
    const get = vi.fn(() => 'v');
    fc.watchLoadData.mock.calls[0][0](get);
    vi.advanceTimersByTime(300);
    expect(fc.$handle.loadStrVar).toHaveBeenCalled();
    expect(inject.getProp().options).toBe('v');
    expect(api.sync).toHaveBeenCalled();

    provider.deleted(inject);
    expect(inject.clearProp).toHaveBeenCalled();
  });

  // @cost ~30ms
  it('loadData：default 兜底，to=child 时写 children[0]', async () => {
    const fc = makeFc();
    fc.$handle.loadStrVar = vi.fn(() => '');
    const provider = (providers.loadData as any)(fc);
    const inject = makeInject({ attr: 'a', default: 'D', copy: false, to: 'child' });
    provider.loaded(inject, {}, { sync: vi.fn() });
    await flushTick();

    vi.useFakeTimers();
    fc.watchLoadData.mock.calls[0][0](vi.fn(() => ''));
    vi.advanceTimersByTime(300);
    expect(inject.getProp().children).toEqual(['D']);
  });

  // @cost ~30ms
  it('t：按 key 写入多语言文案，child 特判写 children[0]', async () => {
    const fc = makeFc();
    const provider = (providers.t as any)(fc);
    const inject = makeInject({ title: 'com.x', child: 'com.child' });
    const api = { sync: vi.fn() };
    provider.loaded(inject, {}, api);
    await flushTick();

    vi.useFakeTimers();
    fc.watchLoadData.mock.calls.forEach((call: any[]) => call[0](vi.fn()));
    vi.advanceTimersByTime(300);
    const prop = inject.getProp();
    expect(prop.title).toBe('T:com.x');
    expect(prop.children).toEqual(['T:com.child']);
    expect(api.sync).toHaveBeenCalled();
  });

  // @cost ~1ms
  it('componentValidate：method=false 清校验；否则生成 validator 并走 api.exec', () => {
    const inject = makeInject({ method: false });
    const api = { clearValidateState: vi.fn(), exec: vi.fn(() => 'ok') };
    componentValidate.load(inject, { field: 'a' }, api);
    expect(inject.clearProp).toHaveBeenCalled();
    expect(api.clearValidateState).toHaveBeenCalledWith(['a']);

    const rule: any = { field: 'a' };
    const inject2 = makeInject({ method: 'checkFn' });
    componentValidate.load(inject2, rule, api);
    const validate = inject2.getProp().validate[0];
    expect(typeof validate.validator).toBe('function');
    rule.__fc__ = { id: 'c1' };
    const res = validate.validator(1);
    expect(api.exec).toHaveBeenCalledWith('c1', 'checkFn', 1, {
      attr: inject2,
      rule,
      api,
    });
    expect(res).toBe('ok');
  });

  // @cost ~1ms
  it('fetch：无 action/key 时清空属性并 sync', () => {
    const fc = makeFc();
    const provider = (providers.fetch as any)(fc);
    const inject = makeInject({});
    const api = { sync: vi.fn() };
    provider.loaded(inject, {}, api);
    expect(inject.clearProp).toHaveBeenCalled();
    expect(api.sync).toHaveBeenCalled();
  });

  // @cost ~1ms
  it('fetch：字符串 action 会注册监听（debounce 600ms 后才真正跑）', () => {
    const fc = makeFc();
    const provider = (providers.fetch as any)(fc);
    const inject = makeInject('/api/list');
    provider.loaded(inject, {}, { sync: vi.fn() });
    expect(fc.watchLoadData).toHaveBeenCalledTimes(1);
    expect(typeof fc.watchLoadData.mock.calls[0][0]).toBe('function');
    provider.deleted(inject);
    expect(inject.clearProp).toHaveBeenCalled();
  });
});
