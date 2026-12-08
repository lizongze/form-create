/**
 * 设计器状态上下文（React 版 `inject('designer')` 的替代）。
 *
 * 上游所有面板组件都通过 `inject: ['designer']` 拿 `designer.setupState`（`t`/`activeRule`/
 * `menuList`/`getConfig`/`makeRule`…）以及 `designer.props.config`。React 里收敛成两层：
 * - `DesignerContext`：`setupState`（可变对象，D5 的 Provider 负责创建与更新）；
 * - `useDesigner()` / `useDesignerT()`：面板组件的取用入口。
 *
 * 这里刻意保持"普通对象 + hook"而不是 MobX：`setupState` 内部已经是响应式（D5 里用 `observable`
 * 或外部 store），组件只需读当前值；避免面板层再引入一套响应式语义。
 *
 * 另提供字段值读写适配：设计器属性面板本身是 form-create 表单，字段组件从 antd `Form.Item`
 * 拿到的是 `value` / `onChange`；单独渲染（测试/复用时）则是 `modelValue` / `onUpdateValue`。
 */
import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

import { translate } from './utils';
import ZhCn from './locale/zh-cn';

export interface DesignerState {
  t: (path: string, option?: any) => any;
  activeRule?: any;
  customForm?: any;
  menuList?: any[];
  hiddenItem?: string[];
  fieldList?: any[];
  fieldReadonly?: boolean;
  formOptions?: any;
  children?: any[];
  bus?: any;
  getConfig?: (key: string, def?: any) => any;
  makeRule?: (item: any) => any;
  updateTree?: () => void;
  triggerActive?: (rule: any) => void;
  mergeRule?: (rule: any, update: any) => void;
  updateRuleFormData?: () => void;
  getSubFormChildren?: (rule: any) => any[];
  activeModule?: string;
  [key: string]: any;
}

export const defaultDesignerT = (path: string, option?: any) => translate(path, option, ZhCn);

export const DesignerContext = createContext<DesignerState>({ t: defaultDesignerT });

export function useDesigner(): DesignerState {
  return useContext(DesignerContext);
}

export function useDesignerT(): (path: string, option?: any) => any {
  return useDesigner().t;
}

export function DesignerProvider(props: { state: DesignerState; children?: ReactNode }) {
  return <DesignerContext.Provider value={props.state}>{props.children}</DesignerContext.Provider>;
}

/** 取字段当前值：antd 绑定时用 `value`，独立使用时用 `modelValue` */
export function fieldValue(props: any, def?: any): any {
  if (props && Object.prototype.hasOwnProperty.call(props, 'value')) {
    return props.value === undefined ? def : props.value;
  }
  if (props && Object.prototype.hasOwnProperty.call(props, 'modelValue')) {
    return props.modelValue === undefined ? def : props.modelValue;
  }
  return def;
}

/**
 * 写字段值：优先 form-create 的 `onUpdateValue`（模型通道），其次 antd 的 `onChange`。
 *
 * 顺序不能反：面板里的自定义物料（LanguageInput/SizeInput/Struct…）被 Form.Item 触发过一次
 * `onChange` 后，props 上一定有 Form 注入的 `onChange`；先走它只会写 antd Form 的 store，
 * 核心拿不到值 → handle.setValue / change 事件都不发生，面板改动就丢了（字段名称等输入框）。
 */
export function emitFieldValue(props: any, value: any): void {
  if (props && typeof props.onUpdateValue === 'function') {
    props.onUpdateValue(value);
  } else if (props && typeof props.onChange === 'function') {
    props.onChange(value);
  }
}
