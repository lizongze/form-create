/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/frame/util.js`。
 *
 * 这是规则模型与条件引擎的公共工具集，被 frame / handler / render / factory 全部依赖，
 * 因此逐函数对齐、不合并、不"优化"：
 * - `copyRule/copyRules/mergeRule`：rule 的复制与合并（`arrayAttrs` 拼数组、`normalAttrs` 浅合并）；
 * - `condition`：26 个联动条件运算符（含日期区间、周期），语义必须与上游一致；
 * - `makeSlotBag`：把子规则装进具名插槽的"袋子"，React 版用来生成 `children` 渲染函数；
 * - `toProps`：rule → 组件 props（`on` 转 `onXxx`、驼峰转换、key/ref/class/style 透传）。
 *
 * **与上游的唯一差异**：`makeSlotBag().mergeBag()` 里判断"单个 vnode"用的是
 * `React.isValidElement`（上游是 Vue 的 `isVNode`）。语义相同：都表示"这是一个可直接渲染的节点"。
 */
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import isoWeek from 'dayjs/plugin/isoWeek';
import quarterOfYear from 'dayjs/plugin/quarterOfYear';
import { isValidElement } from 'react';

import { deepExtend, is, logError, mergeProps, toCase, upper } from '../../utils';
import { arrayAttrs, normalAttrs } from './attrs';

dayjs.extend(customParseFormat);
dayjs.extend(isoWeek);
dayjs.extend(quarterOfYear);

export { parseFn, parseJson, toJson } from '../../utils/json';
export { dayjs };

export function enumerable(value: unknown, writable?: boolean) {
  return {
    value,
    enumerable: false,
    configurable: false,
    writable: !!writable,
  };
}

export function copyRule(rule: any, mode?: boolean): any {
  return copyRules([rule], mode || false)[0];
}

export function copyRules(rules: any[], mode?: boolean): any[] {
  return deepExtend([], [...rules], mode || false);
}

// 保持同一个引用，mergeProps 才能按 opt 命中分类缓存；
// arrayAttrs / normalAttrs 由 exportAttrs 原地追加，数组引用本身不会变
const ruleMergeOpt = { array: arrayAttrs, normal: normalAttrs };

export function mergeRule(rule: any, merge: any): any {
  mergeProps(Array.isArray(merge) ? merge : [merge], rule, ruleMergeOpt);
  return rule;
}

export function getRule(rule: any): any {
  const r = is.Function(rule.getRule) ? rule.getRule() : rule;
  if (!r.type) {
    r.type = 'input';
  }
  return r;
}

export function mergeGlobal(target: any, merge: any): any {
  if (!target) return merge;
  Object.keys(merge || {}).forEach((k) => {
    if (merge[k]) {
      target[k] = mergeRule(target[k] || {}, merge[k]);
    }
  });
  return target;
}

export function funcProxy(that: any, proxy: Record<string, () => any>): void {
  Object.defineProperties(
    that,
    Object.keys(proxy).reduce<Record<string, PropertyDescriptor>>((initial, k) => {
      initial[k] = {
        get() {
          return proxy[k]();
        },
      };
      return initial;
    }, {}),
  );
}

export function byCtx(rule: any): any {
  return rule.__fc__ || (rule.__origin__ ? rule.__origin__.__fc__ : null);
}

/**
 * 清掉空的 `wrap.labelCol`（含 `style: {}`），并递归子规则。
 *
 * 为什么必须清：antd 里只要规则给了 `labelCol`（哪怕是空对象），Form.Item 就不再继承表单级
 * `labelCol`。设计器里清空「标签的宽度」会留下 `wrap.labelCol.style = {}`，存进 `fields` 后，
 * 运行时这些字段就退化成按内容自适应 —— 典型表现是「表单项」容器里子字段标签宽度不一致
 * （预览/画布因为在设计器里跑过 `makeRule` 的 prune 所以正常）。
 *
 * 设计器 `makeRule` 与运行时解码 `decodeFields` 共用这一个实现，避免两边归一化口径不一致。
 */
export function pruneEmptyLabelCol(rule: any): any {
  if (!rule || typeof rule !== 'object') return rule;
  const wrap = rule.wrap;
  if (wrap) {
    const labelCol = wrap.labelCol;
    if (labelCol) {
      const style = labelCol.style;
      if (style && (style.width === undefined || style.width === null || style.width === '')) {
        delete wrap.labelCol;
      } else if (!style && Object.keys(labelCol).length === 0) {
        delete wrap.labelCol;
      }
    }
    if (Object.keys(wrap).length === 0) delete rule.wrap;
  }
  if (Array.isArray(rule.children)) {
    rule.children.forEach((child: any) => pruneEmptyLabelCol(child));
  }
  return rule;
}

export function invoke<T>(fn: () => T, def?: T): T | undefined {
  try {
    def = fn();
  } catch (e) {
    logError(e);
  }
  return def;
}

export interface SlotBag {
  setSlot(slot: string | undefined, vnFn: any): void;
  getSlot(slot: string | undefined, val?: any[]): any[];
  getSlots(): Record<string, (...args: any[]) => any[]>;
  slotLen(slot?: string): number;
  mergeBag(bagValue: any): SlotBag;
}

export function makeSlotBag(): SlotBag {
  const slotBag: Record<string, any[]> = {};
  const slotName = (n?: string) => n || 'default';

  const bag: SlotBag = {
    setSlot(slot: string | undefined, vnFn: any): void {
      slot = slotName(slot);
      if (!vnFn || (Array.isArray(vnFn) && vnFn.length)) return;
      if (!slotBag[slot]) slotBag[slot] = [];
      slotBag[slot].push(vnFn);
    },
    getSlot(slot: string | undefined, val?: any[]): any[] {
      slot = slotName(slot);
      const children: any[] = [];
      (slotBag[slot] || []).forEach((fn) => {
        if (Array.isArray(fn)) {
          children.push(...fn);
        } else if (is.Function(fn)) {
          const res = fn(...(val || []));
          if (Array.isArray(res)) {
            children.push(...res);
          } else {
            children.push(res);
          }
        } else if (!is.Undef(fn)) {
          children.push(fn);
        }
      });
      return children;
    },
    getSlots(): Record<string, (...args: any[]) => any[]> {
      const slots: Record<string, (...args: any[]) => any[]> = {};
      Object.keys(slotBag).forEach((k) => {
        slots[k] = (...args: any[]) => bag.getSlot(k, args);
      });
      return slots;
    },
    slotLen(slot?: string): number {
      slot = slotName(slot);
      return slotBag[slot] ? slotBag[slot].length : 0;
    },
    mergeBag(bagValue: any): typeof bag {
      if (!bagValue) return bag;
      const slots = is.Function(bagValue.getSlots) ? bagValue.getSlots() : bagValue;
      if (Array.isArray(bagValue) || isValidElement(bagValue)) {
        bag.setSlot(undefined, () => bagValue);
      } else {
        Object.keys(slots).forEach((k) => {
          bag.setSlot(k, slots[k]);
        });
      }
      return bag;
    },
  };

  return bag;
}

export function toProps(rule: any): Record<string, any> {
  const prop: Record<string, any> = { ...(rule.props || {}) };

  Object.keys(rule.on || {}).forEach((k) => {
    if (k.indexOf('-') > 0) {
      k = toCase(k);
    }
    const name = `on${upper(k)}`;
    if (Array.isArray(prop[name])) {
      prop[name] = [...prop[name], rule.on[k]];
    } else if (prop[name]) {
      prop[name] = [prop[name], rule.on[k]];
    } else {
      prop[name] = rule.on[k];
    }
  });
  prop.key = rule.key;
  prop.ref = rule.ref;
  prop.class = rule.class;
  prop.id = rule.id;
  prop.style = rule.style;
  if (prop.slot) delete prop.slot;

  return prop;
}

export function setPrototypeOf<T, P>(o: T, proto: P): T {
  Object.setPrototypeOf(o as any, proto as any);
  return o;
}

const changeType = (a: any, b: any) => {
  if (typeof a === 'string') {
    return String(b);
  } else if (typeof a === 'number') {
    return Number(b);
  }
  return b;
};

function toTimestamp(value: any): number {
  if (is.Number(value)) {
    if (!Number.isFinite(value) || value < 1e9) {
      return NaN;
    }
    return value >= 1e11 ? value : value * 1000;
  }
  if (!is.String(value)) {
    return NaN;
  }
  const text = value.trim();
  if (/^\d{11,}$/.test(text)) {
    return Number(text);
  }
  if (/^\d{10}$/.test(text)) {
    return Number(text) * 1000;
  }
  return NaN;
}

function parseTime(value: any): dayjs.Dayjs | null {
  let current: dayjs.Dayjs | undefined;
  if (is.Date(value)) {
    current = dayjs(value);
  } else {
    const timestamp = toTimestamp(value);
    if (!Number.isNaN(timestamp)) {
      current = dayjs(timestamp);
    } else if (is.String(value)) {
      current = dayjs(value.trim().replace('T', ' '), ['YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD'], true);
    }
  }
  return current && current.isValid() ? current : null;
}

function readOffset(value: any): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return NaN;
  }
  return value;
}

function span(start: dayjs.Dayjs, end: dayjs.Dayjs): [number, number] {
  return [start.valueOf(), end.valueOf()];
}

function everyValue(value: any, check: (item: any) => boolean): boolean {
  if (Array.isArray(value)) {
    return value.length > 0 && value.every((item) => check(item));
  }
  return check(value);
}

function compareOffset(value: any, offset: any, unit: dayjs.ManipulateType, sign: number): boolean {
  const count = readOffset(offset);
  if (Number.isNaN(count)) {
    return false;
  }
  const target = dayjs()
    .add(sign * count, unit)
    .valueOf();
  return everyValue(value, (item) => {
    const current = parseTime(item);
    if (!current) {
      return false;
    }
    const time = current.valueOf();
    return sign < 0 ? time < target : time > target;
  });
}

function compareDate(value: any, target: any, sign: number): boolean {
  const right = parseTime(target);
  if (!right) {
    return false;
  }
  const time = right.valueOf();
  return everyValue(value, (item) => {
    const left = parseTime(item);
    if (!left) {
      return false;
    }
    return sign < 0 ? left.valueOf() < time : left.valueOf() > time;
  });
}

type PeriodBuilder = (now: dayjs.Dayjs) => [number, number];

const periodRange: Record<string, PeriodBuilder> = {
  recent7Day(now) {
    return span(now.startOf('day').subtract(6, 'day'), now.endOf('day'));
  },
  recent30Day(now) {
    return span(now.startOf('day').subtract(29, 'day'), now.endOf('day'));
  },
  coming7Day(now) {
    return span(now.startOf('day'), now.add(6, 'day').endOf('day'));
  },
  coming30Day(now) {
    return span(now.startOf('day'), now.add(29, 'day').endOf('day'));
  },
  thisWeek(now) {
    return span(now.startOf('isoWeek'), now.endOf('isoWeek'));
  },
  lastWeek(now) {
    const start = now.startOf('isoWeek').subtract(1, 'week');
    return span(start, start.endOf('isoWeek'));
  },
  nextWeek(now) {
    const start = now.startOf('isoWeek').add(1, 'week');
    return span(start, start.endOf('isoWeek'));
  },
  thisMonth(now) {
    return span(now.startOf('month'), now.endOf('month'));
  },
  lastMonth(now) {
    const start = now.startOf('month').subtract(1, 'month');
    return span(start, start.endOf('month'));
  },
  nextMonth(now) {
    const start = now.startOf('month').add(1, 'month');
    return span(start, start.endOf('month'));
  },
  recentMonth(now) {
    return span(now.subtract(1, 'month').startOf('day'), now.endOf('day'));
  },
  comingMonth(now) {
    return span(now.startOf('day'), now.add(1, 'month').endOf('day'));
  },
  recent3Month(now) {
    return span(now.subtract(3, 'month').startOf('day'), now.endOf('day'));
  },
  recent6Month(now) {
    return span(now.subtract(6, 'month').startOf('day'), now.endOf('day'));
  },
  thisQuarter(now) {
    return span(now.startOf('quarter'), now.endOf('quarter'));
  },
  lastQuarter(now) {
    const start = now.startOf('quarter').subtract(1, 'quarter');
    return span(start, start.endOf('quarter'));
  },
  nextQuarter(now) {
    const start = now.startOf('quarter').add(1, 'quarter');
    return span(start, start.endOf('quarter'));
  },
  thisYear(now) {
    return span(now.startOf('year'), now.endOf('year'));
  },
  lastYear(now) {
    const start = now.startOf('year').subtract(1, 'year');
    return span(start, start.endOf('year'));
  },
  nextYear(now) {
    const start = now.startOf('year').add(1, 'year');
    return span(start, start.endOf('year'));
  },
  recentYear(now) {
    return span(now.subtract(1, 'year').startOf('day'), now.endOf('day'));
  },
  comingYear(now) {
    return span(now.startOf('day'), now.add(1, 'year').endOf('day'));
  },
};

function inPeriod(value: any, name: any): boolean {
  const build = is.String(name) ? periodRange[name] : null;
  if (!build) {
    return false;
  }
  const [start, end] = build(dayjs());
  return everyValue(value, (item) => {
    const current = parseTime(item);
    return !!current && current.valueOf() >= start && current.valueOf() <= end;
  });
}

export const condition: Record<string, (...args: any[]) => boolean> = {
  '==': (a, b) => {
    return JSON.stringify(a) === JSON.stringify(changeType(a, b));
  },
  '!=': (a, b) => {
    return !condition['=='](a, b);
  },
  '>': (a, b) => {
    return a > b;
  },
  '>=': (a, b) => {
    return a >= b;
  },
  '<': (a, b) => {
    return a < b;
  },
  '<=': (a, b) => {
    return a <= b;
  },
  on(a, b) {
    return a && a.indexOf && a.indexOf(changeType(a[0], b)) > -1;
  },
  notOn(a, b) {
    return !condition.on(a, b);
  },
  in(a, b) {
    return b && b.indexOf && b.indexOf(a) > -1;
  },
  notIn(a, b) {
    return !condition.in(a, b);
  },
  between(a, b) {
    return a > b[0] && a < b[1];
  },
  notBetween(a, b) {
    return a < b[0] || a > b[1];
  },
  empty(a) {
    return is.empty(a);
  },
  notEmpty(a) {
    return !is.empty(a);
  },
  pattern(a, b) {
    return new RegExp(b, 'g').test(a);
  },
  beforeDay(a, b) {
    return compareOffset(a, b, 'day', -1);
  },
  afterDay(a, b) {
    return compareOffset(a, b, 'day', 1);
  },
  beforeWeek(a, b) {
    return compareOffset(a, b, 'week', -1);
  },
  afterWeek(a, b) {
    return compareOffset(a, b, 'week', 1);
  },
  beforeMonth(a, b) {
    return compareOffset(a, b, 'month', -1);
  },
  afterMonth(a, b) {
    return compareOffset(a, b, 'month', 1);
  },
  beforeYear(a, b) {
    return compareOffset(a, b, 'year', -1);
  },
  afterYear(a, b) {
    return compareOffset(a, b, 'year', 1);
  },
  beforeDate(a, b) {
    return compareDate(a, b, -1);
  },
  afterDate(a, b) {
    return compareDate(a, b, 1);
  },
  period(a, b) {
    return inPeriod(a, b);
  },
};

export function deepGet(val: any, split?: string | string[]): any {
  (Array.isArray(split) ? split : (split || '').split('.')).forEach((k) => {
    if (val != null) {
      val = val[k];
    }
  });
  return val;
}

export function extractVar(str: string): string[] {
  const regex = /\{\{\s*(.*?)\s*\}\}/g;
  let match: RegExpExecArray | null;
  const matches: Record<string, boolean> = {};
  while ((match = regex.exec(str)) !== null) {
    if (match[1]) {
      matches[match[1]] = true;
    }
  }
  return Object.keys(matches);
}

export function convertFieldToConditions(field: string): string {
  const parts = field.split('.');
  const conditions: string[] = [];
  let currentCondition = '';

  parts.forEach((part, index) => {
    if (index === 0) {
      currentCondition = part;
    } else {
      currentCondition += '.' + part;
    }
    conditions.push(currentCondition);
  });

  return conditions.join(' && ');
}

export function parseTemplateToTree(template: string): any[] {
  const tokens: { type: 'key' | 'bracket'; value: any }[] = [];
  let current = '';
  let depth = 0;

  for (let i = 0; i < template.length; i++) {
    const char = template[i];

    if (char === '[') {
      if (depth === 0 && current) {
        tokens.push({ type: 'key', value: current });
        current = '';
      }
      depth++;
      current += char;
    } else if (char === ']') {
      depth--;
      current += char;

      if (depth === 0) {
        tokens.push({
          type: 'bracket',
          value: parseTemplateToTree(current.slice(1, -1)),
        });
        current = '';
      }
    } else if (char === '.' && depth === 0) {
      if (current) {
        tokens.push({ type: 'key', value: current });
        current = '';
      }
    } else {
      current += char;
    }
  }

  if (current) {
    tokens.push({ type: 'key', value: current });
  }

  return tokens.map((token) => {
    if (token.type === 'key') {
      return { key: token.value };
    }
    return { children: token.value };
  });
}
