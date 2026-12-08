/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/tostring.js`。
 *
 * 对象用两空格缩进的 JSON 输出；`null/undefined` 输出空串。
 */
export default function toString(val: unknown): string {
  if (val == null) {
    return '';
  }
  return typeof val === 'object' ? JSON.stringify(val, null, 2) : String(val);
}
