import { afterEach, describe, expect, it, vi } from 'vitest';

import { is, reactive } from '../../index';
import useContext, { oldValueTag } from './context';

function makeHandle(overrides: Record<string, any> = {}) {
  const h: any = {
    ctxs: {},
    fieldCtx: {},
    nameCtx: {},
    formData: {},
    form: { a: 1, b: 2 },
    subForm: {},
    rules: [],
    sort: [],
    ignoreFields: [],
    options: {},
    reloading: false,
    isMounted: false,
    watching: false,
    loading: false,
    fc: {
      parsers: {},
      CreateNode: { aliasMap: { input: 'aInput', 'a-input': 'aInput' } },
      formulas: {},
      getLoadData: vi.fn(),
      renderDriver: null,
    },
    vm: { setupState: { ctxInject: {}, renderRule: vi.fn() }, emit: vi.fn() },
    api: {
      form: { a: 1, b: 2 },
      top: null as any,
      scope: null as any,
      t: vi.fn((id: string) => 'T:' + id),
      setEffect: vi.fn(),
      clearValidateState: vi.fn(),
    },
    bus: { $once: vi.fn(), $emit: vi.fn() },
    $render: { clearCache: vi.fn(), clearCacheAll: vi.fn() },
    $manager: { adapterValidate: vi.fn((v: any, validator: any) => ({ ...v, validator, isAdapter: true })) },
    refresh: vi.fn(),
    syncForm: vi.fn(),
    setFormData: vi.fn(),
    setValue: vi.fn(),
    isChange: vi.fn(() => true),
    isBreakWatch: vi.fn(() => false),
    nextRefresh: vi.fn(),
    bindParser: vi.fn(),
    parseEmit: vi.fn(),
    parseInjectEvent: vi.fn(),
    loadFn: vi.fn(),
    targetHook: vi.fn(),
    effect: vi.fn(),
    watchEffect: vi.fn(),
    onInput: vi.fn(),
    scheduleComputedUpdate: vi.fn((fn: () => void) => fn()),
    loadChildren: vi.fn(),
    ...overrides,
  };
  h.api.top = h.api;
  h.api.scope = h.api;
  return h;
}

describe('core/handler/context（ctx 注册 / watchCtx / 校验 / 条件公式 / 销毁）', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // @cost ~1ms
  it('ctx 注册与查找：fieldCtx 优先，其次 nameCtx，最后 ctxs；getCtxs 同理', () => {
    const h = makeHandle();
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    Object.assign(inst, h);
    const fieldCtx = { a: [{ id: 'id-a' }] };
    const nameCtx = { n: [{ id: 'id-n' }] };
    const ctxs = { x: { id: 'x' }, 'id-a': fieldCtx.a[0] };
    inst.fieldCtx = fieldCtx;
    inst.nameCtx = nameCtx;
    inst.ctxs = ctxs;
    expect(inst.getCtx('a')).toBe(fieldCtx.a[0]);
    expect(inst.getCtx('n')).toBe(nameCtx.n[0]);
    expect(inst.getCtx('x')).toBe(ctxs.x);
    expect(inst.getCtxs('a')).toEqual(fieldCtx.a);
    expect(inst.getCtxs('x')).toEqual([ctxs.x]);
    expect(inst.getCtxs('none')).toEqual([]);
    expect(inst.getFieldCtx('a')).toBe(fieldCtx.a[0]);
    expect(inst.getNameCtx('n')).toEqual(nameCtx.n);
  });

  // @cost ~1ms
  it('setIdCtx/rmIdCtx：追加、删除空列表并返回删除标记', () => {
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    inst.fieldCtx = {};
    const ctx = { id: 'c1' };
    inst.setIdCtx(ctx, 'a', 'field');
    inst.setIdCtx({ id: 'c2' }, 'a', 'field');
    expect(inst.fieldCtx.a).toHaveLength(2);
    expect(inst.rmIdCtx(ctx, 'a', 'field')).toBe(true);
    expect(inst.rmIdCtx(inst.fieldCtx.a[0], 'a', 'field')).toBe(true);
    expect(inst.fieldCtx.a).toBeUndefined();
    expect(inst.rmIdCtx(ctx, 'none', 'field')).toBe(false);
  });

  // @cost ~1ms
  it('getParser 按 originType/type/trueType 依次回落，最后 BaseParser', () => {
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    inst.fc = { parsers: { aInput: { name: 'p1' } }, CreateNode: { aliasMap: {} }, renderDriver: null };
    expect(inst.getParser({ originType: 'input', type: 'aInput', trueType: 'input' })).toEqual({ name: 'p1' });
    const fallback = inst.getParser({ originType: 'x', type: 'y', trueType: 'z' });
    expect(fallback).toBeTruthy();
    expect(typeof fallback.render).toBe('function');
  });

  // @cost ~1ms
  it('getType 用 aliasMap（原样/驼峰）解析并统一成驼峰', () => {
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    inst.fc = { CreateNode: { aliasMap: { input: 'aInput' } } };
    expect(inst.getType('input')).toBe('aInput');
    expect(inst.getType('a-input')).toBe('aInput');
    expect(inst.getType('unknown')).toBe('unknown');
  });

  // @cost ~1ms
  it('setCtx 注册并写 formData；isMounted 时发 change 事件', () => {
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    inst.ctxs = {};
    inst.nameCtx = {};
    inst.fieldCtx = {};
    inst.vm = { emit: vi.fn() };
    inst.setFormData = vi.fn();
    const ctx: any = {
      id: 'c1',
      field: 'a',
      name: 'n1',
      input: true,
      rule: { value: 5 },
      parser: { toFormValue: (v: any) => v * 10 },
    };
    inst.isMounted = false;
    inst.setCtx(ctx);
    expect(inst.ctxs.c1).toBe(ctx);
    expect(inst.nameCtx.n1).toEqual([ctx]);
    expect(inst.fieldCtx.a).toEqual([ctx]);
    expect(inst.setFormData).toHaveBeenCalledWith(ctx, 50);
    expect(inst.vm.emit).not.toHaveBeenCalled();
    inst.isMounted = true;
    inst.setCtx(ctx);
    expect(inst.vm.emit).toHaveBeenCalledWith('change', 'a', 5, ctx.origin, inst.api, false, true);
  });

  // @cost ~1ms
  it('validator：必填/长度/数值/格式/枚举/对象键等规则逐个命中', () => {
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    const ctx: any = { rule: {} };
    expect(inst.validator(ctx, '', { required: true })).toBe('required');
    expect(inst.validator(ctx, '', {})).toBeUndefined();
    expect(inst.validator(ctx, 'abc', { minLen: 4 })).toBe('minLen');
    expect(inst.validator(ctx, 'abc', { maxLen: 2 })).toBe('maxLen');
    expect(inst.validator(ctx, 'abc', { len: 3 })).toBeUndefined();
    expect(inst.validator(ctx, 'abc', { pattern: '^\\d+$' })).toBe('pattern');
    expect(inst.validator(ctx, 'ABC', { uppercase: true })).toBeUndefined();
    expect(inst.validator(ctx, 'abc', { uppercase: true })).toBe('uppercase');
    expect(inst.validator(ctx, 'ABC', { lowercase: true })).toBe('lowercase');
    expect(inst.validator(ctx, 1, { min: 2 })).toBe('min');
    expect(inst.validator(ctx, 3, { max: 2 })).toBe('max');
    expect(inst.validator(ctx, 0, { positive: true })).toBe('positive');
    expect(inst.validator(ctx, 0, { negative: true })).toBe('negative');
    expect(inst.validator(ctx, 1.5, { integer: true })).toBe('integer');
    expect(inst.validator(ctx, 'x', { number: true })).toBe('number');
    expect(inst.validator(ctx, 'a', { equal: 'b' })).toBe('equal');
    expect(inst.validator(ctx, 'c', { enum: ['a', 'b'] })).toBe('enum');
    expect(inst.validator(ctx, { a: 1 }, { hasKeys: ['b'] })).toBe('hasKeys');
    expect(inst.validator(ctx, 'a@b.com', { email: true })).toBeUndefined();
    expect(inst.validator(ctx, 'bad', { email: true })).toBe('email');
    expect(inst.validator(ctx, 'https://a.com', { url: true })).toBeUndefined();
    expect(inst.validator(ctx, 'nope', { url: true })).toBe('url');
    expect(inst.validator(ctx, '127.0.0.1', { ip: true })).toBeUndefined();
    expect(inst.validator(ctx, '999', { ip: true })).toBe('ip');
    expect(inst.validator(ctx, '13800138000', { phone: true })).toBeUndefined();
    expect(inst.validator(ctx, '123', { phone: true })).toBe('phone');
  });

  // @cost ~1ms
  it('validator 的 computed 规则回调 compute；数组值的长度规则', () => {
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    inst.compute = vi.fn(() => false);
    const ctx: any = { rule: {} };
    expect(inst.validator(ctx, 'x', { computed: 'a > 1' })).toBe('computed');
    expect(inst.validator(ctx, [1, 2], { len: 2 })).toBeUndefined();
    expect(inst.validator(ctx, [1], { minLen: 2 })).toBe('minLen');
    expect(inst.validator(ctx, { length: 1 }, { len: 1 })).toBe('len');
  });

  // @cost ~1ms
  it('getValidateMessage 用 api.t 取文案，required 走 key，其余走 validate.xxx', () => {
    const h = makeHandle();
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    Object.assign(inst, h);
    inst.api = h.api;
    const ctx: any = { refRule: { __$title: { value: '标题' } } };
    inst.getValidateMessage(ctx, { key: 'required' });
    expect(h.api.t).toHaveBeenCalledWith('required', { required: 'undefined', title: '标题' });
    inst.getValidateMessage(ctx, { key: 'min', rule: 3 });
    expect(h.api.t).toHaveBeenLastCalledWith('validate.min', { min: '3', title: '标题' });
  });

  // @cost ~1ms
  it('adapterValidate：beforeValidate=false 直接通过；校验失败返回文案；成功调 validator', () => {
    const h = makeHandle();
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    Object.assign(inst, h);
    inst.api = h.api;
    const ctx: any = { rule: {}, refRule: { __$title: { value: 'T' } } };

    const cb1 = vi.fn();
    const v1 = inst.adapterValidate({ beforeValidate: () => false }, ctx);
    expect(v1.isAdapter).toBe(true);
    v1.validator('', cb1);
    expect(cb1).toHaveBeenCalledTimes(1);

    inst.validator = () => 'required';
    const v2 = inst.adapterValidate({ required: true, message: '自定义' }, ctx);
    const cb2 = vi.fn();
    v2.validator('', cb2);
    expect(cb2).toHaveBeenCalledWith('自定义');

    inst.validator = () => undefined;
    const asyncValidator = vi.fn(() => Promise.resolve());
    const v3 = inst.adapterValidate({ validator: asyncValidator }, ctx);
    const cb3 = vi.fn();
    v3.validator('x', cb3);
    expect(asyncValidator).toHaveBeenCalled();
  });

  // @cost ~1ms
  it('compute：条件组 AND/OR、invert、函数项与 linkage', () => {
    const h = makeHandle();
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    Object.assign(inst, h);
    inst.api = h.api;
    inst.subRuleData = {};
    const ctx: any = { rule: { a: 1 }, getParentGroup: () => null };

    expect(inst.compute(ctx, { group: [{ field: 'a', condition: '==', value: 1 }] })).toBe(true);
    expect(inst.compute(ctx, { group: [{ field: 'a', condition: '==', value: 2 }] })).toBe(false);
    expect(
      inst.compute(ctx, {
        mode: 'OR',
        group: [
          { field: 'a', condition: '==', value: 2 },
          { field: 'a', condition: '==', value: 1 },
        ],
      }),
    ).toBe(true);
    expect(
      inst.compute(ctx, {
        group: [
          { field: 'a', condition: '==', value: 1 },
          { field: 'b', condition: '==', value: 1 },
        ],
      }),
    ).toBe(false);
    expect(inst.compute(ctx, { invert: true, group: [{ field: 'a', condition: '==', value: 1 }] })).toBe(false);
    // 无 group：视为 true
    expect(inst.compute(ctx, {})).toBe(true);
    // 函数项
    expect(inst.compute(ctx, () => false)).toBe(false);
    // handler 项
    expect(inst.compute(ctx, { group: [{ handler: () => true }] })).toBe(true);
    // linkage 通过时走 computeValue，不通过返回 oldValueTag
    inst.computeValue = vi.fn(() => 'v');
    expect(inst.compute(ctx, { group: [], linkage: 'a' })).toBe('v');
    expect(
      inst.compute(ctx, { group: [{ field: 'a', condition: '==', value: 2 }], linkage: 'x' }),
    ).toBe(oldValueTag);
  });

  // @cost ~1ms
  it('computeValue 用 with 作用域求值，支持公式与 group 数据', () => {
    const h = makeHandle();
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    Object.assign(inst, h);
    inst.api = h.api;
    inst.subRuleData = {};
    inst.fc.formulas = { double: (n: number) => n * 2 };
    const ctx: any = { rule: {}, getParentGroup: () => null };
    expect(inst.computeValue('a + b', ctx, null)).toBe(3);
    expect(inst.computeValue('double(a)', ctx, null)).toBe(2);
  });

  // @cost ~1ms
  it('updateChildren 移除旧子 ctx 并在新值非空时重新加载', () => {
    const h = makeHandle();
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    Object.assign(inst, h);
    inst.api = h.api;
    const childCtx: any = { parent: null };
    const ctx: any = {};
    childCtx.parent = ctx;
    const oldChild: any = { __fc__: childCtx };
    inst.rmCtx = vi.fn();
    inst.deferSyncValue = (fn: any) => fn();
    inst.updateChildren(ctx, [], [oldChild]);
    expect(inst.rmCtx).toHaveBeenCalledWith(childCtx);
    inst.updateChildren(ctx, [{ field: 'x' }], []);
    expect(inst.loadChildren).toHaveBeenCalled();
    expect(inst.bus.$emit).toHaveBeenCalledWith('update', inst.api);
  });

  // @cost ~1ms
  it('rmCtx 清理各索引并触发 deleted 钩子（幂等：已删除直接返回）', () => {
    const h = makeHandle();
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    Object.assign(inst, h);
    inst.api = h.api;
    inst.fieldCtx = { a: [{ id: 'c1' }] };
    inst.nameCtx = {};
    inst.ctxs = { c1: { id: 'c1' } };
    inst.formData = { c1: 1 };
    inst.subForm = { c1: {} };
    inst.vm = { setupState: { ctxInject: { c1: 1 }, renderRule: vi.fn() }, emit: vi.fn() };
    inst.sort = ['c1'];
    inst.deferSyncValue = (fn: any) => fn();
    inst.effect = vi.fn();
    inst.targetHook = vi.fn();
    inst.$render = { clearCache: vi.fn() };
    const ctx: any = {
      id: 'c1',
      field: 'a',
      input: true,
      name: undefined,
      rule: { type: 'input' },
      parser: { loadChildren: false },
      root: [],
      deleted: false,
      group: null,
      getParentGroup: () => null,
      getPending: () => [],
      delete: vi.fn(() => {
        ctx.deleted = true;
      }),
    };
    inst.rmCtx(ctx);
    expect(inst.ctxs.c1).toBeUndefined();
    expect(inst.formData.c1).toBeUndefined();
    expect(inst.sort).toEqual([]);
    expect(ctx.delete).toHaveBeenCalled();
    expect(inst.effect).toHaveBeenCalledWith(ctx, 'deleted');
    inst.rmCtx(ctx);
    expect(inst.effect).toHaveBeenCalledTimes(1);
  });

  // @cost ~30ms
  it('scheduleComputedUpdate 在同一宏任务里串行执行并吞掉级联入队', () => {
    vi.useFakeTimers();
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    const order: string[] = [];
    inst.scheduleComputedUpdate(() => {
      order.push('a');
      inst.scheduleComputedUpdate(() => order.push('c'));
    });
    inst.scheduleComputedUpdate(() => order.push('b'));
    expect(order).toEqual([]);
    vi.advanceTimersByTime(0);
    expect(order).toEqual(['a', 'b', 'c']);
  });

  // @cost ~2ms
  it('watchCtx：__$title 跟随 rule.title，hidden 变化触发目标 hook', async () => {
    const h = makeHandle();
    const C = class {} as any;
    useContext(C);
    const inst: any = new C();
    Object.assign(inst, h);
    inst.api = h.api;
    inst.fc = { parsers: {}, CreateNode: { aliasMap: {} }, formulas: {}, renderDriver: null };
    const rule: any = reactive({ type: 'input', field: 'a', title: '标题', value: 1, hidden: false });
    const ctx: any = {
      rule,
      refRule: {},
      watch: [],
      input: true,
      id: 'c1',
      parser: { toFormValue: (v: any) => v, loadChildren: true },
      getPending: () => [],
    };
    inst.watchCtx(ctx);
    expect(ctx.refRule.__$title.value).toBe('标题');
    rule.title = '改后';
    expect(ctx.refRule.__$title.value).toBe('改后');

    rule.hidden = true;
    await new Promise((r) => setTimeout(r, 0));
    const hiddenHook = inst.targetHook.mock.calls.find((c: any[]) => c[1] === 'hidden');
    expect(hiddenHook).toBeTruthy();
    ctx.watch.forEach((stop: () => void) => stop());
  });
});
