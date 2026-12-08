/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/mergeprops.js`。
 *
 * 三类键的合并语义必须一致：
 * - `normal`（`props` 及 opt.normal）：浅合并对象；
 * - `array`（`class/style/directives` 及 opt.array）：拼数组，保持先后顺序；
 * - `functional`（`on/hook` 及 opt.functional）：同名事件串成数组（多个处理器依次执行）。
 * 其余键后者直接覆盖。
 *
 * 注：上游 `key === 'hook'` 那一支在默认配置下不可达（`hook` 已列在 `functionalMerge`），
 * 移植期保留它，避免与上游 diff 时产生噪音。
 */
export const normalMerge = ['props'];
export const toArrayMerge = ['class', 'style', 'directives'];
export const functionalMerge = ['on', 'hook'];

export interface MergeOptions {
  normal?: string[];
  array?: string[];
  functional?: string[];
  props?: string[];
}

const mergeFn = (fn1?: (...args: any[]) => void, fn2?: (...args: any[]) => void) =>
  function (this: unknown, ...args: any[]) {
    fn1 && fn1.apply(this, args);
    fn2 && fn2.apply(this, args);
  };

export default function mergeProps(
  objects: Record<string, any>[],
  initial: Record<string, any> = {},
  opt: MergeOptions = {},
): Record<string, any> {
  const _normalMerge = [...normalMerge, ...(opt.normal || [])];
  const _toArrayMerge = [...toArrayMerge, ...(opt.array || [])];
  const _functionalMerge = [...functionalMerge, ...(opt.functional || [])];
  const propsMerge = opt.props || [];

  return objects.reduce<Record<string, any>>((a, b) => {
    for (const key in b) {
      if (a[key]) {
        if (propsMerge.indexOf(key) > -1) {
          a[key] = mergeProps([b[key]], a[key]);
        } else if (_normalMerge.indexOf(key) > -1) {
          a[key] = { ...a[key], ...b[key] };
        } else if (_toArrayMerge.indexOf(key) > -1) {
          const arrA = a[key] instanceof Array ? a[key] : [a[key]];
          const arrB = b[key] instanceof Array ? b[key] : [b[key]];
          a[key] = [...arrA, ...arrB];
        } else if (_functionalMerge.indexOf(key) > -1) {
          for (const event in b[key]) {
            if (a[key][event]) {
              const arrA = a[key][event] instanceof Array ? a[key][event] : [a[key][event]];
              const arrB = b[key][event] instanceof Array ? b[key][event] : [b[key][event]];
              a[key][event] = [...arrA, ...arrB];
            } else {
              a[key][event] = b[key][event];
            }
          }
        } else if (key === 'hook') {
          for (const hook in b[key]) {
            if (a[key][hook]) {
              a[key][hook] = mergeFn(a[key][hook], b[key][hook]);
            } else {
              a[key][hook] = b[key][hook];
            }
          }
        } else {
          a[key] = b[key];
        }
      } else {
        if (
          _normalMerge.indexOf(key) > -1 ||
          _functionalMerge.indexOf(key) > -1 ||
          propsMerge.indexOf(key) > -1
        ) {
          a[key] = { ...b[key] };
        } else if (_toArrayMerge.indexOf(key) > -1) {
          a[key] =
            b[key] instanceof Array ? [...b[key]] : typeof b[key] === 'object' ? { ...b[key] } : b[key];
        } else {
          a[key] = b[key];
        }
      }
    }
    return a;
  }, initial);
}
