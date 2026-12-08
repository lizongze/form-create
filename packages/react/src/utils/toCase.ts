/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/tocase.js`。
 *
 * `toCase('a-input') === 'aInput'`：Ant Design Vue 的 `a-xxx` 标签名 → 组件名。
 * `lower` 只把首字母转小写（`FcDesigner` → `fcDesigner`）。
 */
export default function toCase(str: string): string {
  const to = str.replace(/(-[a-z])/g, (v) => v.replace('-', '').toLocaleUpperCase());
  return lower(to);
}

export function lower(str: string): string {
  return str.replace(str[0], str[0].toLowerCase());
}
