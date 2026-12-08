/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/deepextend.js`。
 *
 * 这是上游最"有性格"的函数，四件事必须逐字保留：
 * 1. `mode === undefined` 时普通深合并（数组直接覆盖到原数组上，保持引用）；
 * 2. `mode !== undefined` 时对"规则对象"（带 `_clone`）走 `getRule()` 或 `_clone()`；
 * 3. 复制函数上的 `__json` / `__origin`（函数序列化用）；
 * 4. 结尾过滤数组里的 `__ctrl` 占位项（被删除字段留下的标记）。
 */
import { $set } from './modify';
import is from './type';

export default function deepExtend(origin: any, target: any = {}, mode?: boolean): any {
  let isArr = false;
  for (const key in target) {
    if (Object.prototype.hasOwnProperty.call(target, key)) {
      let clone = target[key];
      if ((isArr = Array.isArray(clone)) || is.Object(clone)) {
        const nst = origin[key] === undefined;
        if (isArr) {
          isArr = false;
          nst && $set(origin, key, []);
        } else if (clone._clone && mode !== undefined) {
          if (mode) {
            clone = clone.getRule();
            nst && $set(origin, key, {});
          } else {
            $set(origin, key, clone._clone());
            continue;
          }
        } else {
          nst && $set(origin, key, {});
        }
        origin[key] = deepExtend(origin[key], clone, mode);
      } else {
        $set(origin, key, clone);
        if (!is.Undef(clone)) {
          if (!is.Undef(clone.__json)) {
            origin[key].__json = clone.__json;
          }
          if (!is.Undef(clone.__origin)) {
            origin[key].__origin = clone.__origin;
          }
        }
      }
    }
  }
  return mode !== undefined && Array.isArray(origin) ? origin.filter((v: any) => !v || !v.__ctrl) : origin;
}

export function deepCopy<T>(value: T): T {
  return deepExtend({}, { value }).value;
}

export function deepExtendArgs<T>(origin: T, ...lst: any[]): T {
  lst.forEach((target) => {
    origin = deepExtend(origin, target);
  });
  return origin;
}
