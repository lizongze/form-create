import { createElement, isValidElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  arrayAttrs,
  attrs,
  condition,
  convertFieldToConditions,
  copyRule,
  copyRules,
  create,
  Creator,
  creatorFactory,
  deepGet,
  enumerable,
  extractVar,
  funcProxy,
  getRule,
  invoke,
  keyAttrs,
  makeSlotBag,
  makerFactory,
  mergeGlobal,
  mergeRule,
  normalAttrs,
  parseTemplateToTree,
  toProps,
} from './index';

describe('form-create/core 规则模型（上游 core/src/{frame,factory} v3.3.6）', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // @cost ~1ms
  it('attrs() 的拼接顺序与上游一致（key → normal → array → functional → arrayAttrs → normalAttrs）', () => {
    const list = attrs();
    expect(list.slice(0, keyAttrs.length)).toEqual(keyAttrs);
    expect(list).toContain('props');
    expect(list).toContain('on');
    expect(list).toContain('validate');
    expect(list).toContain('effect');
    expect(list.indexOf('validate')).toBeGreaterThan(list.indexOf('on'));
    expect(arrayAttrs).toEqual(['validate', 'children', 'control']);
    expect(normalAttrs).toEqual(['effect', 'deep', 'renderSlots']);
  });

  // @cost ~1ms
  it('creatorFactory 构造链式 Creator，getRule 返回同一个 _data 引用', () => {
    const make = creatorFactory('input');
    const creator = make('标题', 'field1');
    expect(creator).toBeInstanceOf(Creator);
    const rule = creator.getRule();
    expect(creator.getRule()).toBe(rule);
    expect(rule).toMatchObject({ type: 'input', title: '标题', field: 'field1' });
  });

  // @cost ~1ms
  it('Creator 的链式属性方法可连续调用并落进 _data', () => {
    const creator = creatorFactory('select')('选择', 'f1');
    creator.props({ multiple: true }).validate([{ required: true }]).hidden(true);
    expect(creator.getRule().props).toEqual({ multiple: true });
    expect(creator.getRule().validate).toEqual([{ required: true }]);
    expect(creator.getRule().hidden).toBe(true);
    // `title` 不在 attrs() 里，因此不是链式方法（上游同样没有）
    expect(typeof (creator as any).title).not.toBe('function');
  });

  // @cost ~1ms
  it('creatorFactory 的 init 函数与 init 对象两种初始化方式', () => {
    const viaFn = creatorFactory('input', (m: any) => m.props({ a: 1 }))('t', 'f');
    expect(viaFn.getRule().props).toEqual({ a: 1 });
    const viaObj = creatorFactory('input', { b: 2 })('t', 'f');
    expect(viaObj.getRule().props).toEqual({ b: 2 });
  });

  // @cost ~1ms
  it('setProp / modelField 写入 _data 并保持链式', () => {
    const creator = creatorFactory('input')('t', 'f');
    creator.setProp('hidden', true).modelField('value');
    expect(creator.getRule().hidden).toBe(true);
    expect(creator.getRule().modelField).toBe('value');
  });

  // @cost ~1ms
  it('copyRule 用 _clone 产出独立规则（改副本不影响原件）', () => {
    const creator = creatorFactory('input')('t', 'f');
    const cloned = copyRule(creator);
    expect(cloned.getRule()).not.toBe(creator.getRule());
    expect(cloned.getRule()).toEqual(creator.getRule());
    cloned.getRule().title = 'changed';
    expect(creator.getRule().title).toBe('t');
  });

  // @cost ~1ms
  it('copyRules 深拷贝纯对象数组', () => {
    const rules = [{ type: 'input', validate: [{ required: true }] }];
    const cloned = copyRules(rules);
    cloned[0].validate.push({ max: 3 });
    expect(rules[0].validate).toHaveLength(1);
  });

  // @cost ~1ms
  it('mergeRule 按分类合并：props 浅合并、validate 拼数组、其余覆盖', () => {
    const rule: any = { props: { a: 1 }, validate: [{ required: true }], title: 'old', effect: { fetch: 1 } };
    mergeRule(rule, { props: { b: 2 }, validate: [{ max: 3 }], title: 'new', effect: { fetch: 2 } });
    expect(rule.props).toEqual({ a: 1, b: 2 });
    expect(rule.validate).toEqual([{ required: true }, { max: 3 }]);
    expect(rule.title).toBe('new');
    expect(rule.effect).toEqual({ fetch: 2 });
  });

  // @cost ~1ms
  it('getRule 兜底 type 为 input，并能解包 Creator', () => {
    expect(getRule({}).type).toBe('input');
    const creator = creatorFactory('select')('t', 'f');
    expect(getRule(creator).type).toBe('select');
  });

  // @cost ~1ms
  it('mergeGlobal 按类型合并全局规则', () => {
    const target: any = { input: { props: { size: 'small' } } };
    const merged = mergeGlobal(target, { input: { props: { bordered: false } } });
    expect(merged.input.props).toEqual({ size: 'small', bordered: false });
    expect(mergeGlobal(undefined, { input: {} })).toEqual({ input: {} });
  });

  // @cost ~1ms
  it('funcProxy 把属性读代理到函数上', () => {
    const options = { a: 1 };
    const target: any = {};
    funcProxy(target, { options: () => options });
    expect(target.options).toBe(options);
  });

  // @cost ~1ms
  it('invoke 吞掉异常并返回兜底值，同时上报错误', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(invoke(() => 1)).toBe(1);
    expect(invoke(() => { throw new Error('boom'); })).toBeUndefined();
    expect(errSpy).toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  // @cost ~1ms
  it('enumerable 生成不可枚举、不可配置的描述符', () => {
    const desc = enumerable(1, true);
    expect(desc).toEqual({ value: 1, enumerable: false, configurable: false, writable: true });
  });

  // @cost ~2ms
  it('toProps 把 on 转成 onXxx，并透传 key/ref/class/id/style', () => {
    const fn = () => 1;
    const prop = toProps({
      props: { size: 'small' },
      on: { click: fn },
      key: 'k',
      ref: 'r',
      class: 'c',
      id: 'i',
      style: { color: 'red' },
      slot: 'x',
    });
    expect(prop.size).toBe('small');
    expect(prop.onClick).toBe(fn);
    expect(prop).toMatchObject({ key: 'k', ref: 'r', class: 'c', id: 'i', style: { color: 'red' } });
    expect('slot' in prop).toBe(false);
  });

  // @cost ~1ms
  it('toProps 对带横线的事件名沿用上游行为（k 被改写后用新键取值为 undefined，TODO 待上游修）', () => {
    const fn = () => 1;
    const prop = toProps({ on: { 'item-click': fn } });
    // 上游 `rule.on[k]` 里的 k 已被 toCase 改写，因此取不到原函数
    expect(prop.onItemClick).toBeUndefined();
  });

  // @cost ~1ms
  it('makeSlotBag 收集具名插槽，mergeBag 接收 React 元素作为默认插槽', () => {
    const bag = makeSlotBag();
    bag.setSlot('header', () => ['h']);
    expect(bag.slotLen('header')).toBe(1);
    expect(bag.getSlot('header')).toEqual(['h']);
    const realElement = createElement('div');
    expect(isValidElement(realElement)).toBe(true);
    bag.mergeBag(realElement);
    expect(bag.slotLen('default')).toBe(1);
    expect(bag.getSlots().default()).toHaveLength(1);
  });

  // @cost ~1ms
  it('condition 的比较/包含/区间/空值/正则运算与上游一致', () => {
    expect(condition['==']('1', 1)).toBe(true);
    expect(condition['!='](1, 2)).toBe(true);
    expect(condition['>'](2, 1)).toBe(true);
    expect(condition['<='](1, 1)).toBe(true);
    expect(condition.in(1, [1, 2])).toBe(true);
    expect(condition.notIn(3, [1, 2])).toBe(true);
    expect(condition.on(['a', 'b'], 'a')).toBe(true);
    expect(condition.notOn(['a'], 'b')).toBe(true);
    expect(condition.between(2, [1, 3])).toBe(true);
    expect(condition.notBetween(4, [1, 3])).toBe(true);
    expect(condition.empty('')).toBe(true);
    expect(condition.notEmpty('x')).toBe(true);
    expect(condition.pattern('abc', 'b')).toBe(true);
  });

  // @cost ~2ms
  it('condition 的日期比较：beforeDate/afterDate 与 beforeDay 偏移', () => {
    expect(condition.beforeDate('2026-01-01', '2026-02-01')).toBe(true);
    expect(condition.afterDate('2026-03-01', '2026-02-01')).toBe(true);
    expect(condition.beforeDay('2000-01-01', 1)).toBe(true);
    expect(condition.afterDay('2999-01-01', 1)).toBe(true);
    // 参数非法时一律 false（与上游 readOffset/parseTime 保持一致）
    expect(condition.beforeDay('2026-01-01', -1)).toBe(false);
    expect(condition.beforeDate('not-a-date', '2026-01-01')).toBe(false);
  });

  // @cost ~2ms
  it('condition.period 只认已知周期名，且对非法名返回 false', () => {
    const now = new Date();
    expect(condition.period(now, 'thisYear')).toBe(true);
    expect(condition.period(now, 'unknownPeriod')).toBe(false);
  });

  // @cost ~1ms
  it('deepGet 按路径取值，遇 null 提前停下（上游行为：返回 null 而非 undefined）', () => {
    expect(deepGet({ a: { b: 1 } }, 'a.b')).toBe(1);
    expect(deepGet({ a: null }, 'a.b')).toBeNull();
    expect(deepGet({ a: 1 }, ['a'])).toBe(1);
  });

  // @cost ~1ms
  it('extractVar 抽出 {{}} 包裹的变量名并去重', () => {
    expect(extractVar('x {{a}} y {{ b }} z {{a}}')).toEqual(['a', 'b']);
  });

  // @cost ~1ms
  it('convertFieldToConditions 逐级拼出 a && a.b && a.b.c', () => {
    expect(convertFieldToConditions('a.b.c')).toBe('a && a.b && a.b.c');
    expect(convertFieldToConditions('a')).toBe('a');
  });

  // @cost ~1ms
  it('parseTemplateToTree 解析 a[b.c].d 的嵌套结构', () => {
    expect(parseTemplateToTree('a[b].c')).toEqual([
      { key: 'a' },
      { children: [{ key: 'b' }] },
      { key: 'c' },
    ]);
    expect(parseTemplateToTree('a[b.c]')).toEqual([
      { key: 'a' },
      { children: [{ key: 'b' }, { key: 'c' }] },
    ]);
  });

  // @cost ~1ms
  it('maker.create 设置 type/title；makerFactory 暴露 factory', () => {
    const make = create('input', 'f1', '标题');
    expect(make.getRule()).toMatchObject({ type: 'input', title: '标题', field: 'f1' });
    const factory = makerFactory();
    expect(typeof factory.create).toBe('function');
    expect(typeof factory.factory).toBe('function');
  });
});
