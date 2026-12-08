/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/debounce.js`。
 *
 * 语义逐字保留：每次调用重置计时器，只有静默 `wait` 毫秒后才执行最后一次。
 * 注意上游没有 `flush/cancel`，调用方（`formCreate.js` 的四个 `emit$*`）依赖这一点。
 */
export default function debounce<T extends (...args: any[]) => void>(fn: T, wait?: number): T {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return function (this: unknown, ...arg: any[]) {
    if (timeout !== null) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(() => fn.call(this, ...arg), wait);
  } as T;
}
