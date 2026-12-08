/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/modify.js`。
 *
 * 上游用 `$set/$del` 统一"修改对象"这个动作（早期版本服务于 Vue2 的响应式限制）。
 * React 版不再需要响应式改写，但保留这一层可以让上层转译代码逐行对齐、后续跟版容易。
 */
export function $set(target: Record<string | number, any>, field: string | number, value: any): void {
  target[field] = value;
}

export function $del(target: Record<string | number, any>, field: string | number): void {
  delete target[field];
}
