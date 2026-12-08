/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/toline.js`。
 *
 * `toLine('labelWidth') === 'label-width'`：样式键（驼峰）→ CSS 属性名。
 * `upper` 是反向的首字母大写，`toCase` 里的 `lower` 与它成对。
 */
export default function toLine(name: string): string {
  let line = name.replace(/([A-Z])/g, '-$1').toLocaleLowerCase();
  if (line.indexOf('-') === 0) {
    line = line.slice(1);
  }
  return line;
}

export function upper(str: string): string {
  return str.replace(str[0], str[0].toLocaleUpperCase());
}
