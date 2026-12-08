import { afterEach, describe, expect, it, vi } from 'vitest';

import useInput from './input';

function makeInst(overrides: Record<string, any> = {}) {
  const C = class {} as any;
  useInput(C);
  const inst: any = new C();
  inst.options = {};
  inst.formData = {};
  inst.subRuleData = {};
  inst.subForm = {};
  inst.appendData = {};
  inst.ignoreFields = [];
  inst.form = {};
  inst.fieldCtx = {};
  inst.changeStatus = false;
  inst.deferSyncFn = null;
  inst.api = { form: {}, clearValidateState: vi.fn(), setChildrenFormData: vi.fn(), top: null as any };
  inst.api.top = inst.api;
  inst.vm = { emit: vi.fn(), setupState: { updateValue: vi.fn() } };
  inst.bus = { $on: vi.fn(), $off: vi.fn(), $emit: vi.fn() };
  inst.$render = { clearCache: vi.fn(), clearCacheAll: vi.fn() };
  inst.$manager = { fieldChange: vi.fn() };
  inst.nextRefresh = vi.fn();
  inst.syncValue = vi.fn();
  inst.valueChange = vi.fn();
  inst.effect = vi.fn();
  inst.targetHook = vi.fn();
  inst.emitEvent = vi.fn();
  inst.refreshControl = vi.fn(() => false);
  inst.loadRule = vi.fn();
  inst.refresh = vi.fn();
  inst.setFormData = vi.fn();
  Object.assign(inst, overrides);
  return inst;
}

function makeCtx(rule: any = {}) {
  return {
    id: 'c1',
    field: 'a',
    input: true,
    deleted: false,
    rule,
    origin: { origin: true },
    parser: { toValue: (v: any) => v, toFormValue: (v: any) => v },
    getParentGroup: () => null,
    hasHidden: () => false,
    linkOn: [],
  } as any;
}

describe('core/handler/input（输入与取值链路）', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // @cost ~1ms
  it('setValue 写值、发事件、刷新缓存并调 manager.fieldChange', () => {
    const inst = makeInst();
    const ctx = makeCtx({ value: 1 });
    inst.setValue(ctx, 2, 2);
    expect(ctx.rule.value).toBe(2);
    expect(inst.changeStatus).toBe(true);
    expect(inst.setFormData).toHaveBeenCalledWith(ctx, 2);
    expect(inst.$render.clearCache).toHaveBeenCalledWith(ctx);
    expect(inst.syncValue).toHaveBeenCalled();
    expect(inst.vm.emit).toHaveBeenCalledWith('change', 'a', 2, ctx.origin, inst.api, false);
    expect(inst.effect).toHaveBeenCalledWith(ctx, 'value');
    expect(inst.$manager.fieldChange).toHaveBeenCalledWith(ctx, 2, 2, undefined);
  });

  // @cost ~1ms
  it('setValue 已删除的 ctx 直接返回', () => {
    const inst = makeInst();
    const ctx = makeCtx();
    ctx.deleted = true;
    inst.setValue(ctx, 2, 2);
    expect(inst.setFormData).not.toHaveBeenCalled();
  });

  // @cost ~1ms
  it('options.trim 时首尾空格被裁掉，裁完相等则不写', () => {
    const inst = makeInst({ options: { trim: true } });
    const ctx = makeCtx({ value: 'x' });
    inst.setValue(ctx, '  x  ', '  x  ');
    expect(ctx.rule.value).toBe('x');
    inst.setFormData.mockClear();
    inst.setValue(ctx, ' x ', ' x ');
    expect(inst.setFormData).not.toHaveBeenCalled();
  });

  // @cost ~1ms
  it('setFlag=true 时连续三个 nextTick 后清校验态', async () => {
    const inst = makeInst();
    const ctx = makeCtx();
    inst.setValue(ctx, 1, 1, true);
    await new Promise((r) => setTimeout(r, 0));
    expect(inst.api.clearValidateState).toHaveBeenCalledWith('c1');
  });

  // @cost ~1ms
  it('onInput 只对 input 字段处理，toValue 结果与 rule.value 相同（引用）不触发', () => {
    const inst = makeInst();
    const obj = { x: 1 };
    const ctx = makeCtx({ value: obj });
    inst.isQuote = () => true;
    inst.setValue = vi.fn();
    inst.onInput(ctx, obj);
    expect(inst.setValue).toHaveBeenCalledWith(ctx, obj, obj);

    const ctx2 = makeCtx({ value: 1 });
    inst.isQuote = () => false;
    inst.isChange = () => false;
    inst.onInput(ctx2, 2);
    expect(inst.setValue).toHaveBeenCalledTimes(1);
  });

  // @cost ~1ms
  it('setFormData 记录主表单数据并同步子表单数据', () => {
    const inst = makeInst();
    delete inst.setFormData;
    const group = { id: 'g1', rule: {} };
    const ctx = makeCtx({ value: 7 }) as any;
    ctx.getParentGroup = () => group;
    inst.setFormData(ctx, 7);
    expect(ctx.modelValue).toBe(7);
    expect(inst.subRuleData.g1).toEqual({ a: 7 });
    expect(inst.formData.c1).toBe(7);
  });

  // @cost ~1ms
  it('syncForm 为字段建立实时 getter，appendData 里多余字段也带 getter', () => {
    const inst = makeInst();
    const ctx = makeCtx({ value: 1 });
    inst.fieldCtx = { a: [ctx] };
    inst.appendData = { extra: 'x' };
    inst.form = {};
    inst.syncValue = vi.fn();
    inst.syncForm();
    expect(inst.form.a).toBe(1);
    ctx.rule.value = 2;
    expect(inst.form.a).toBe(2);
    expect(inst.form.extra).toBe('x');
    inst.form.extra = 'y';
    expect(inst.appendData.extra).toBe('y');
    expect(inst.syncValue).toHaveBeenCalled();
  });

  // @cost ~1ms
  it('syncForm 把被 ignore 的字段记入 ignoreFields', () => {
    const inst = makeInst();
    const hiddenCtx = makeCtx({ value: 1, ignore: true });
    inst.fieldCtx = { a: [hiddenCtx] };
    inst.isIgnore = () => true;
    inst.syncValue = vi.fn();
    inst.syncForm();
    expect(inst.ignoreFields).toEqual(['a']);
  });

  // @cost ~1ms
  it('isIgnore 覆盖 ignore=true 与 ignore=hidden+全局开关', () => {
    const inst = makeInst();
    expect(inst.isIgnore({ rule: { ignore: true }, hasHidden: () => false })).toBe(true);
    expect(inst.isIgnore({ rule: { ignore: 'hidden' }, hasHidden: () => true })).toBe(true);
    expect(inst.isIgnore({ rule: { ignore: 'hidden' }, hasHidden: () => false })).toBe(false);
    inst.options = { ignoreHiddenFields: true };
    expect(inst.isIgnore({ rule: {}, hasHidden: () => true })).toBe(true);
  });

  // @cost ~1ms
  it('appendValue：命中 appendData 才写值并移除；forceCoverValue 控制无值时是否覆盖', () => {
    const inst = makeInst();
    inst.appendData = { a: 5 };
    const rule: any = { field: 'a', value: undefined };
    inst.appendValue(rule);
    expect(rule.value).toBe(5);
    expect('a' in inst.appendData).toBe(false);

    const rule2: any = { field: 'b', value: undefined };
    inst.appendValue(rule2);
    expect(rule2.value).toBeUndefined();
    inst.options = { forceCoverValue: true };
    inst.appendValue(rule2);
    expect(rule2.value).toBeUndefined();
  });

  // @cost ~1ms
  it('deferSyncValue 合并同轮调用，最外层结束时按需 syncForm', () => {
    const inst = makeInst();
    const calls: string[] = [];
    inst.syncForm = vi.fn(() => calls.push('sync'));
    inst.deferSyncValue(() => {
      calls.push('outer-start');
      inst.deferSyncValue(() => calls.push('inner'), true);
      calls.push('outer-end');
    });
    expect(calls.slice(0, 3)).toEqual(['outer-start', 'inner', 'outer-end']);
    expect(inst.syncForm).toHaveBeenCalled();
  });

  // @cost ~1ms
  it('syncValue 在 deferSyncFn 期间只打标记，结束后由 deferSyncValue 触发', () => {
    const inst = makeInst();
    delete inst.syncValue;
    const fn: any = () => undefined;
    fn.sync = false;
    inst.deferSyncFn = fn;
    inst.syncValue();
    expect(fn.sync).toBe(true);
    inst.deferSyncFn = null;
    inst.vm.setupState.updateValue = vi.fn();
    inst.form = { a: 1 };
    inst.ignoreFields = ['a'];
    inst.syncValue();
    expect(inst.vm.setupState.updateValue).toHaveBeenCalledWith({});
  });

  // @cost ~1ms
  it('isChange：基本类型走快路径，NaN 与函数值走序列化', () => {
    const inst = makeInst();
    const ctx = makeCtx();
    inst.formData = { c1: 'a' };
    expect(inst.isChange(ctx, 'a')).toBe(false);
    expect(inst.isChange(ctx, 'b')).toBe(true);
    inst.formData.c1 = 1;
    expect(inst.isChange(ctx, 2)).toBe(true);
    inst.formData.c1 = NaN;
    expect(inst.isChange(ctx, NaN)).toBe(false);
    inst.formData.c1 = { f: () => 1 };
    expect(inst.isChange(ctx, { f: () => 2 })).toBe(true);
  });

  // @cost ~1ms
  it('isQuote 只对函数/对象/数组且与 rule.value 同一引用时为真', () => {
    const inst = makeInst();
    const obj = { a: 1 };
    const ctx = makeCtx({ value: obj });
    expect(inst.isQuote(ctx, obj)).toBe(true);
    expect(inst.isQuote(ctx, { a: 1 })).toBe(false);
    expect(inst.isQuote(ctx, 1)).toBe(false);
  });

  // @cost ~1ms
  it('refreshUpdate 用 update 返回值控制 hidden；undefined 不动', () => {
    const inst = makeInst();
    const ctx = makeCtx({ update: () => true });
    inst.refreshUpdate(ctx, 1);
    expect(ctx.rule.hidden).toBe(true);
    ctx.rule.update = () => undefined;
    inst.refreshUpdate(ctx, 2);
    expect(ctx.rule.hidden).toBe(true);
    ctx.rule.update = () => false;
    inst.refreshUpdate(ctx, 3, 'link', 'b');
    expect(ctx.rule.hidden).toBe(false);
  });

  // @cost ~1ms
  it('refreshRule 在联动生效时重载规则并广播 update', () => {
    const inst = makeInst();
    inst.refreshControl = vi.fn(() => true);
    const ctx = makeCtx({ update: undefined });
    inst.refreshRule(ctx, 1);
    expect(inst.$render.clearCacheAll).toHaveBeenCalled();
    expect(inst.loadRule).toHaveBeenCalled();
    expect(inst.bus.$emit).toHaveBeenCalledWith('update', inst.api);
    expect(inst.refresh).toHaveBeenCalled();
  });

  // @cost ~1ms
  it('appendLink 监听被联动字段的变更，并可解绑', () => {
    const inst = makeInst();
    const ctx = makeCtx({ link: ['b', 'c'] });
    inst.appendLink(ctx);
    expect(inst.bus.$on).toHaveBeenCalledTimes(2);
    expect(ctx.linkOn).toHaveLength(2);
    ctx.linkOn[0]();
    expect(inst.bus.$off).toHaveBeenCalled();
  });

  // @cost ~1ms
  it('fields 返回 fieldCtx 的键', () => {
    const inst = makeInst();
    inst.fieldCtx = { a: [], b: [] };
    expect(inst.fields()).toEqual(['a', 'b']);
  });
});
