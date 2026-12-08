/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/json.js`。
 *
 * 这块是 `conf` / `fields` 能落库的关键：rule 里的函数（`click`、`parseFunc`、`render`…）
 * 在 `toJson` 时被包成 `[[FORM-CREATE-PREFIX-<源代码>-FORM-CREATE-SUFFIX]]`，
 * `parseJson` 时再还原成函数；`$FN:` / `$EXEC:` / `$GLOBAL:` / `$FNX:` 是四种快捷写法。
 *
 * **移植约束**：前缀/后缀常量、四种快捷写法的判断顺序、`__json` 回填必须一字不差，
 * 否则历史数据里的函数字段会解析失败（静默变成字符串）。
 */
import deepExtend from './deepExtend';
import { err } from './console';
import is from './type';

const PREFIX = '[[FORM-CREATE-PREFIX-';
const SUFFIX = '-FORM-CREATE-SUFFIX]]';

type FnWithMeta = ((...args: any[]) => any) & {
  __json?: string;
  __origin?: any;
  __emit?: boolean;
  __inject?: boolean;
};

export function toJson(obj: unknown, space?: number | string): string {
  return JSON.stringify(
    deepExtend(Array.isArray(obj) ? [] : {}, obj, true),
    function (this: unknown, key: string, val: any) {
      if (val && val._isVue === true) {
        return undefined;
      }
      if (typeof val !== 'function') {
        return val;
      }
      if (val.__json) {
        return val.__json;
      }
      if (val.__origin) {
        val = val.__origin;
      }
      if (val.__emit) {
        return undefined;
      }
      return PREFIX + val + SUFFIX;
    },
    space as any,
  );
}

function makeFn(fn: string): FnWithMeta {
  // eslint-disable-next-line no-new-func
  return new Function('return ' + fn)() as FnWithMeta;
}

export function parseFn(fn: unknown, mode?: boolean): unknown {
  if (fn && is.String(fn) && (fn as string).length > 4) {
    let v = (fn as string).trim();
    let flag = false;
    try {
      if (v.indexOf(SUFFIX) > 0 && v.indexOf(PREFIX) === 0) {
        v = v.replace(SUFFIX, '').replace(PREFIX, '');
        flag = true;
      } else if (v.indexOf('$FN:') === 0) {
        v = v.substring(4);
        flag = true;
      } else if (v.indexOf('$EXEC:') === 0) {
        v = v.substring(6);
        flag = true;
      } else if (v.indexOf('$GLOBAL:') === 0) {
        const name = v.substring(8);
        const globalFn: FnWithMeta = function (this: unknown, ...args: any[]) {
          const callback = args[0].api.getGlobalEvent(name);
          if (callback) {
            return callback.call(this, ...args);
          }
          return undefined;
        };
        globalFn.__json = fn as string;
        globalFn.__inject = true;
        return globalFn;
      } else if (v.indexOf('$FNX:') === 0) {
        const injectFn = makeFn('function($inject){\n' + v.substring(5) + '\n}');
        injectFn.__json = fn as string;
        injectFn.__inject = true;
        return injectFn;
      } else if (!mode && v.indexOf('function ') === 0 && v !== 'function ') {
        flag = true;
      } else if (!mode && v.indexOf('function(') === 0 && v !== 'function(') {
        flag = true;
      }
      if (!flag) {
        return fn;
      }
      let val: FnWithMeta;
      try {
        val = makeFn(v);
      } catch {
        val = makeFn('function ' + v);
      }
      val.__json = fn as string;
      return val;
    } catch (e) {
      err(`解析失败:${v}\n\nerr: ${e}`);
      return undefined;
    }
  }
  return fn;
}

export function parseJson(json: string, mode?: boolean): any {
  return JSON.parse(json, (_k: string, v: unknown) => {
    if (is.Undef(v) || typeof (v as string).indexOf !== 'function') {
      return v;
    }
    return parseFn(v, mode);
  });
}
