import { describe, expect, it, vi } from 'vitest';

import { Mitt } from '../../utils';
import Api from './api';

interface Ctx {
  id: string;
  rule: any;
  origin: any;
  parent: any;
  deleted: boolean;
  defaultValue: any;
  root: any[];
  el?: any;
  ref?: string;
  prop?: any;
  clearEffectData: (name?: string) => void;
  rm: () => void;
  getPending: (key: string, def: any) => any;
  loadChildrenPending: () => any[];
  getParentGroup: () => any;
}

function makeHandle() {
  const rules: any[] = [
    { type: 'input', field: 'a', value: 1, props: {} },
    { type: 'input', field: 'b', value: 2, props: {} },
  ];
  const ctxs: Record<string, Ctx> = {};
  const fieldCtx: Record<string, Ctx[]> = {};
  const nameCtx: Record<string, Ctx[]> = {};

  rules.forEach((rule) => {
    const ctx: Ctx = {
      id: 'id-' + rule.field,
      rule,
      origin: rule,
      parent: null,
      deleted: false,
      defaultValue: rule.value,
      root: rules,
      clearEffectData: vi.fn(),
      rm: vi.fn(),
      getPending: (_key, def) => def,
      loadChildrenPending: () => rule.children || [],
      getParentGroup: () => null,
    };
    ctxs[ctx.id] = ctx;
    fieldCtx[rule.field] = [ctx];
    nameCtx[rule.field] = [ctx];
  });

  const h: any = {
    ctxs,
    fieldCtx,
    nameCtx,
    form: { a: 1, b: 2, _hidden: 3 },
    rules,
    sort: ['a', 'b'],
    ignoreFields: ['_hidden'],
    appendData: {},
    subForm: {},
    preview: false,
    changeStatus: false,
    options: { globalEvent: {}, globalData: {}, appendValue: true },
    bus: Mitt(),
    vm: {
      props: { subForm: true },
      setupState: { getGroupInject: () => undefined },
      refs: {},
      emit: vi.fn(),
    },
    fc: {
      formulas: { f1: 'x' },
      options: { value: {} },
      loadData: { global: 1 },
      updateOptions: vi.fn(),
      create: { fetch: vi.fn() },
      setData: vi.fn(),
      refreshData: vi.fn(),
      t: vi.fn((id: string) => id),
      getLocale: vi.fn(() => 'zh-cn'),
    },
    $render: { clearCache: vi.fn(), clearCacheAll: vi.fn(), createRuleVnode: vi.fn(), createChildrenVnodes: vi.fn() },
    $manager: { updateOptions: vi.fn() },
    refresh: vi.fn(),
    reloadRule: vi.fn(),
    nextRefresh: vi.fn(),
    deferSyncValue: vi.fn((fn: any) => fn()),
    getInjectData: () => ({ args: [] }),
    loadFetchVar: (opt: any) => opt,
    beforeFetch: () => Promise.resolve(),
    fields: () => ['a', 'b'],
    getCtx: (id: any) => (fieldCtx[id] ? fieldCtx[id][0] : ctxs[id]),
    getCtxs: (id: any) => (fieldCtx[id] ? fieldCtx[id] : (ctxs[id] ? [ctxs[id]] : [])),
    getFieldCtx: (f: any) => (fieldCtx[f] ? fieldCtx[f][0] : ctxs[f]),
  };
  return { h, ctxs, rules };
}

describe('core/frame/api（上游 frame/api.js v3.3.6）', () => {
  // @cost ~1ms
  it('formData 默认排除 ignoreFields，传 true 时全量，且返回深拷贝', () => {
    const { h } = makeHandle();
    const api = Api(h);
    expect(api.formData()).toEqual({ a: 1, b: 2 });
    expect(api.formData(true)).toEqual({ a: 1, b: 2, _hidden: 3 });
    const data = api.formData();
    data.a = 99;
    expect(h.form.a).toBe(1);
  });

  // @cost ~1ms
  it('formData(fields) 按字段取值', () => {
    const { h } = makeHandle();
    const api = Api(h);
    expect(api.formData(['b'])).toEqual({ b: 2 });
  });

  // @cost ~1ms
  it('getValue 返回拷贝；未知字段回落到 appendData（appendValue 未关时）', () => {
    const { h } = makeHandle();
    const api = Api(h);
    h.rules[0].value = { n: 1 };
    const v = api.getValue('a');
    v.n = 9;
    expect(h.rules[0].value.n).toBe(1);
    h.appendData.extra = 'x';
    expect(api.getValue('extra')).toBe('x');
    h.options.appendValue = false;
    expect(api.getValue('extra')).toBeUndefined();
  });

  // @cost ~1ms
  it('setValue 支持对象与 (field, value) 两种写法，未知字段进 appendData', () => {
    const { h } = makeHandle();
    const api = Api(h);
    api.setValue({ a: 10, ghost: 'g' });
    expect(h.rules[0].value).toBe(10);
    expect(h.appendData.ghost).toBe('g');
    api.setValue('b', 20);
    expect(h.rules[1].value).toBe(20);
    expect(api.changeValue).toBe(api.setValue);
    expect(api.changeField).toBe(api.setValue);
  });

  // @cost ~1ms
  it('coverValue 覆盖已有字段并把多余字段放进 appendData', () => {
    const { h } = makeHandle();
    const api = Api(h);
    api.coverValue({ a: 7, other: 1 });
    expect(h.rules[0].value).toBe(7);
    expect(h.rules[1].value).toBeUndefined();
    expect(h.appendData).toEqual({ other: 1 });
  });

  // @cost ~1ms
  it('hidden/display/disabled/required 改规则并刷新', () => {
    const { h } = makeHandle();
    const api = Api(h);
    api.hidden(true, 'a');
    expect(h.rules[0].hidden).toBe(true);
    api.display(false, 'a');
    expect(h.rules[0].display).toBe(false);
    api.disabled(true, 'b');
    expect(h.rules[1].props.disabled).toBe(true);
    h.rules[0].$required = false;
    api.required(true, 'a');
    expect(h.rules[0].$required).toBe(true);
    api.required(false, 'a');
    expect(h.rules[0].$required).toBe(false);
    expect(h.refresh).toHaveBeenCalled();
    expect(api.hiddenStatus('a')).toBe(true);
    expect(api.displayStatus('a')).toBe(false);
  });

  // @cost ~1ms
  it('required 对 effect.required 为对象的情况写进该对象', () => {
    const { h } = makeHandle();
    const api = Api(h);
    h.rules[0].effect = { required: { required: false } };
    api.required(true, 'a');
    expect(h.rules[0].effect.required.required).toBe(true);
  });

  // @cost ~1ms
  it('fields/model/component/all/findType/findTypes 的返回值形状', () => {
    const { h } = makeHandle();
    const api = Api(h);
    expect(api.fields()).toEqual(['a', 'b']);
    expect(api.model()).toEqual({ a: h.rules[0], b: h.rules[1] });
    expect(api.component(true).a).toBe(h.rules[0]);
    expect(api.all()).toHaveLength(2);
    expect(api.findType('input')).toBe(h.rules[1]);
    expect(api.findTypes('input')).toHaveLength(2);
  });

  // @cost ~1ms
  it('append/prepend 在指定规则前后插入', () => {
    const { h, rules } = makeHandle();
    const api = Api(h);
    api.append({ field: 'c' }, 'a');
    expect(rules.map((r: any) => r.field)).toEqual(['a', 'c', 'b']);
    api.prepend({ field: 'z' }, 'a');
    expect(rules.map((r: any) => r.field)).toEqual(['z', 'a', 'c', 'b']);
  });

  // @cost ~1ms
  it('updateRule/mergeRule/updateRules/mergeRules 走 ctx.rule', () => {
    const { h } = makeHandle();
    const api = Api(h);
    api.updateRule('a', { title: 'A' });
    expect(h.rules[0].title).toBe('A');
    api.mergeRules({ a: { info: 'x' } });
    expect(h.rules[0].info).toBe('x');
    api.updateRules({ b: { title: 'B' } });
    expect(h.rules[1].title).toBe('B');
  });

  // @cost ~1ms
  it('setEffect 同时写 $required 与 effect.required；clearEffectData 调 ctx 并 sync', () => {
    const { h, ctxs } = makeHandle();
    const api = Api(h);
    h.rules[0].$required = false;
    api.setEffect('a', '$required', true);
    expect(h.rules[0].$required).toBe(true);
    expect(h.rules[0].effect.required).toBe(true);
    api.clearEffectData('a', '$required');
    expect(ctxs['id-a'].clearEffectData).toHaveBeenCalledWith('required');
  });

  // @cost ~1ms
  it('updateValidate merge=true 时并入 validate 数组', () => {
    const { h } = makeHandle();
    const api = Api(h);
    h.rules[0].validate = [{ required: true }];
    api.updateValidate('a', [{ max: 3 }], true);
    expect(h.rules[0].validate).toEqual([{ required: true }, { max: 3 }]);
    api.updateValidate('a', [{ min: 1 }]);
    expect(h.rules[0].validate).toEqual([{ min: 1 }]);
    expect(h.$render.clearCache).toHaveBeenCalled();
  });

  // @cost ~1ms
  it('method/exec/trigger 通过 el 操作组件', () => {
    const { h, ctxs } = makeHandle();
    const api = Api(h);
    const el = { focus: vi.fn(() => 'ok'), $emit: vi.fn(), $el: undefined };
    ctxs['id-a'].el = el;
    expect(api.el('a')).toBe(el);
    expect(api.method('a', 'focus')()).toBe('ok');
    expect(api.exec('a', 'focus')).toBe('ok');
    api.trigger('a', 'change', 1);
    expect(el.$emit).toHaveBeenCalledWith('change', 1);
    expect(() => api.method('a', 'missing')).toThrow(/方法不存在/);
  });

  // @cost ~1ms
  it('el 在 ctx.el 为空时回落到 vm.refs[ctx.ref]', () => {
    const { h, ctxs } = makeHandle();
    const api = Api(h);
    ctxs['id-a'].ref = 'r1';
    h.vm.refs.r1 = 'dom';
    expect(api.el('a')).toBe('dom');
  });

  // @cost ~1ms
  it('toJson 输出 rule 数组 JSON；getRenderRule/getRefRule 走 ctx', () => {
    const { h, ctxs } = makeHandle();
    const api = Api(h);
    expect(JSON.parse(api.toJson())).toHaveLength(2);
    ctxs['id-a'].prop = { type: 'input' };
    expect(api.getRenderRule('a')).toEqual({ type: 'input' });
    expect(api.getRefRule('a')).toBe(h.rules[0]);
  });

  // @cost ~1ms
  it('nextTick 先挂 once 再 refresh；emit 写 emitsOptions 并透传 vm.emit', () => {
    const { h } = makeHandle();
    const api = Api(h);
    const fn = vi.fn();
    api.nextTick(fn);
    expect(h.refresh).toHaveBeenCalled();
    h.bus.$emit('next-tick', api);
    expect(fn).toHaveBeenCalled();
    expect(fn.mock.calls[0][0]).toBe(api);

    h.vm.emitsOptions = {};
    api.emit('change', 1);
    expect(h.vm.emitsOptions.change).toBeNull();
    expect(h.vm.emit).toHaveBeenCalledWith('change', 1);
  });

  // @cost ~1ms
  it('on/once/off 转发到 bus', () => {
    const { h } = makeHandle();
    const api = Api(h);
    const fn = vi.fn();
    api.on('e', fn);
    h.bus.$emit('e', 1);
    expect(fn).toHaveBeenCalledWith(1);
    api.off('e', fn);
    h.bus.$emit('e', 2);
    expect(fn).toHaveBeenCalledTimes(1);
    api.once('once-e', fn);
    h.bus.$emit('once-e');
    h.bus.$emit('once-e');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  // @cost ~1ms
  it('getGlobalEvent 解析字符串事件，getGlobalData 支持静态与缺失回落 loadData', async () => {
    const { h } = makeHandle();
    const api = Api(h);
    h.options.globalEvent.submit = 'function(){return 42}';
    expect(api.getGlobalEvent('submit')()).toBe(42);
    expect(api.getGlobalEvent('none')).toBeUndefined();

    h.options.globalData.static = { type: 'static', data: 7 };
    await expect(api.getGlobalData('static')).resolves.toBe(7);
    await expect(api.getGlobalData('absent')).resolves.toBeUndefined();
  });

  // @cost ~1ms
  it('setGlobalData/setGlobalVar 用 $globalData./$var. 前缀写数据', () => {
    const { h } = makeHandle();
    const api = Api(h);
    api.setGlobalData('g', 1);
    api.setGlobalVar('v', 2);
    expect(h.fc.setData).toHaveBeenCalledWith('$globalData.g', 1, undefined);
    expect(h.fc.setData).toHaveBeenCalledWith('$var.v', 2, undefined);
  });

  // @cost ~1ms
  it('getChildrenRuleList 递归收集带 field 的子规则', () => {
    const { h } = makeHandle();
    const api = Api(h);
    h.rules[0].children = [{ field: 'c1', children: [{ field: 'c2' }] }, 'text'];
    expect(api.getChildrenRuleList('a').map((r: any) => r.field)).toEqual(['c1', 'c2']);
  });

  // @cost ~1ms
  it('helper.tidyFields 与 helper.props 可用', () => {
    const { h } = makeHandle();
    const api = Api(h);
    expect(api.helper.tidyFields('a')).toEqual(['a']);
    expect(api.helper.tidyFields()).toEqual(['a', 'b']);
    api.helper.props('a', 'title', 'T');
    expect(h.rules[0].title).toBe('T');
  });

  // @cost ~1ms
  it('getter：isScope/isPreview/config setter/top/scope/index/siblings/formulas', () => {
    const { h } = makeHandle();
    const api = Api(h);
    expect(api.isScope).toBe(false);
    expect(api.isPreview).toBe(false);
    expect(api.form).toBe(h.form);
    expect(api.rule).toBe(h.rules);
    expect(api.top).toBe(api);
    expect(api.scope).toBe(api);
    expect(api.children).toEqual([]);
    expect(api.formulas).toEqual({ f1: 'x' });
    api.config = { x: 1 };
    expect(h.fc.options.value).toEqual({ x: 1 });
    expect(api.options).toBe(h.options);

    h.vm.props.subForm = false;
    expect(api.isScope).toBe(true);
  });

  // @cost ~1ms
  it('parent 从 vm.setupState.parent 的 fapi 取；siblings/index 走 getGroupInject', () => {
    const { h } = makeHandle();
    const api = Api(h);
    const parentApi = { top: 'p' };
    h.vm.setupState.parent = { setupState: { fapi: parentApi } };
    expect(api.parent).toBe(parentApi);
    expect(api.top).toBe('p');

    const subs = [api, { name: 'other' }];
    h.vm.setupState.getGroupInject = () => ({ getSubForm: () => subs });
    expect(api.siblings).toEqual(subs);
    expect(api.index).toBe(0);
  });

  // @cost ~1ms
  it('fetch 走 beforeFetch + asyncFetch，并把结果传给 onSuccess', async () => {
    const { h } = makeHandle();
    const api = Api(h);
    h.fc.create.fetch = (opt: any) => opt.onSuccess({ data: 5 });
    const onSuccess = vi.fn();
    await expect(api.fetch({ action: '/x', onSuccess })).resolves.toEqual({ data: 5 });
    expect(onSuccess).toHaveBeenCalledWith({ data: 5 });
  });
});
