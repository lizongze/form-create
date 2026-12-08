/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/extend.js`。
 *
 * 上游自定义的 `_extends` 只是为了老浏览器兜底；这里直接用 `Object.assign`，
 * 行为一致（浅拷贝、后者覆盖前者）。
 */
const _extends = Object.assign;

export default function extend<T extends object>(...args: unknown[]): T {
  // 与上游一致：第一个参数是目标对象，其余依次并入
  return (_extends as (...a: unknown[]) => T).apply(null, args);
}

export function copy<T>(obj: T): T {
  if (typeof obj !== 'object' || obj === null) {
    return obj;
  }
  return (obj instanceof Array ? [...obj] : { ...(obj as object) }) as T;
}
