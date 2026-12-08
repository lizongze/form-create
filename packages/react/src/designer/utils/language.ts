/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/utils/language.ts`（上游 `language.js`）。
 * 把 `{{$t.xxx}}` 形式的文案变量翻译成当前语言；解析不到时原样返回。
 */
const VAR_RE = /^\{\{\s*\$t\.(.+)\s*\}\}$/;

export function translateVar(text: any, t: any): string {
  if (text == null || text === '') {
    return '';
  }
  const raw = String(text);
  const match = raw.match(VAR_RE);
  if (!match || typeof t !== 'function') {
    return raw;
  }
  const translated = t(match[1]);
  if (translated == null || translated === '') {
    return raw;
  }
  return translated;
}
