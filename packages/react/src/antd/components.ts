/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/components/index.ts` + antd 组件注册。
 *
 * 注册表键名与上游一致：antd 基础组件带 `a` 前缀（`aInput` 等），自定义组件为
 * `fcUpload` / `fcFrame` / `fcSubForm`（`fcGroup` 在 R7b 提供）。
 *
 * 为什么要前缀：核心 `component(name)` 会 `delete aliasMap[toCase(name)]`；
 * 若用裸名 `Upload`，`toCase('Upload')` 正好等于别名键 `upload`，会把 `upload → fcUpload` 删掉。
 */
import {
  Alert,
  AutoComplete,
  Button,
  Card,
  Cascader,
  Checkbox,
  Col,
  Collapse,
  DatePicker,
  Divider,
  Form,
  Image,
  Input,
  InputNumber,
  Mentions,
  Popover,
  Radio,
  Rate,
  Row,
  Select,
  Slider,
  Space,
  Switch,
  Tabs,
  Tag,
  TimePicker,
  Tooltip,
  Transfer,
  Tree,
  TreeSelect,
  Upload,
} from 'antd';
import { createElement, forwardRef } from 'react';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { dayjs } from '../core/frame/util';
import FcUpload from './components/Upload';
import FcFrame from './components/Frame';
import FcSubForm from './components/SubForm';
import FcGroup from './components/Group';

/** antd 没有 Button.Group，用 Space 兜底（视觉上等价） */
function AButtonGroup(props: any) {
  return createElement(Space, { size: 8, ...props });
}

/** 图标别名：物料里 `{type:'icon'}` 走这里 */
function AIcon(props: any) {
  return createElement(QuestionCircleOutlined, props);
}

/** form-create 专用 / vuedraggable 选项：antd 组件不认识，透传会变成 DOM 未知属性告警 */
const FC_ONLY_PROPS = [
  'onUpdateValue',
  'formCreateInject',
  'modelEmit',
  'class',
  'show',
  'swapThreshold',
  'ghostClass',
  'emptyInsertThreshold',
  'itemKey',
  'direction',
  'animation',
  'handle',
  'group',
];

/**
 * 给 antd 组件套一层 props 清洗与模型事件接线。
 *
 * 为什么需要接线：Vue 版用 `v-model:value`，antd-vue 会 emit `update:value`；
 * React 的 antd 只暴露 `onChange`。核心渲染层按上游语义传下来的是 `value` + `onUpdateValue`
 * （`modelField` 为 `checkedKeys` 时是 `onUpdateCheckedKeys`），这里翻译成 antd 的
 * `onChange` / `onCheck`，并保留规则里自定义的 `onChange` 一起调用。
 *
 * 日期/时间额外做两件事：
 * - 去掉 antd React 不支持的 `valueFormat` / `range` / `type`（上游 antd-vue 专有）；
 * - 字符串 ↔ dayjs 转换（进出都以 `valueFormat` 为准，和 antd-vue 的 valueFormat 语义一致）。
 */
const DATE_COMPONENTS = new Set(['aDatePicker', 'aRangePicker', 'aTimePicker', 'aTimeRangePicker']);
const DATE_PICKERS = ['date', 'month', 'week', 'quarter', 'year'];

function isDayjsLike(value: any): boolean {
  return !!value && typeof value === 'object' && typeof value.format === 'function' && typeof value.isValid === 'function';
}

function toDateValue(value: any, format?: string): any {
  const convert = (item: any) => {
    if (item == null || item === '') return undefined;
    if (isDayjsLike(item)) return item;
    const parsed = format ? dayjs(item, format) : dayjs(item);
    return parsed.isValid() ? parsed : undefined;
  };
  return Array.isArray(value) ? value.map(convert) : convert(value);
}

function fromDateValue(value: any, format?: string): any {
  const convert = (item: any) => {
    if (item == null) return item;
    if (isDayjsLike(item)) return format ? item.format(format) : item.toISOString();
    return item;
  };
  return Array.isArray(value) ? value.map(convert) : convert(value);
}

/** antd 的 onChange 参数形态不统一：事件对象 / 直接值 / 数组，按组件类型取值 */
function extractValue(key: string, first: any): any {
  switch (key) {
    case 'aInput':
    case 'aInputPassword':
    case 'aTextarea':
    case 'aInputSearch':
      return first && first.target ? first.target.value : first;
    case 'aSwitch':
      return typeof first === 'boolean' ? first : !!(first && first.target && first.target.checked);
    case 'aRadioGroup':
      return first && first.target ? first.target.value : first;
    case 'aCheckboxGroup':
      return Array.isArray(first) ? first : first && first.target ? first.target.value : first;
    default:
      return first;
  }
}

export function antdCompat(Component: any, key?: string): any {
  const componentKey = key || '';
  const isDate = DATE_COMPONENTS.has(componentKey);
  const Wrapped = forwardRef((props: any, ref: any) => {
    const next: any = {};
    Object.keys(props || {}).forEach((k) => {
      // Vue 风格的双向绑定回调（onUpdateValue/onUpdateChecked/onUpdate:xxx）在 React 侧无效
      if (k === 'children' || FC_ONLY_PROPS.indexOf(k) > -1 || k.indexOf('onUpdate') === 0) return;
      next[k] = props[k];
    });
    if (props && props.class && !next.className) next.className = props.class;

    let valueFormat: string | undefined;
    if (isDate) {
      valueFormat = next.valueFormat;
      delete next.valueFormat;
      delete next.range;
      if (componentKey === 'aDatePicker' && next.picker == null && DATE_PICKERS.indexOf(next.type) > -1) {
        next.picker = next.type;
      }
      delete next.type;
      if (next.value !== undefined) next.value = toDateValue(next.value, valueFormat);
    }

    const userChange = next.onChange;
    if (typeof props.onUpdateValue === 'function') {
      next.onChange = (...args: any[]) => {
        if (typeof userChange === 'function') userChange(...args);
        props.onUpdateValue(isDate ? fromDateValue(args[0], valueFormat) : extractValue(componentKey, args[0]));
      };
    }

    // Tree：modelField 为 checkedKeys，antd 的对应事件是 onCheck(checkedKeys, info)
    const userCheck = next.onCheck;
    if (typeof props.onUpdateCheckedKeys === 'function') {
      next.onCheck = (...args: any[]) => {
        if (typeof userCheck === 'function') userCheck(...args);
        props.onUpdateCheckedKeys(args[0]);
      };
    }

    return createElement(Component, { ...next, ref }, props ? props.children : undefined);
  });
  Wrapped.displayName = (Component && (Component.displayName || Component.name)) || 'AntdCompat';
  return Wrapped;
}

const RAW_COMPONENTS: Record<string, any> = {
  aForm: Form,
  aFormItem: Form.Item,
  aInput: Input,
  aInputPassword: Input.Password,
  aTextarea: Input.TextArea,
  aInputSearch: Input.Search,
  aInputNumber: InputNumber,
  aSelect: Select,
  aCheckboxGroup: Checkbox.Group,
  aRadioGroup: Radio.Group,
  aSwitch: Switch,
  aSlider: Slider,
  aRate: Rate,
  aCascader: Cascader,
  aTimePicker: TimePicker,
  aTimeRangePicker: TimePicker.RangePicker,
  aDatePicker: DatePicker,
  aRangePicker: DatePicker.RangePicker,
  aTreeSelect: TreeSelect,
  aMentions: Mentions,
  aTransfer: Transfer,
  aAutoComplete: AutoComplete,
  aTree: Tree,
  aTag: Tag,
  aAlert: Alert,
  aCard: Card,
  aCollapse: Collapse,
  aCollapsePanel: Collapse.Panel,
  aTabs: Tabs,
  aTabPane: Tabs.TabPane,
  aSpace: Space,
  aDivider: Divider,
  aImage: Image,
  aUpload: Upload,
  aButton: Button,
  aButtonGroup: AButtonGroup,
  aRow: Row,
  aCol: Col,
  aTooltip: Tooltip,
  aPopover: Popover,
  aIcon: AIcon,
  fcUpload: FcUpload,
  fcFrame: FcFrame,
  fcSubForm: FcSubForm,
  fcGroup: FcGroup,
};

const SKIP_WRAP = new Set(['aForm']);
const components: Record<string, any> = {};
Object.keys(RAW_COMPONENTS).forEach((key) => {
  // 只清洗 antd 组件（a 前缀）；fc* 自定义组件需要 formCreateInject 等注入 props，原样保留
  components[key] =
    key.indexOf('a') === 0 && !SKIP_WRAP.has(key)
      ? antdCompat(RAW_COMPONENTS[key], key)
      : RAW_COMPONENTS[key];
});

export default components;
export { AIcon, AButtonGroup, FcUpload, FcFrame, FcSubForm, FcGroup };
