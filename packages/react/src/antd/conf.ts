/**
 * 数据契约编解码（对应 `doc/technical/表单设计器移植计划.md` §4.1 与源 `helpers.ts:25-81`）。
 *
 * 后端 `bpm_form` 两列：
 * - `conf: string`        —— form-create `option` 的 JSON 字符串；
 * - `fields: string[]`    —— 每个顶层 rule 单独序列化成一个 JSON 字符串。
 *
 * 源实现就是三个动作：
 * ```ts
 * encodeConf   = toJson(designer.getOption())
 * encodeFields = getRule().map(toJson)
 * setConfAndFields = setOption(decodeConf(conf)) + setRule(decodeFields(fields))
 * ```
 * 本文件把这三个动作收敛成 4 个纯函数（`parseJson`/`toJson` 来自核心，已内置
 * `[[FORM-CREATE-PREFIX-…]]` 函数序列化、`$FN:`/`$EXEC:` 等快捷方式）。
 *
 * 不变量（§4.3，测试守）：
 * - I1 未知键透传：不认识的键原样保留；
 * - I2 只写已知键：encode 不新增源实现不会产生的键、不改键名（`$required`/`modelField` 等）；
 * - I3 往返等价：`decode(encode(x))` 深比较相等，数组顺序保持。
 */
import { parseJson, toJson } from '../utils/json';
import { pruneEmptyLabelCol } from '../core/frame/util';

export interface FormDataPayload {
  conf: string;
  fields: string[];
}

/** `conf` → option 对象（空串/非法 JSON 归一为 `{}`） */
export function decodeConf(conf?: string | null): Record<string, any> {
  if (!conf) return {};
  const value = parseJson(conf);
  return value && typeof value === 'object' ? value : {};
}

/** `fields` → rule 数组（逐项解码，保持顺序；非法项丢弃） */
export function decodeFields(fields?: Array<string | Record<string, any>> | null): any[] {
  if (!fields) return [];
  return fields
    .map((field) => (typeof field === 'string' ? parseJson(field) : field))
    .filter((field) => field != null)
    // 归一化：清掉空的 wrap.labelCol（历史数据里常有 `style: {}`），否则它会覆盖表单级 labelCol，
    // 运行时标签宽度与预览/画布不一致（典型是「表单项」容器内的子字段）。原地整理解码结果。
    .map((field) => pruneEmptyLabelCol(field));
}

/** option 对象 → `conf` 字符串 */
export function encodeConf(option: any): string {
  return toJson(option || {});
}

/** rule 数组 → `fields` 字符串数组（保持顺序） */
export function encodeFields(rules: any[]): string[] {
  return (rules || []).map((rule) => toJson(rule));
}

/** `conf + fields` → `{ rule, option }`，渲染器的入参形态 */
export function parseFormData(payload?: Partial<FormDataPayload> | null): {
  rule: any[];
  option: Record<string, any>;
} {
  return {
    rule: decodeFields(payload && payload.fields),
    option: decodeConf(payload && payload.conf),
  };
}

/** `{ rule, option }` → `conf + fields`，保存到后端的形态 */
export function buildFormData(rule: any[], option: any): FormDataPayload {
  return {
    conf: encodeConf(option),
    fields: encodeFields(rule),
  };
}
