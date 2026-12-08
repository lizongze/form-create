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
import { bindingOf, isDateKey, normalizeDateProps, toModelValue, toViewValue } from './bindings';
import FcUpload from './components/Upload';
import FcFrame from './components/Frame';
import FcSubForm from './components/SubForm';
import FcGroup from './components/Group';
import FcFormItem from './components/FormItem';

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
 * 为什么需要接线：Vue 版用 `v-model:value`，antd-vue 会 emit `update:value`，Vue 天然把父级
 * 传下来的 `onUpdateValue` 当监听器调用；React 的 antd 只暴露 `onChange` / `onCheck`。
 * 核心渲染层按上游语义传下来的是 `[modelField]` + `onUpdate<ModelField>`（`checkedKeys` 时是
 * `onUpdateCheckedKeys`），这里按 `bindings.ts` 的登记翻译成对应的 antd 事件，并保留规则里
 * 自定义的同名事件一起调用。
 *
 * 日期/时间额外做两件事：
 * - 去掉 antd React 不支持的 `valueFormat` / `range` / `type`（上游 antd-vue 专有）；
 * - 字符串 ↔ dayjs 转换（进出都以 `valueFormat` 为准，和 antd-vue 的 valueFormat 语义一致）。
 *
 * 注意：渲染层已经把字段套进了 antd `Form.Item`（`manager.makeWrap` 配好 valuePropName/trigger），
 * 所以这里调到的 `onChange`/`onCheck` 首先是 Form 注入的触发器，其次才是组件的自定义事件；
 * 先把模型写掉、再交给 Form 触发器也可以工作，但保持「触发器在前」与 antd 受控语义一致。
 */
export function antdCompat(Component: any, key?: string): any {
  const componentKey = key || '';
  const binding = bindingOf(componentKey);
  const updateKey = 'onUpdate' + binding.valueField.charAt(0).toUpperCase() + binding.valueField.slice(1);
  const Wrapped = forwardRef((props: any, ref: any) => {
    const next: any = {};
    Object.keys(props || {}).forEach((k) => {
      // Vue 风格的双向绑定回调（onUpdateValue/onUpdateChecked/onUpdate:xxx）在 React 侧无效
      if (k === 'children' || FC_ONLY_PROPS.indexOf(k) > -1 || k.indexOf('onUpdate') === 0) return;
      next[k] = props[k];
    });
    if (props && props.class && !next.className) next.className = props.class;

    const valueFormat = isDateKey(componentKey) ? next.valueFormat : undefined;
    // 模型值 → 组件值要在清理 vue-only props 之前做（toView 依赖 valueFormat）
    if (next[binding.valueField] !== undefined) {
      next[binding.valueField] = toViewValue(componentKey, next[binding.valueField], { valueFormat });
    }
    normalizeDateProps(componentKey, next);

    const updater = props[updateKey];
    if (typeof updater === 'function') {
      const userEvent = next[binding.event];
      next[binding.event] = (...args: any[]) => {
        if (typeof userEvent === 'function') userEvent(...args);
        updater(toModelValue(componentKey, binding.extract(args), { valueFormat }));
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
  // 业务物料「表单项」容器的运行时形态；设计态视图在 designer/components/FormItemView，
  // 由 designer 的 addComponent('fcFormItem', …, FormItemView) 覆盖到 designerForm。
  // 注册在适配层而不是只靠 designer 注册，保证填报/预览页不依赖设计器模块的加载顺序。
  fcFormItem: FcFormItem,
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
export { AIcon, AButtonGroup, FcUpload, FcFrame, FcSubForm, FcGroup, FcFormItem };
