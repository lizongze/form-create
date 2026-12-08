import { createElement, isValidElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import BaseParser from '../factory/parser';
import { CreateNodeFactory } from '../factory/node';
import Manager, { createManager } from '../factory/manager';
import Render from './index';

function makeHandle(overrides: Record<string, any> = {}) {
  const CreateNode = CreateNodeFactory();
  const handle: any = {
    fc: {
      CreateNode,
      modelFields: {},
      targetFormDriver: vi.fn(),
      prop: { components: {} },
      create: vi.fn(),
      renderDriver: undefined,
    },
    vm: {
      props: { disabled: false },
      refs: {},
      setupState: { ctxInject: {}, unique: 1, isShow: true, top: { slots: {} } },
    },
    $manager: {
      rule: {},
      beforeRender: vi.fn(),
      render: vi.fn((slotBag: any) => slotBag.getSlots()),
      tidyRule: vi.fn(),
      mergeProp: vi.fn(),
      makeWrap: vi.fn((_ctx: any, vn: any) => createElement('div', { className: 'wrap' }, vn)),
    },
    options: { global: undefined },
    sort: ['a'],
    ctxs: {},
    api: { t: vi.fn((id: string) => id) },
    preview: false,
    getFormData: vi.fn(() => 'value1'),
    effect: vi.fn(),
    targetHook: vi.fn(),
    loadChildren: vi.fn(),
    refresh: vi.fn(),
    onInput: vi.fn(),
    onBaseInput: vi.fn(),
    setValue: vi.fn(),
    onUpdateValue: vi.fn(),
    addSubForm: vi.fn(),
    subForm: {},
    ...overrides,
  };
  return { handle, CreateNode };
}

function makeCtx(handle: any, rule: any, render?: any, extra: Record<string, any> = {}) {
  const ctx: any = {
    id: 'id-a',
    ref: 'ref-a',
    wrapRef: 'ref-afi',
    key: 'k1',
    field: 'a',
    input: true,
    type: 'input',
    originType: 'input',
    trueType: 'input',
    rule,
    prop: { props: {}, ...rule },
    $handle: handle,
    $render: render,
    // 真实链路上 parser 继承 BaseParser，render 会回落到 $render.defaultRender
    parser: {
      ...BaseParser,
      mounted: vi.fn(),
      mergeProp: vi.fn(),
      loadChildren: true,
      toFormValue: (v: any) => v,
      toValue: (v: any) => v,
    },
    initProp: vi.fn(function (this: any) {
      this.prop = { props: {}, ...this.rule };
    }),
    initNone: vi.fn(),
    loadPending: vi.fn(({ def }: any) => def),
    loadChildrenPending: vi.fn(() => rule.children || []),
    getPending: vi.fn((_k: string, def: any) => def),
    ...extra,
  };
  handle.ctxs[ctx.id] = ctx;
  return ctx;
}

describe('core/render（vnode → React 元素：缓存 / 插槽 / wrap / 模型绑定）', () => {
  // @cost ~1ms
  it('Render 构造：持有 vNode 实例、空缓存与 options/sort 代理', () => {
    const { handle } = makeHandle();
    handle.options = { a: 1 };
    handle.sort = ['x', 'y'];
    const render: any = new (Render as any)(handle);
    expect(render.vNode).toBeInstanceOf(handle.fc.CreateNode);
    expect(render.cache).toEqual({});
    expect(render.options).toEqual({ a: 1 });
    expect(render.sort).toEqual(['x', 'y']);
  });

  // @cost ~2ms
  it('renderCtx：BaseParser.render 回落 defaultRender，value/onUpdateValue 进元素 props', () => {
    const { handle } = makeHandle();
    const render: any = new (Render as any)(handle);
    const ctx = makeCtx(handle, { type: 'input', field: 'a' }, render);
    const thunk = render.renderCtx(ctx);
    expect(typeof thunk).toBe('function');
    const vn = thunk();
    // 外层是 $manager.makeWrap 的 div
    expect(isValidElement(vn)).toBe(true);
    const inner = vn.props.children;
    expect(isValidElement(inner)).toBe(true);
    expect(inner.type).toBe('input');
    expect(inner.props.value).toBe('value1');
    expect(typeof inner.props.onUpdateValue).toBe('function');
    // 受控回调最终走到 handler 的 onInput
    inner.props.onUpdateValue('next');
    expect(handle.onInput).toHaveBeenCalled();
    // ref 回调：挂载写 refs 并触发 mounted
    render.ensureCtxHandlers(ctx).refFn({ id: 'el' });
    expect(handle.vm.refs['ref-a'].id).toBe('el');
    expect(handle.vm.refs['ref-a'].__rule__).toBe(ctx.rule);
    expect(handle.effect).toHaveBeenCalledWith(ctx, 'mounted');
    // 卸载：ref(null)
    render.ensureCtxHandlers(ctx).refFn(null);
    expect(handle.effect).toHaveBeenCalledWith(ctx, 'beforeUnmount');
  });

  // @cost ~1ms
  it('renderCtx：同一 ctx 命中缓存，clearCache 后重建', () => {
    const { handle } = makeHandle();
    const render: any = new (Render as any)(handle);
    const ctx = makeCtx(handle, { type: 'input', field: 'a' }, render);
    const first = render.renderCtx(ctx);
    const firstVn = first();
    expect(render.getCache(ctx)).toBeTruthy();
    render.clearCache(ctx);
    const second = render.renderCtx(ctx);
    expect(second()).not.toBe(firstVn);
  });

  // @cost ~1ms
  it('none 给元素追加 fc-none 类名，数组逐个处理', () => {
    const { handle } = makeHandle();
    const render: any = new (Render as any)(handle);
    const el = createElement('div', { className: 'a' });
    const none = render.none(el);
    expect(none.props.className).toEqual(['a', 'fc-none']);
    const list = render.none([el, null]);
    expect(Array.isArray(list)).toBe(true);
  });

  // @cost ~1ms
  it('renderSides：prefix/suffix 包在数组首尾，缺省时原样返回', () => {
    const { handle } = makeHandle();
    const render: any = new (Render as any)(handle);
    const ctx = makeCtx(handle, { type: 'input', field: 'a' }, render);
    const vn = createElement('div', { className: 'main' });
    expect(render.renderSides(vn, ctx)).toBe(vn);
    ctx.prop.prefix = { type: 'span', children: ['p'] };
    ctx.prop.suffix = { type: 'span', children: ['s'] };
    const sides = render.renderSides(vn, ctx);
    expect(Array.isArray(sides)).toBe(true);
    expect(sides).toHaveLength(3);
  });

  // @cost ~1ms
  it('renderRule：字符串/数字原样返回，type 经 alias 解析', () => {
    const { handle, CreateNode } = makeHandle();
    (CreateNode as any).alias('input', 'aInput');
    handle.fc.prop.components.aInput = 'aInput';
    const render: any = new (Render as any)(handle);
    expect(render.renderRule('abc')).toBe('abc');
    expect(render.renderRule(3)).toBe('3');
    const vn = render.renderRule({ type: 'input', children: ['t'] });
    expect(isValidElement(vn)).toBe(true);
  });

  // @cost ~2ms
  it('renderChildren：字符串进 default 插槽，未装载的子规则触发 loadChildren', async () => {
    const { handle } = makeHandle();
    const render: any = new (Render as any)(handle);
    const ctx = makeCtx(handle, { type: 'input', field: 'a', children: [] }, render);
    const slots = render.renderChildren(['text', null, { type: 'input' }], ctx);
    expect(typeof slots.default).toBe('function');
    expect(slots.default()).toEqual(['text']);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    expect(handle.loadChildren).toHaveBeenCalled();
  });

  // @cost ~1ms
  it('getModelField 优先级：prop.modelField > parser.modelField > 方发表 > value', () => {
    const { handle } = makeHandle();
    const render: any = new (Render as any)(handle);
    const ctx = makeCtx(handle, { type: 'input', field: 'a' }, render);
    expect(render.getModelField(ctx)).toBe('value');
    ctx.parser.modelField = 'checked';
    expect(render.getModelField(ctx)).toBe('checked');
    ctx.prop.modelField = 'modelValue';
    expect(render.getModelField(ctx)).toBe('modelValue');
  });

  // @cost ~1ms
  it('isFragment 识别 fragment/template；renderSlot 对 fragment 摊平子插槽', () => {
    const { handle } = makeHandle();
    const render: any = new (Render as any)(handle);
    const ctx: any = makeCtx(handle, { type: 'fragment', children: ['x'] }, render, { type: 'fragment' });
    expect(render.isFragment(ctx)).toBe(true);
    const bag: any = {
      setSlot: vi.fn(),
      mergeBag: vi.fn(),
      getSlots: vi.fn(() => ({})),
    };
    render.renderSlot(bag, ctx);
    expect(ctx.initProp).toHaveBeenCalled();
    expect(bag.setSlot).toHaveBeenCalled();
  });

  // @cost ~1ms
  it('manager：createManager 继承基类并合并 proto；adapterValidate 包装 validator', () => {
    const { handle } = makeHandle();
    const Custom = createManager({
      render(slotBag: any) {
        return slotBag;
      },
      tidyOptions(o: any) {
        return { ...o, tidy: true };
      },
    });
    const manager: any = new Custom(handle);
    expect(manager).toBeInstanceOf(Manager);
    expect(manager.key).toBeTruthy();
    expect(manager.render('x')).toBe('x');
    expect(manager.mergeOptions([{ a: 1 }], {})).toMatchObject({ tidy: true });
    const validate = { required: true };
    const validator = vi.fn();
    const out = manager.adapterValidate(validate, validator);
    out.validator(null, 1, () => undefined);
    expect(validator).toHaveBeenCalled();
  });
});
