/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/type.js`。
 *
 * 上游用 `is.Xxx(v)` 做类型判断（`Xxx` 在运行时动态挂到对象上）。这里保留同一套调用形态，
 * 只是补了类型声明；判断逻辑逐字对齐，包括 `Function` 认 `AsyncFunction`、`Element` 排除普通对象这两处特殊处理。
 */

export interface IsHelper {
  type(arg: unknown, type: string): boolean;
  Undef(v: unknown): boolean;
  Element(arg: unknown): boolean;
  trueArray(data: unknown): boolean;
  Function(v: unknown): boolean;
  getType(v: unknown): string;
  empty(value: unknown): boolean;
  Date(arg: unknown): boolean;
  Object(arg: unknown): boolean;
  String(arg: unknown): boolean;
  Boolean(arg: unknown): boolean;
  Array(arg: unknown): boolean;
  Number(arg: unknown): boolean;
}

const PRIMITIVES = ['Date', 'Object', 'String', 'Boolean', 'Array', 'Number'] as const;

const base = {
  type(arg: unknown, type: string): boolean {
    return Object.prototype.toString.call(arg) === '[object ' + type + ']';
  },
  Undef(v: unknown): boolean {
    return v === undefined || v === null;
  },
  Element(arg: unknown): boolean {
    const value = arg as { nodeType?: number };
    // 上游是 `!is.Object(arg)`，等价于 `!is.type(arg, 'Object')`
    return typeof arg === 'object' && arg !== null && value.nodeType === 1 && !base.type(arg, 'Object');
  },
  trueArray(data: unknown): boolean {
    return Array.isArray(data) && data.length > 0;
  },
  Function(v: unknown): boolean {
    const type = base.getType(v);
    return type === 'Function' || type === 'AsyncFunction';
  },
  getType(v: unknown): string {
    const str = Object.prototype.toString.call(v);
    const matched = /^\[object (.*)\]$/.exec(str);
    return matched ? matched[1] : '';
  },
  empty(value: unknown): boolean {
    if (value === undefined || value === null) {
      return true;
    }
    if (Array.isArray(value) && !value.length) {
      return true;
    }
    return typeof value === 'string' && !value;
  },
};

const is = base as unknown as IsHelper;

PRIMITIVES.forEach((t) => {
  is[t] = (arg: unknown): boolean => is.type(arg, t);
});

export function hasProperty(rule: Record<string, any>, k: string): boolean {
  return Object.prototype.hasOwnProperty.call(rule, k);
}

export default is;
