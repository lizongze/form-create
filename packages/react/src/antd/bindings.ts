/**
 * antd 组件的「值通道」登记表（Vue v-model 契约的 React 等价物）。
 *
 * 背景：上游 form-create 在 Vue 里给字段传的是
 * `props: { [modelField]: value }` + `on: { ['update:' + modelField]: callback }`；
 * 只要 UI 库 `emit('update:value')`，Vue 就会调用父级的 `onUpdateValue`。React 的 antd
 * 没有这个约定：每个组件用自己的值 prop（`value` / `checked` / `checkedKeys` / `targetKeys`）
 * 和事件（`onChange` / `onCheck`），日期还要在字符串与 dayjs 之间转换。
 *
 * 这张表把「值 prop + 事件 + 取值 + 格式转换」四件事集中登记，避免这些差异散落在
 * `antdCompat`、`manager.makeWrap`、`manager.fieldChange` 三处各写一套。
 *
 * 新增物料时：默认值（`value` + `onChange` + 取第一个参数）能用就不用登记；
 * 否则在这里加一行，并把 `modelFields.ts` 里的 `modelField` 对齐。
 */
import { dayjs } from '../core/frame/util';

export interface ValueBinding {
  /** 受控值 prop（必须与 core 的 `modelField` 一致，例如 tree 的 `checkedKeys`） */
  valueField: string;
  /** 组件上报值变化的事件 prop */
  event: string;
  /** 事件参数 → 值（默认取第一个参数） */
  extract: (args: any[]) => any;
  /** 模型值 → 组件值（默认恒等） */
  toView: (value: any, props?: any) => any;
  /** 组件值 → 模型值（默认恒等） */
  fromView: (value: any, props?: any) => any;
}

const DATE_KEYS = ['aDatePicker', 'aRangePicker', 'aTimePicker', 'aTimeRangePicker'];
const DATE_PICKERS = ['date', 'month', 'week', 'quarter', 'year'];

export function isDateKey(key?: string): boolean {
  return !!key && DATE_KEYS.indexOf(key) > -1;
}

export function isDayjsLike(value: any): boolean {
  return (
    !!value &&
    typeof value === 'object' &&
    typeof value.format === 'function' &&
    typeof value.isValid === 'function' &&
    typeof value.valueOf === 'function'
  );
}

/** 字符串（或其他可解析值）→ dayjs，供 antd 日期组件使用；空值/非法值返回 undefined */
export function toDateValue(value: any, format?: string): any {
  const convert = (item: any) => {
    if (item == null || item === '') return undefined;
    if (isDayjsLike(item)) return item;
    const parsed = format ? dayjs(item, format) : dayjs(item);
    return parsed.isValid() ? parsed : undefined;
  };
  return Array.isArray(value) ? value.map(convert) : convert(value);
}

/** dayjs → `valueFormat` 字符串，保持 form-create 的「日期值是字符串」契约 */
export function fromDateValue(value: any, format?: string): any {
  const convert = (item: any) => {
    if (item == null) return item;
    if (isDayjsLike(item)) return format ? item.format(format) : item.toISOString();
    return item;
  };
  return Array.isArray(value) ? value.map(convert) : convert(value);
}

const first = (args: any[]) => args[0];

/** 事件对象取 `target.value`（Input / Radio.Group 等） */
const targetValue = (args: any[]) => {
  const event = args[0];
  return event && event.target ? event.target.value : event;
};

const switchValue = (args: any[]) => {
  const event = args[0];
  if (typeof event === 'boolean') return event;
  return !!(event && event.target && event.target.checked);
};

const checkboxValue = (args: any[]) => {
  const event = args[0];
  if (Array.isArray(event)) return event;
  return event && event.target ? event.target.value : event;
};

const identity = (value: any) => value;

const DEFAULT_BINDING: ValueBinding = {
  valueField: 'value',
  event: 'onChange',
  extract: first,
  toView: identity,
  fromView: identity,
};

const dateBinding: ValueBinding = {
  valueField: 'value',
  event: 'onChange',
  extract: first,
  toView: (value, props) => toDateValue(value, props && props.valueFormat),
  fromView: (value, props) => fromDateValue(value, props && props.valueFormat),
};

const BINDINGS: Record<string, ValueBinding> = {
  aInput: { ...DEFAULT_BINDING, extract: targetValue },
  aInputPassword: { ...DEFAULT_BINDING, extract: targetValue },
  aTextarea: { ...DEFAULT_BINDING, extract: targetValue },
  aInputSearch: { ...DEFAULT_BINDING, extract: targetValue },
  aRadioGroup: { ...DEFAULT_BINDING, extract: targetValue },
  aCheckboxGroup: { ...DEFAULT_BINDING, extract: checkboxValue },
  aSwitch: { ...DEFAULT_BINDING, valueField: 'checked', extract: switchValue },
  aTree: { ...DEFAULT_BINDING, valueField: 'checkedKeys', event: 'onCheck' },
  aTransfer: { ...DEFAULT_BINDING, valueField: 'targetKeys' },
  ...DATE_KEYS.reduce((acc: Record<string, ValueBinding>, key) => {
    acc[key] = dateBinding;
    return acc;
  }, {}),
};

export function bindingOf(key?: string): ValueBinding {
  return (key && BINDINGS[key]) || DEFAULT_BINDING;
}

/** 模型值 → 组件值（日期：字符串 → dayjs） */
export function toViewValue(key: string | undefined, value: any, props?: any): any {
  return bindingOf(key).toView(value, props);
}

/** 组件值 → 模型值（日期：dayjs → valueFormat 字符串） */
export function toModelValue(key: string | undefined, value: any, props?: any): any {
  return bindingOf(key).fromView(value, props);
}

/** 把 antd React 不认的 antd-vue 专有 props 清掉，并把 `type` 映射成 `picker` */
export function normalizeDateProps(key: string, props: Record<string, any>): void {
  if (!isDateKey(key)) return;
  delete props.valueFormat;
  delete props.range;
  if (key === 'aDatePicker' && props.picker == null && DATE_PICKERS.indexOf(props.type) > -1) {
    props.picker = props.type;
  }
  delete props.type;
}

/** 视图值是否已经等于模型值（避免 fieldChange 反复 setFieldsValue） */
export function sameView(a: any, b: any): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => sameView(item, b[index]));
  }
  if (isDayjsLike(a) && isDayjsLike(b)) {
    return a.valueOf() === b.valueOf();
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }
  return false;
}
