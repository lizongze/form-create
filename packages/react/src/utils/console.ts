/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/console.js`。
 *
 * 上游把所有告警都加上 `[form-create tip|err]` 前缀，并在能拿到规则时附上 rule JSON。
 * 保留这套格式：移植期的对照依赖同一份输出，改文案会看不出差异。
 */
export interface RuleLike {
  getRule?: () => unknown;
}

export function format(type: string, msg: string, rule?: RuleLike | unknown): string {
  const detail = rule
    ? '\n\nrule: ' + JSON.stringify((rule as RuleLike).getRule ? (rule as RuleLike).getRule!() : rule)
    : '';
  return `[form-create ${type}]: ${msg}${detail}`;
}

export function tip(msg: string, rule?: RuleLike | unknown): void {
  console.warn(format('tip', msg, rule));
}

export function err(msg: string, rule?: RuleLike | unknown): void {
  console.error(format('err', msg, rule));
}

export function logError(e: unknown): void {
  err(e instanceof Error ? e.toString() : String(e));
  console.error(e);
}
