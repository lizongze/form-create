import { describe, expect, it, vi } from 'vitest';

import {
  computed,
  effect,
  isReactive,
  isRef,
  markRaw,
  nextTick,
  reactive,
  ref,
  toRef,
  toRefs,
  watch,
} from './reactivity';

/** 等 MobX 的微任务批处理跑完 */
const flushMicro = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('core/reactivity（MobX 适配层，替代 Vue 响应式语义）', () => {
  // @cost ~1ms
  it('reactive 读写成代理，嵌套对象也被代理', () => {
    const state = reactive({ a: 1, nested: { b: 2 } });
    expect(isReactive(state)).toBe(true);
    expect(isReactive(state.nested)).toBe(true);
    state.a = 3;
    expect(state.a).toBe(3);
    state.nested.b = 4;
    expect(state.nested.b).toBe(4);
  });

  // @cost ~1ms
  it('reactive 的 delete 与数组 push 都能被观察到', async () => {
    const state = reactive<{ list: number[]; extra?: number }>({ list: [1] });
    const seen: number[] = [];
    watch(
      () => state.list.length,
      (v) => seen.push(v),
      { flush: 'sync' },
    );
    state.list.push(2);
    expect(seen).toEqual([2]);
    state.extra = 1;
    delete state.extra;
    expect('extra' in state).toBe(false);
  });

  // @cost ~1ms
  it('markRaw 只保证顶层不被代理；直接 reactive(markRaw(x)) 返回原对象', () => {
    const raw = { a: 1 };
    markRaw(raw);
    expect(reactive(raw)).toBe(raw);
    expect(isReactive(reactive(raw))).toBe(false);
  });

  // @cost ~1ms
  it('ref / toRef / toRefs 读写互通', () => {
    const unit = ref(1);
    expect(isRef(unit)).toBe(true);
    unit.value = 2;
    expect(unit.value).toBe(2);

    const state = reactive({ a: 1, b: 2 });
    const a = toRef(state, 'a');
    a.value = 9;
    expect(state.a).toBe(9);
    const refs = toRefs(state);
    expect(refs.b.value).toBe(2);
  });

  // @cost ~1ms
  it('ref 触发 watch，且变化后 .value 立即是新的', async () => {
    const unit = ref({ n: 1 });
    const seen: number[] = [];
    watch(
      () => unit.value.n,
      (v) => seen.push(v),
    );
    unit.value = { n: 2 };
    expect(unit.value.n).toBe(2);
    await flushMicro();
    expect(seen).toEqual([2]);
  });

  // @cost ~1ms
  it('computed 惰性求值 + 缓存 + 依赖变化后失效', () => {
    const state = reactive({ a: 1 });
    const spy = vi.fn(() => state.a * 2);
    const doubled = computed(spy);
    expect(spy).not.toHaveBeenCalled();
    expect(doubled.value).toBe(2);
    expect(doubled.value).toBe(2);
    expect(spy).toHaveBeenCalledTimes(1);
    state.a = 2;
    expect(doubled.value).toBe(4);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  // @cost ~1ms
  it('watch 默认批处理：同一轮多次改动只回调一次', async () => {
    const state = reactive({ a: 0 });
    const calls: number[] = [];
    watch(
      () => state.a,
      (v) => calls.push(v),
    );
    state.a = 1;
    state.a = 2;
    expect(calls).toEqual([]);
    await flushMicro();
    expect(calls).toEqual([2]);
  });

  // @cost ~1ms
  it("watch flush:'sync' 同步回调，并带旧值", () => {
    const state = reactive({ a: 0 });
    const pairs: Array<[number, number | undefined]> = [];
    watch(
      () => state.a,
      (v, old) => pairs.push([v, old]),
      { flush: 'sync' },
    );
    state.a = 1;
    state.a = 2;
    expect(pairs).toEqual([
      [1, 0],
      [2, 1],
    ]);
  });

  // @cost ~1ms
  it('watch 支持 immediate，并能在 stop 后不再触发', async () => {
    const state = reactive({ a: 0 });
    const calls: number[] = [];
    const stop = watch(
      () => state.a,
      (v) => calls.push(v),
      { immediate: true },
    );
    expect(calls).toEqual([0]);
    state.a = 1;
    await flushMicro();
    expect(calls).toEqual([0, 1]);
    stop();
    state.a = 2;
    await flushMicro();
    expect(calls).toEqual([0, 1]);
  });

  // @cost ~2ms
  it('watch 传 ref 与传 reactive 对象（深监听）均可', async () => {
    const unit = ref(1);
    const unitCalls: number[] = [];
    watch(unit, (v) => unitCalls.push(v));
    unit.value = 2;
    await flushMicro();
    expect(unitCalls).toEqual([2]);

    const state = reactive({ nested: { a: 1 } });
    const deepCalls: number[] = [];
    watch(state, () => deepCalls.push(1), { deep: true });
    state.nested.a = 5;
    await flushMicro();
    expect(deepCalls).toHaveLength(1);
  });

  // @cost ~1ms
  it('nextTick 在微任务后执行回调，回调异常会 reject', async () => {
    const order: string[] = [];
    const p = nextTick(() => order.push('tick'));
    order.push('sync');
    await p;
    expect(order).toEqual(['sync', 'tick']);
    await expect(
      nextTick(() => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
  });

  // @cost ~1ms
  it('effect 首次立即执行，并在依赖变化后重跑、stop 后停止', async () => {
    const state = reactive({ a: 0 });
    const seen: number[] = [];
    const stop = effect(() => seen.push(state.a));
    expect(seen).toEqual([0]);
    state.a = 1;
    await flushMicro();
    expect(seen).toEqual([0, 1]);
    stop();
    state.a = 2;
    await flushMicro();
    expect(seen).toEqual([0, 1]);
  });
});
