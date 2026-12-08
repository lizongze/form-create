import { describe, expect, it, vi } from 'vitest';

import { Mitt } from '../../utils';
import Api from '../frame/api';
import useEffect from './effect';
import useInject from './inject';
import useInput from './input';
import useLifecycle from './lifecycle';
import useLoader from './loader';
import useRender from './render';
import useContext from './context';

/** 组装一个"没有渲染层"的 handler：loader + context + input + effect + inject + lifecycle */
function createHandler(rules: any[], options: Record<string, any> = {}) {
  class H {}
  useLoader(H);
  useContext(H);
  useInput(H);
  useEffect(H);
  useInject(H);
  useLifecycle(H);
  useRender(H);

  const inst: any = new H();
  inst.ctxs = {};
  inst.fieldCtx = {};
  inst.nameCtx = {};
  inst.sort = [];
  inst.rules = rules;
  inst.formData = {};
  inst.subRuleData = {};
  inst.subForm = {};
  inst.form = {};
  inst.appendData = {};
  inst.ignoreFields = [];
  inst.providers = {};
  inst.options = { globalEvent: {}, globalData: {}, appendValue: true, forceCoverValue: false, ...options };
  inst.bus = Mitt();
  inst.loading = false;
  inst.reloading = false;
  inst.pageEnd = true;
  inst.loadedId = 1;
  inst.isMounted = false;
  inst.changeStatus = false;
  inst.noWatchFn = null;
  inst.deferSyncFn = null;
  inst.watching = false;
  inst.preview = false;
  inst.vm = {
    props: { rule: rules, option: {} },
    setupState: {
      renderRule: vi.fn(),
      updateValue: vi.fn(),
      refresh: vi.fn(),
      getGroupInject: () => undefined,
      isShow: true,
      unique: 1,
    },
    emitsOptions: {},
    emit: vi.fn(),
    refs: {},
  };
  inst.fc = {
    rules,
    parsers: {},
    CreateNode: { aliasMap: {} },
    providers: {},
    options: { value: {} },
    formulas: {},
    getLoadData: vi.fn(),
    t: vi.fn((id: string) => id),
    watchLoadData: vi.fn(),
    getLocale: vi.fn(() => 'zh-cn'),
    targetFormDriver: vi.fn(),
    create: { fetch: vi.fn() },
  };
  inst.$render = {
    vNode: {},
    clearCache: vi.fn(),
    clearCacheAll: vi.fn(),
    render: vi.fn(),
    createRuleVnode: vi.fn(),
    createChildrenVnodes: vi.fn(),
  };
  inst.$manager = {
    fieldChange: vi.fn(),
    adapterValidate: vi.fn(),
    updateOptions: vi.fn(),
  };
  inst.nextReload = () => inst.lifecycle('reload');
  inst.initData = (nextRules: any[]) => {
    inst.ctxs = {};
    inst.fieldCtx = {};
    inst.nameCtx = {};
    inst.sort = [];
    inst.rules = nextRules;
  };
  inst.api = Api(inst);
  return inst;
}

describe('core/handler/loader（规则装载与联动注入）', () => {
  // @cost ~2ms
  it('parseRule 补全默认值、挂 __origin__、解析 control.handle 与 update 函数', () => {
    const inst = createHandler([]);
    const raw: any = {
      type: 'input',
      field: 'a',
      update: 'function(){return true}',
      control: [{ handle: 'function(){return true}', rule: ['b'] }],
      props: { on: { click: 'function(){}' } },
    };
    const rule = inst.parseRule(raw);
    expect(rule.props).toBeDefined();
    expect(rule.on).toEqual({});
    expect(rule.options).toEqual([]);
    expect(rule.hidden).toBe(false);
    expect(rule.display).toBe(true);
    expect(rule.__origin__).toBe(raw);
    expect(typeof rule.update).toBe('function');
    expect(typeof rule.control[0].handle).toBe('function');
  });

  // @cost ~3ms
  it('loadRule 建立 ctx 树、按顺序写 sort、触发 load/created/loaded 与 renderRule', () => {
    const rules = [{ type: 'input', field: 'a' }, { type: 'input', field: 'b' }];
    const inst = createHandler(rules);
    inst.effect = vi.fn();
    inst.loadRule();
    expect(Object.keys(inst.ctxs)).toHaveLength(2);
    expect(inst.fieldCtx.a).toHaveLength(1);
    expect(inst.fieldCtx.b).toHaveLength(1);
    expect(inst.sort).toEqual([inst.fieldCtx.a[0].id, inst.fieldCtx.b[0].id]);
    expect(inst.vm.setupState.renderRule).toHaveBeenCalled();
    expect(inst.vm.setupState.updateValue).toHaveBeenCalled();
    const events = inst.effect.mock.calls.map((c: any[]) => c[1]);
    expect(events).toContain('load');
    expect(events).toContain('created');
    expect(events).toContain('loaded');
  });

  // @cost ~2ms
  it('pageEnd=false 时只装载 first 条', () => {
    const rules = [{ type: 'input', field: 'a' }, { type: 'input', field: 'b' }];
    const inst = createHandler(rules);
    inst.pageEnd = false;
    inst.first = 1;
    inst.loadRule();
    expect(inst.fieldCtx.a).toHaveLength(1);
    expect(inst.fieldCtx.b).toBeUndefined();
  });

  // @cost ~2ms
  it('重复字段触发 repeat-field 事件', () => {
    const rules = [{ type: 'input', field: 'a' }, { type: 'input', field: 'a' }];
    const inst = createHandler(rules);
    inst.loadRule();
    const repeat = inst.vm.emit.mock.calls.filter((c: any[]) => c[0] === 'repeat-field');
    expect(repeat).toHaveLength(1);
    expect(inst.fieldCtx.a).toHaveLength(2);
  });

  // @cost ~3ms
  it('loadChildren 建立子 ctx 并挂到父 children', () => {
    const inst = createHandler([]);
    const parent: any = { children: [] };
    inst.loadChildren([{ type: 'input', field: 'c1' }, { type: 'input', field: 'c2' }], parent);
    expect(parent.children).toHaveLength(2);
    expect(inst.fieldCtx.c1).toHaveLength(1);
    expect(inst.sort).toEqual([]);
  });

  // @cost ~3ms
  it('useCtrl：条件成立时注入 fragment 控制规则，load-start 时插入 root', () => {
    const inst = createHandler([]);
    const rule: any = {
      type: 'input',
      field: 'a',
      value: 1,
      control: [{ rule: [{ type: 'input', field: 'b' }], condition: '==', value: 1 }],
    };
    const ctx: any = { id: 'c1', input: true, rule, ctrlRule: [], origin: rule, root: [rule] };
    inst.loading = true;
    const flag = inst.useCtrl(ctx);
    expect(flag).toBe(true);
    expect(ctx.ctrlRule).toHaveLength(1);
    expect(inst.vm.emit).toHaveBeenCalledWith('control', rule, inst.api);
    inst.bus.$emit('load-start');
    expect(ctx.root).toHaveLength(2);
    expect(ctx.root[1].__ctrl).toBe(true);
  });

  // @cost ~3ms
  it('useCtrl：hidden 方法在 load-end 时隐藏目标字段', () => {
    const inst = createHandler([]);
    const rule: any = {
      type: 'input',
      field: 'a',
      value: 0,
      control: [{ rule: ['b'], condition: '==', value: 1, method: 'if' }],
    };
    const ctx: any = { id: 'c1', input: true, rule, ctrlRule: [], origin: rule, root: [rule] };
    const hiddenSpy = vi.fn();
    inst.api.hidden = hiddenSpy;
    inst.loading = true;
    inst.useCtrl(ctx);
    inst.bus.$emit('load-end');
    expect(hiddenSpy).toHaveBeenCalledWith(true, ['b']);
  });

  // @cost ~2ms
  it('_reloadRule 重置数据并广播 update/reloading', () => {
    const rules = [{ type: 'input', field: 'a' }];
    const inst = createHandler(rules);
    inst.loadRule();
    const emitSpy = vi.spyOn(inst.bus, '$emit');
    inst.loadRule = vi.fn();
    inst._reloadRule([{ type: 'input', field: 'b' }]);
    expect(inst.loadRule).toHaveBeenCalled();
    expect(inst.bus.$emit).toHaveBeenCalledWith('update', inst.api);
    expect(inst.bus.$emit).toHaveBeenCalledWith('reloading', inst.api);
    expect(inst.rules).toEqual([{ type: 'input', field: 'b' }]);
  });
});
