/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/topromise.js`。
 */
function isPromise<T>(value: unknown): value is Promise<T> {
  return !!value && typeof value === 'object' && typeof (value as Promise<T>).then === 'function';
}

export default function toPromise<T>(value: T | Promise<T>): Promise<T> {
  if (isPromise<T>(value)) {
    return value;
  }
  return Promise.resolve(value as T);
}
