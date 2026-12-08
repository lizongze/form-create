/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/toarray.js`。
 *
 * `null / undefined / ''` 一律当空数组——上游 `getGroupInject` 取子表单时依赖这个边界。
 */
export default function toArray<T>(value: T | T[]): T[] {
  if (Array.isArray(value)) {
    return value;
  }
  return [null, undefined, ''].indexOf(value as unknown as string) > -1 ? [] : ([value] as T[]);
}
