import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  $del,
  $set,
  copy,
  debounce,
  deepCopy,
  deepExtend,
  deepSet,
  err,
  extend,
  format,
  functionalMerge,
  getSlot,
  hasProperty,
  is,
  mergeProps,
  Mitt,
  normalMerge,
  parseJson,
  tip,
  toArray,
  toCase,
  toDate,
  toLine,
  toPromise,
  toString,
  toArrayMerge,
  toJson,
  uniqueId,
  upper,
  lower,
} from '../index';

describe('form-create/utils 转译（上游 @form-create/utils v3.3.6）', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // @cost ~1ms
  it('deepSet 沿路径建对象并写入叶子', () => {
    const data: Record<string, any> = {};
    deepSet(data, 'a.b.c', 1);
    expect(data).toEqual({ a: { b: { c: 1 } } });
  });

  // @cost ~1ms
  it('deepSet 覆盖已有中间节点里的值而不重建对象', () => {
    const data: Record<string, any> = { a: { b: { keep: true } } };
    deepSet(data, 'a.b.c', 2);
    expect(data.a.b).toEqual({ keep: true, c: 2 });
  });

  // @cost ~1ms
  it('deepExtend 普通深合并：对象递归、数组元素覆盖且保持引用', () => {
    const target: any = { list: [1, 2], nested: { x: 1 } };
    const origin: any = { list: [0], nested: { y: 2 } };
    const result = deepExtend(origin, target);
    expect(result.nested).toEqual({ x: 1, y: 2 });
    expect(result.list).toEqual([1, 2]);
  });

  // @cost ~1ms
  it('deepExtend 在 mode 下对带 _clone 的规则对象取 getRule()', () => {
    const rule = {
      _clone: () => ({ type: 'input' }),
      getRule: () => ({ type: 'input', field: 'f1' }),
    };
    const origin: any = {};
    deepExtend(origin, { rule }, true);
    expect(origin.rule).toEqual({ type: 'input', field: 'f1' });
  });

  // @cost ~1ms
  it('deepExtend 在 mode 下过滤数组里的 __ctrl 占位项', () => {
    const list = [{ a: 1 }, { __ctrl: true }, { b: 2 }];
    expect(deepExtend([], list, true)).toEqual([{ a: 1 }, { b: 2 }]);
  });

  // @cost ~1ms
  it('deepCopy 产出互不影响的副本', () => {
    const source = { a: { b: [1, 2] } };
    const cloned = deepCopy(source);
    cloned.a.b.push(3);
    expect(source.a.b).toEqual([1, 2]);
  });

  // @cost ~1ms
  it('extend 浅合并、copy 只做首层复制', () => {
    const merged = extend<{ a: number; b?: number }>({ a: 1 }, { b: 2 });
    expect(merged).toEqual({ a: 1, b: 2 });
    const source = { list: [1] };
    const cloned = copy(source);
    expect(cloned.list).toBe(source.list);
  });

  // @cost ~2ms
  it('toJson 把函数包成 FORM-CREATE 前后缀', () => {
    const json = toJson({ fn: function (a: number) { return a + 1; } });
    expect(json).toContain('[[FORM-CREATE-PREFIX-');
    expect(json).toContain('-FORM-CREATE-SUFFIX]]');
  });

  // @cost ~2ms
  it('toJson 丢弃 __emit 函数与 _isVue 标记的对象', () => {
    const emitFn: any = () => 1;
    emitFn.__emit = true;
    const json = toJson({ a: 1, fn: emitFn, vm: { _isVue: true } });
    expect(JSON.parse(json)).toEqual({ a: 1 });
  });

  // @cost ~2ms
  it('parseJson 把 function 字符串还原成可调用函数', () => {
    const parsed = parseJson('{"fn":"function (a){return a * 2}"}');
    expect(parsed.fn(3)).toBe(6);
  });

  // @cost ~2ms
  it('parseJson 支持 $FN: 快捷前缀', () => {
    const parsed = parseJson('{"fn":"$FN:function(){return 7}"}');
    expect(parsed.fn()).toBe(7);
  });

  // @cost ~2ms
  it('parseJson 支持 $FNX: 注入式写法，调用时第一个参数是 $inject', () => {
    const parsed = parseJson('{"fn":"$FNX:const a = $inject.args[0]; return a + 1;"}');
    expect(parsed.fn({ args: [1] })).toBe(2);
    expect(parsed.fn.__inject).toBe(true);
  });

  // @cost ~2ms
  it('parseJson 支持 $GLOBAL: 走 api.getGlobalEvent 取事件实现', () => {
    const parsed = parseJson('{"fn":"$GLOBAL:onSubmit"}');
    const called: any[] = [];
    const api = {
      getGlobalEvent: (name: string) => (...args: any[]) => {
        called.push([name, args[0]]);
      },
    };
    // 上游调用约定：第一个参数是注入对象，`api` 从注入对象上取
    const inject = { api, args: [] };
    parsed.fn(inject);
    expect(called).toEqual([['onSubmit', inject]]);
  });

  // @cost ~2ms
  it('toJson → parseJson 往返后函数依旧可调用（rule 落库核心契约）', () => {
    const rule = {
      type: 'input',
      field: 'f1',
      validate: [(v: unknown) => !!v],
    };
    const restored = parseJson(toJson({ field: rule }));
    expect(restored.field.validate[0](1)).toBe(true);
    expect(restored.field.validate[0](0)).toBe(false);
  });

  // @cost ~1ms
  it('toCase 把 a-input 这类标签名转成 aInput', () => {
    expect(toCase('a-input')).toBe('aInput');
    expect(toCase('a-range-picker')).toBe('aRangePicker');
    expect(lower('FcDesigner')).toBe('fcDesigner');
  });

  // @cost ~1ms
  it('toLine 把驼峰样式键转成 CSS 属性名，upper 转回首字母大写', () => {
    expect(toLine('labelWidth')).toBe('label-width');
    expect(toLine('WebkitMask')).toBe('webkit-mask');
    expect(upper('fcDesigner')).toBe('FcDesigner');
  });

  // @cost ~1ms
  it('toArray 把 null / undefined / 空串当空数组', () => {
    expect(toArray(undefined)).toEqual([]);
    expect(toArray(null)).toEqual([]);
    expect(toArray('')).toEqual([]);
    expect(toArray(0)).toEqual([0]);
    expect(toArray([1, 2])).toEqual([1, 2]);
  });

  // @cost ~1ms
  it('toString 对象用两空格缩进 JSON，空值输出空串', () => {
    expect(toString(null)).toBe('');
    expect(toString({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(toString(3)).toBe('3');
  });

  // @cost ~1ms
  it('toPromise 把同步值包成 Promise，已是 Promise 的原样返回', async () => {
    await expect(toPromise(1)).resolves.toBe(1);
    const p = Promise.resolve(2);
    expect(toPromise(p)).toBe(p);
  });

  // @cost ~1ms
  it('toDate 合法时间戳转 Date，非法值原样返回', () => {
    const date = new Date('2026-01-01T00:00:00Z');
    expect(toDate(date)).toBe(date);
    expect(toDate('not-a-date')).toBe('not-a-date');
  });

  // @cost ~1ms
  it('is 的六种基础类型判断与 empty/trueArray/Function 语义一致', () => {
    expect(is.Object({})).toBe(true);
    expect(is.Array([])).toBe(true);
    expect(is.String('x')).toBe(true);
    expect(is.Number(1)).toBe(true);
    expect(is.Boolean(false)).toBe(true);
    expect(is.Date(new Date())).toBe(true);
    expect(is.Function(async () => 1)).toBe(true);
    expect(is.empty('')).toBe(true);
    expect(is.empty([])).toBe(true);
    expect(is.empty(0)).toBe(false);
    expect(is.trueArray([1])).toBe(true);
    expect(is.trueArray([])).toBe(false);
    expect(is.Undef(null)).toBe(true);
  });

  // @cost ~1ms
  it('hasProperty 只认自有属性', () => {
    expect(hasProperty({ a: 1 }, 'a')).toBe(true);
    expect(hasProperty({}, 'toString')).toBe(false);
  });

  // @cost ~2ms
  it('uniqueId 以 F 开头、c 结尾，且连续调用不重复', () => {
    const first = uniqueId();
    const second = uniqueId();
    expect(first).toMatch(/^F.{2,}c$/);
    expect(first).not.toBe(second);
  });

  // @cost ~1ms
  it('Mitt 支持 on/emit、once 只触发一次、通配处理与 off 解绑', () => {
    const bus = Mitt();
    const seen: any[] = [];
    const wildcard: any[] = [];
    const onceFn = vi.fn();
    bus.$on('change', (v: unknown) => seen.push(v));
    bus.$once('change', onceFn);
    bus.$on('*', (type: string, args: any[]) => wildcard.push([type, args]));
    bus.$emit('change', 1);
    bus.$emit('change', 2);
    expect(seen).toEqual([1, 2]);
    expect(onceFn).toHaveBeenCalledTimes(1);
    expect(wildcard).toEqual([
      ['change', [1]],
      ['change', [2]],
    ]);
    const offFn = vi.fn();
    bus.$on('x', offFn);
    bus.$off('x', offFn);
    bus.$emit('x');
    expect(offFn).not.toHaveBeenCalled();
  });

  // @cost ~1ms
  it('mergeProps 的 normal/array/functional 三类合并语义', () => {
    const merged = mergeProps([
      { props: { a: 1 }, class: 'c1', on: { change: () => 1 } },
      { props: { b: 2 }, class: ['c2'], on: { change: [() => 2] } },
    ]);
    expect(merged.props).toEqual({ a: 1, b: 2 });
    expect(merged.class).toEqual(['c1', 'c2']);
    expect(merged.on.change).toHaveLength(2);
    expect(normalMerge).toEqual(['props']);
    expect(toArrayMerge).toContain('style');
    expect(functionalMerge).toContain('hook');
  });

  // @cost ~1ms
  it('mergeProps 对不同键后者覆盖前者', () => {
    expect(mergeProps([{ title: 'a' }, { title: 'b' }]).title).toBe('b');
  });

  // @cost ~1ms
  it('getSlot 按 exclude 过滤插槽名', () => {
    const slots = { default: 1, header: 2 };
    expect(getSlot(slots)).toEqual(slots);
    expect(getSlot(slots, ['default'])).toEqual({ header: 2 });
  });

  // @cost ~30ms
  it('debounce 只在静默 wait 后执行最后一次', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const debounced = debounce(fn, 100);
    debounced(1);
    debounced(2);
    vi.advanceTimersByTime(99);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith(2);
  });

  // @cost ~1ms
  it('$set / $del 直接改写与删除键', () => {
    const obj: Record<string, number> = {};
    $set(obj, 'a', 1);
    expect(obj.a).toBe(1);
    $del(obj, 'a');
    expect('a' in obj).toBe(false);
  });

  // @cost ~1ms
  it('format 带 [form-create type] 前缀，并在有 rule 时附上 rule JSON', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(format('tip', 'hi')).toBe('[form-create tip]: hi');
    const withRule = format('err', 'bad', { getRule: () => ({ type: 'input' }) });
    expect(withRule).toContain('rule: {"type":"input"}');
    tip('t');
    err('e');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledTimes(1);
  });
});
