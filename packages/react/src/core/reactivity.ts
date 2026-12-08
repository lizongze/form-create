/**
 * 响应式适配层（MobX → 上游 Vue 语义）。
 *
 * 上游 core 的 `frame`、`handler`、`render` 大量使用 Vue 的 `reactive / ref / computed / watch / nextTick`。
 * 本模块把 MobX 收敛成**同名同语义**的薄适配，使上游代码可以逐行转译，同时把"响应式实现"这件事
 * 交给成熟库（2026-12-07 决策：用 MobX 替代计划 D1-b 的自研内核，见库层计划 §7 D1）。
 *
 * 映射关系：
 * | 上游（Vue） | 本模块 | MobX |
 * | --- | --- | --- |
 * | `reactive(obj)` | `reactive(obj)` | `observableDeep` |
 * | `ref(v)` / `.value` | `ref(v)` / `.value` | 深 observable 的 `{value}` 容器 |
 * | `toRef / toRefs` | 同签名 | 读写落到 observable 对象 |
 * | `computed(fn)` / `.value` | 同签名 | `computed(fn).get()` |
 * | `watch(src, cb, {deep, immediate, flush})` | 同签名 | `reaction` + `toJS`/`compareStructural` |
 * | `effect(fn)` | 同签名 | `autorun` |
 * | `nextTick(fn)` | 同签名 | 微任务（MobX 自身也是微任务批处理） |
 * | `markRaw(v)` | 顶层不代理（WeakSet） | —— |
 *
 * 已知差异（都写在下面各自的注释里）：
 * - `markRaw` 只保证"顶层不转 observable"；MobX 对 `reactive()` 容器会深转换嵌套普通对象，
 *   所以**不要把需要保持原始的实例（fc/ctx/DOM）放进 reactive 容器**（我们的调用点没有这么做）；
 * - `watch` 对"对象源"用 `toJS + compareStructural` 判断变化，深变更能触发，但会做一次深拷贝；
 * - `flush: 'sync'` 通过 `scheduler` 立即执行，其余走 MobX 默认的微任务批处理。
 */
import {
  autorun,
  compareStructural,
  computed as mobxComputed,
  configure,
  isObservable,
  observable,
  reaction,
  toJS,
} from 'mobx';

/**
 * 上游代码是"组件外直接改状态"的写法（`fapi.setValue`、`rule.value = ...`），没有 action 包裹。
 * MobX 默认 `enforceActions: 'observed'` 会在 dev 下对这类写操作告警；本模块是库，不应要求调用方
 * 改写成 action，故在此统一关闭告警。其它 `computedRequiresReaction` 之类的提示也一并关掉，
 * 避免业务控制台被库的告警淹没。
 */
configure({
  enforceActions: 'never',
  computedRequiresReaction: false,
  reactionRequiresObservable: false,
  observableRequiresReaction: false,
});

export type StopHandle = () => void;

export type Ref<T = any> = { readonly __v_isRef: true; value: T };
export type Computed<T = any> = Ref<T>;

const IS_REF = '__v_isRef';
const rawSet = new WeakSet<object>();

export function isReactive(value: unknown): boolean {
  return isObservable(value);
}

export function isRef(value: unknown): value is Ref {
  return !!value && typeof value === 'object' && (value as any)[IS_REF] === true;
}

/**
 * 顶层"不要被代理"的标记。
 * 注意：MobX 会把 `reactive()` 容器里的普通对象递归转换为 observable，
 * 因此本函数只对"直接传给 reactive() 的对象"生效；不要把 fc/ctx 塞进 reactive 容器。
 */
export function markRaw<T>(value: T): T {
  if (value && typeof value === 'object') {
    rawSet.add(value as object);
  }
  return value;
}

function isPlainTarget(value: unknown): value is object {
  if (!value || typeof value !== 'object') return false;
  if (rawSet.has(value as object) || isObservable(value)) return false;
  if (value instanceof Date || value instanceof RegExp || value instanceof Promise) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === Array.prototype || proto === null;
}

export function reactive<T extends object>(target: T): T {
  if (!isPlainTarget(target)) {
    return target;
  }
  return observable(target as object) as T;
}

export function ref<T>(value: T): Ref<T> {
  const box = observable({ value }) as { value: T };
  return {
    [IS_REF]: true,
    get value(): T {
      return box.value;
    },
    set value(next: T) {
      box.value = next;
    },
  } as Ref<T>;
}

export function toRef<T extends object, K extends keyof T>(obj: T, key: K): Ref<T[K]> {
  return {
    [IS_REF]: true,
    get value() {
      return (obj as any)[key];
    },
    set value(v: T[K]) {
      (obj as any)[key] = v;
    },
  } as unknown as Ref<T[K]>;
}

export function toRefs<T extends object>(obj: T): { [K in keyof T]: Ref<T[K]> } {
  const result = {} as { [K in keyof T]: Ref<T[K]> };
  Object.keys(obj).forEach((k) => {
    result[k as keyof T] = toRef(obj, k as keyof T);
  });
  return result;
}

export function computed<T>(getter: () => T): Computed<T> {
  // `keepAlive: true` 让 MobX 的 computed 即使"当前无人观察"也缓存结果并保留依赖，
  // 对齐 Vue computed 的"惰性 + 缓存 + 依赖变化后失效"（默认 MobX computed 未被观察时每次 get 都重算）。
  const value = mobxComputed(getter, { keepAlive: true });
  return {
    [IS_REF]: true,
    get value(): T {
      return value.get();
    },
  } as Computed<T>;
}

export interface WatchOptions {
  deep?: boolean;
  immediate?: boolean;
  flush?: 'pre' | 'post' | 'sync';
}

export function watch<T>(
  source: Ref<T> | (() => T) | object,
  cb: (value: T, oldValue: T | undefined) => void,
  options: WatchOptions = {},
): StopHandle {
  const objectSource = !isRef(source) && typeof source !== 'function';
  const track: () => any = isRef(source)
    ? () => (source as Ref<T>).value
    : typeof source === 'function'
      ? (source as () => T)
      : () => toJS(source as object);

  // Vue 的 watch 默认在微任务里批处理；MobX 在 action 之外是同步刷新 reaction，
  // 这里用自建 scheduler 把非 sync 的情况压到微任务，保持上游"同一轮多次改动只回调一次"。
  const pending = new Set<() => void>();
  let queued = false;
  const microScheduler = (run: () => void) => {
    pending.add(run);
    if (queued) return;
    queued = true;
    Promise.resolve().then(() => {
      queued = false;
      const jobs = [...pending];
      pending.clear();
      jobs.forEach((job) => job());
    });
  };

  const reactionOptions: Record<string, any> = {
    // 初值回调由下面手工触发，避免和 scheduler 的顺序纠缠
    fireImmediately: false,
    scheduler: options.flush === 'sync' ? (run: () => void) => run() : microScheduler,
  };
  if (objectSource) {
    // 对象源：深比较，保证"嵌套字段变了"也能触发（MobX 默认按引用相等）
    reactionOptions.equals = compareStructural;
  }

  const dispose = reaction(
    track,
    (value: any, previous: any) => {
      cb(value as T, previous as T | undefined);
    },
    reactionOptions,
  );

  if (options.immediate) {
    cb(track() as T, undefined);
  }

  return () => dispose();
}

export function effect(fn: () => void): StopHandle {
  return autorun(fn);
}

const tickQueue: Array<() => void> = [];
let tickQueued = false;

export function nextTick(fn?: () => void): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tickQueue.push(() => {
      try {
        fn && fn();
        resolve();
      } catch (e) {
        reject(e);
      }
    });
    if (!tickQueued) {
      tickQueued = true;
      Promise.resolve().then(() => {
        tickQueued = false;
        const jobs = tickQueue.splice(0, tickQueue.length);
        jobs.forEach((job) => job());
      });
    }
  });
}
