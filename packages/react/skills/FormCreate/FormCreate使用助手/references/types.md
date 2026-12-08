# FormCreate 类型口径（React + antd 6 运行态）

本文件汇总运行态的类型与签名，作为回答「字段/属性/方法怎么写」的口径。声明与 `web/src/modules/form-create` 一致（`any` 是刻意的：移植原则是只补类型、不改语义）。

> 用法：回答前先在这里核对**方法名与参数**；与 `AGENTS.md` / `rules/*.md` 的示例冲突时，以本文件为准。

---

## 1. 渲染入口

```ts
import type { ReactNode } from 'react';

/** `<FormRuntime>` 的 props（runtime/FormRuntime.tsx） */
export interface FormRuntimeProps {
  /** form-create option 的 JSON 字符串（或已解析对象） */
  conf?: string | Record<string, any>;
  /** 每个顶层 rule 一个 JSON 字符串（或已解析规则对象数组） */
  fields?: string[] | any[];
  /** 表单值（映射到内部 FcForm 的 modelValue） */
  value?: Record<string, any>;
  /** 整表禁用（优先级高于字段级 props.disabled） */
  disabled?: boolean;
  /** 实例就绪，回传 fapi */
  onReady?: (api: Fapi) => void;
  /** 字段值变化 */
  onChange?: (...args: any[]) => void;
  /** 提交 */
  onSubmit?: (...args: any[]) => void;
  /** 重置 */
  onReset?: (...args: any[]) => void;
  /** 其余 FcForm props 统一从这里进 */
  extraProps?: Partial<FcFormProps>;
  [key: string]: any;
}

/** 内部表单组件（core/components/formCreate.tsx），extraProps 即它的 props */
export interface FcFormProps {
  rule: Rule[];
  option?: Option;
  extendOption?: boolean;
  driver?: any;
  modelValue?: Record<string, any>;
  disabled?: boolean;
  preview?: boolean;
  index?: string | number;
  api?: Fapi;
  locale?: any;
  t?: (id: string) => any;
  name?: string;
  subForm?: boolean;
  inFor?: boolean;
  /** type-<type> / field-<field> → 渲染函数（返回 React 节点） */
  renderers?: Record<string, (inject: InjectArg) => ReactNode>;
  onReady?: (api: Fapi) => void;
  [key: string]: any;
}

/** 命令式挂载（designer/utils/form.ts 的 designerForm.create） */
export function create(rules: Rule[], option?: Option & { el?: HTMLElement }, extraProps?: Partial<FcFormProps>): Fapi;

/** 运行态解码纯函数（runtime/props.ts） */
export function buildRuntimeProps(
  conf?: string | Record<string, any> | null,
  fields?: string[] | any[] | null,
): { option: Option; rule: Rule[]; invalidCount: number };
```

---

## 2. 数据契约

```ts
/** antd/conf.ts */
export interface FormDataPayload {
  conf: string;      // option 的 JSON 字符串
  fields: string[];  // 每个顶层 rule 一个 JSON 字符串
}

export function decodeConf(conf?: string | null): Option;
export function decodeFields(fields?: Array<string | Record<string, any>> | null): Rule[];
export function encodeConf(option: any): string;
export function encodeFields(rules: any[]): string[];
export function parseFormData(payload?: Partial<FormDataPayload> | null): { rule: Rule[]; option: Option };
export function buildFormData(rule: Rule[], option: any): FormDataPayload;
```

---

## 3. Rule

```ts
export type Rule = {
  /** 物料/组件名：input / select / datePicker / row / col / group / subForm / upload … */
  type: string;
  /** 数据字段名（提交的 key） */
  field?: string;
  /** 具名引用（getRefRule / nameCtx） */
  name?: string;
  /** 标签文案，或渲染型标题对象（{ title, show, native, type, style }） */
  title?: string | Record<string, any>;
  /** 标签旁的帮助提示（默认 Popover，可切 tooltip / text） */
  info?: string | Record<string, any>;
  /** 默认值（日期类为 dayjs 对象） */
  value?: any;
  /** 不包 Form.Item（按钮/文本等） */
  native?: boolean;
  /** 透传给 antd 组件的 props */
  props?: Record<string, any>;
  style?: string | Record<string, any>;
  class?: string | string[];
  className?: string | string[];
  id?: string | string[];
  /** 组件事件（键为组件事件名，camelCase） */
  on?: Record<string, Function | Function[]>;
  /** 规则生命周期回调（value / mounted / deleted / titleClick …） */
  hook?: Record<string, Function | Function[]>;
  slot?: string;
  key?: string | number;
  /** 必填（布尔 / 文案 / 配置对象）。注意不是 required */
  $required?: boolean | string | Record<string, any>;
  /** select / radio / checkbox 的选项 */
  options?: any[];
  /** 选项写入的目标属性，默认 'props.options' */
  optionsTo?: string;
  /** 不渲染 DOM */
  hidden?: boolean;
  /** 渲染但不可见 */
  display?: boolean;
  /** 事件注入：true 或配置对象 */
  inject?: boolean | Record<string, any>;
  /** 提交忽略：true 永远忽略；'hidden' 仅隐藏时忽略 */
  ignore?: boolean | 'hidden';
  /** 校验规则数组（带 adapter 走 form-create 引擎，不带交给 antd rules） */
  validate?: Array<Record<string, any>>;
  /** 容器子规则 */
  children?: Rule[];
  /** 联动控制（见 AGENTS.md §10.1） */
  control?: Array<Record<string, any>>;
  /** 计算属性：value / $required / 'props.xxx' / hidden … */
  computed?: Record<string, Function>;
  /** antd Form.Item 的属性（labelCol / wrapperCol / extra / colon …） */
  wrap?: Record<string, any>;
  /** antd Col 的属性（span / offset / flex …） */
  col?: Record<string, any> | false;
  /** 副作用 provider：fetch / loadData / required / componentValidate */
  effect?: Record<string, any>;
  /** 组件前缀（字符串或一条规则） */
  prefix?: string | Rule;
  /** 组件后缀（字符串或一条规则） */
  suffix?: string | Rule;
  /** 渲染型插槽：键为插槽名，返回 React 节点 */
  renderSlots?: Record<string, (scope?: any) => any>;
  /** 自定义受控 prop 名（默认 value；switch 用 checked、transfer 用 targetKeys） */
  modelField?: string;
  /** 依赖哪些字段变化触发 update */
  link?: string[];
  /** 命令式联动；第 4 参是 { origin, linkField } */
  update?: (
    value: any,
    originRule: Rule,
    api: Fapi,
    meta: { origin: 'init' | 'change' | 'link'; linkField?: string },
  ) => boolean | void;
  /** 监听自定义组件 emit 的事件名 */
  emit?: Array<string | Record<string, any>>;
  /** emit 事件前缀（默认取 field / name） */
  emitPrefix?: string;
  /** 不重渲染（只渲染一次） */
  cache?: boolean;
  /** 未知键透传（I1） */
  [key: string]: any;
};
```

---

## 4. Option

```ts
export type Option = {
  /** 根 antd Form 的属性（labelCol/wrapperCol/layout/labelAlign/size/requiredMark…） */
  form?: Record<string, any>;
  /** 初始化数据（规则里没有 value 时生效） */
  formData?: Record<string, any>;
  /** 提交回调 */
  onSubmit?: (formData: Record<string, any>, api: Fapi) => void;
  /** 提交前钩子；返回 false 或 reject 的 Promise 可拦截 */
  beforeSubmit?: (formData: Record<string, any>, ctx: { api: Fapi }) => any;
  /** 渲染完成 */
  mounted?: (api: Fapi) => void;
  /** api.reload() 之后 */
  reload?: (api: Fapi) => void;
  /** 校验失败 */
  onValidateFail?: (e: any, api: Fapi) => void;
  /** 按组件类型设置默认 props / col（'*' 为全部） */
  global?: Record<string, Record<string, any>>;
  /** 外层 antd Row 的属性；row.show=false 不包 Row */
  row?: Record<string, any>;
  /** 默认列宽，默认 { span: 24 } */
  col?: Record<string, any>;
  /** 全局开启/定制事件注入 */
  injectEvent?: boolean | Record<string, any>;
  /** 预览模式 */
  preview?: boolean;
  /** 提交前自动校验，默认 true */
  validateOnSubmit?: boolean;
  /** 提交忽略 hidden 字段 */
  ignoreHiddenFields?: boolean;
  /** 是否保留未在规则中定义的字段值 */
  appendValue?: boolean;
  /** 是否用初始化数据覆盖规则里的 value */
  forceCoverValue?: boolean;
  /** 内置提交/重置按钮；false 等价 { show: false } */
  submitBtn?: Record<string, any> | false;
  resetBtn?: Record<string, any> | false;
  /** 统一改 fetch 请求配置 */
  beforeFetch?: (config: any, ctx: { api: Fapi }) => any;
  /** 多语言文案：{ 'zh-cn': { key: '文案' } } */
  language?: Record<string, Record<string, string>>;
  /** 全局数据源 / 变量 / 事件 */
  globalData?: Record<string, any>;
  globalVariable?: Record<string, any>;
  globalEvent?: Record<string, any>;
  /** 表单级样式 */
  globalClass?: Record<string, Record<string, any>>;
  style?: string;
  /** 全局标题/提示/包裹默认值 */
  title?: Record<string, any>;
  info?: Record<string, any>;
  wrap?: Record<string, any>;
  [key: string]: any;
};
```

---

## 5. Fapi（实例 API）

```ts
export interface InjectArg {
  $f: Fapi;
  api: Fapi;
  /** 当前表单的规则数组 */
  rule: Rule[];
  /** 触发事件的这条规则 */
  self: Rule;
  option: Option;
  inject: any;
  args: any[];
}

export interface Fapi {
  // ===== 配置与上下文 =====
  readonly config: Option;
  readonly options: Option;
  readonly form: Record<string, any>;
  readonly rule: Rule[];
  readonly parent?: Fapi;
  readonly top?: Fapi;
  /** 最近的"非子表单"祖先 api（顶层表单即自身） */
  readonly scope: Fapi;
  readonly children: Fapi[];
  readonly siblings?: Fapi[];
  readonly index?: number;
  readonly isScope: boolean;
  readonly isPreview: boolean;
  readonly bus: { $emit(e: string, ...a: any[]): void; $on(e: string | string[], fn: Function): void; $once(e: string | string[], fn: Function): void; $off(e: string | string[], fn: Function): void };
  readonly helper: { tidyFields(fields?: any): string[]; props(fields: any, name: string, value: any): void };

  // ===== 取值 / 改值 =====
  /** 全部值；true 表示包含被 ignore 的字段 */
  formData(fields?: string[] | true): Record<string, any>;
  getValue(field: string): any;
  setValue(field: string, value: any): void;
  setValue(formData: Record<string, any>): void;
  coverValue(formData: Record<string, any>): void;

  // ===== 校验 =====
  validate(callback?: (state: any) => void): Promise<any>;
  validateField(field: string | Rule | (string | Rule)[], callback?: (state: any) => void): Promise<any>;
  validateFields(fields: any, callback?: (state: any) => void): Promise<any>;
  updateValidate(id: string, validate: any[], merge?: boolean): void;
  updateValidates(validates: Record<string, any[]>, merge?: boolean): void;
  refreshValidate(): void;
  clearValidateState(fields?: string | string[], clearSub?: boolean): void;
  clearSubValidateState(fields?: string | string[]): void;

  // ===== 结构 =====
  getRule(id: string, origin?: boolean): Rule;
  getRenderRule(id: string): Rule;
  getRefRule(id: string): Rule | Rule[];
  getParentRule(id: string | Rule): Rule | undefined;
  getCurrentFormRule(): Rule | undefined;
  findType(type: string, origin?: boolean): Rule;
  findTypes(type: string, origin?: boolean): Rule[];
  updateRule(id: string, rule: Rule): void;
  updateRules(rules: Record<string, Rule>): void;
  mergeRule(id: string, rule: Rule): void;
  mergeRules(rules: Record<string, Rule>): void;
  append(rule: Rule, after?: any, child?: boolean): void;
  prepend(rule: Rule, after?: any, child?: boolean): void;
  removeField(field: string): Rule;
  removeRule(rule: Rule): Rule;
  reload(rules: Rule[]): void;
  refresh(): void;
  refreshOptions(): void;
  updateOptions(options: Option): void;
  fields(): string[];
  model(origin?: boolean): Record<string, Rule>;
  component(origin?: boolean): Record<string, Rule>;
  all(origin?: boolean): Rule[];
  renderRule(id: any, onInput?: any, force?: boolean): any;
  renderChildren(id: any, onInput?: any, force?: boolean): any;

  // ===== 显隐 / 禁用 / 必填 =====
  hidden(state: any, fields?: string | string[]): void;
  display(state: any, fields?: string | string[]): void;
  disabled(disabled: any, fields?: string | string[]): void;
  required(required: any, fields?: string | string[]): void;
  hiddenStatus(id: string): boolean | undefined;
  displayStatus(id: string): boolean | undefined;
  changeStatus(): boolean;
  clearChangeStatus(): void;
  hideForm(hide?: boolean): void;

  // ===== 提交 / 按钮 =====
  submit(success?: (formData: any, api: Fapi) => void, fail?: (api: Fapi, ...args: any[]) => void): Promise<any>;
  onSubmit(fn: (formData: any, api: Fapi) => void): void;
  submitBtnProps(props: Record<string, any>): void;
  resetBtnProps(props: Record<string, any>): void;
  readonly btn: { loading(v?: boolean): void; disabled(v?: boolean): void; show(v?: boolean): void };
  readonly resetBtn: { loading(v?: boolean): void; disabled(v?: boolean): void; show(v?: boolean): void };

  // ===== 重置 / 同步 =====
  resetFields(fields?: string | string[]): void;
  sync(field: string | string[] | Rule | Rule[]): void;
  nextTick(fn: (api: Fapi) => void): void;
  nextRefresh(fn?: Function): void;
  deferSyncValue(fn: Function, sync?: boolean): void;

  // ===== 子表单 =====
  getSubForm(field: string): Fapi | Fapi[];
  getChildrenRuleList(id: string): Rule[];
  getChildrenFormData(id: string, flag?: boolean): Record<string, any>;
  setChildrenFormData(id: string, data: Record<string, any>, cover?: boolean): void;

  // ===== 远程与外部数据 =====
  fetch(opt: Record<string, any>): Promise<any>;
  watchFetch(opt: Record<string, any>, callback?: Function, error?: Function): any;
  setData(id: string, value?: any): any;
  getData(id: string, defaultValue?: any): any;
  watchData(fn: (get: (id: string, def?: any) => any, change?: boolean) => void): any;
  refreshData(id: string): any;
  setGlobalData(name: string, value: any): void;
  setGlobalVar(name: string, value: any): void;
  emitGlobalEvent(name: string, ...args: any[]): any;
  getGlobalData(name: string): Promise<any>;
  getGlobalEvent(name: string): any;

  // ===== DOM / 实例 / 事件 =====
  /** antd Form 实例 */
  formEl(): any;
  /** Form.Item 对应的节点/实例 */
  wrapEl(id: string): any;
  el(id: string): any;
  exec(id: string, name: string, ...args: any[]): any;
  method(id: string, name: string): (...args: any[]) => any;
  trigger(id: string, event: string, ...args: any[]): void;
  focus(id: string): void;
  scrollTo(id: string, arg?: ScrollIntoViewOptions): void;
  closeModal(id: string): void;
  /** 触发组件 props 上对应的 onXxx */
  emit(name: string, ...args: any[]): void;
  /** 内部事件总线 */
  on(event: string | string[], callback: Function): void;
  once(event: string | string[], callback: Function): void;
  off(event: string | string[], callback: Function): void;
  toJson(space?: number | string): string;

  // ===== 多语言 =====
  t(id: string, params?: Record<string, any>): any;
  getLocale(): any;

  /** 仅由 designerForm.create() 返回值提供 */
  __unmount?: () => void;
}
```

---

## 6. 工厂静态方法（`designerForm`）

```ts
export interface FormCreateFactoryLike {
  /** 渲染组件类（可直接做 JSX 元素类型，或 create 内部使用） */
  $form(): any;
  /** 命令式挂载 */
  create(rules: Rule[], option?: Option & { el?: HTMLElement }, extraProps?: Partial<FcFormProps>): Fapi;
  /** 派生独立工厂 */
  factory(inherit?: boolean): FormCreateFactoryLike;

  /** 组件注册 / 查询 */
  component(name: string, comp?: any): any;
  componentAlias(map: Record<string, string>): void;
  /** 全局受控字段名 */
  setModelField(name: string, propName: string): void;
  /** 注册 provider（required / fetch / loadData / componentValidate / 自定义） */
  register(nameOrEffect: any, effect?: any): void;
  setFormula(name: string, fn: Function): void;
  setDriver(name: string, driver: any): void;
  parser(nameOrDef: any, def?: any): any;

  /** 共享数据 */
  setData(id: string, value?: any): void;
  getData(id: string, defaultValue?: any): any;
  removeData(id: string): void;
  refreshData(id?: string): void;
  setDataDriver(id: string, fn: Function): void;

  /** 序列化 */
  toJson(value: any, space?: number | string): string;
  parseJson(json: string, mode?: boolean): any;
  parseFn(fn: string, mode?: boolean): Function | undefined;

  /** 规则拷贝 */
  copyRule(rule: Rule, mode?: boolean): Rule;
  copyRules(rules: Rule[], mode?: boolean): Rule[];

  /** 扩展实例 api（创建表单之前调用） */
  extendApi(fn: (api: Fapi, h?: any) => void): void;
  /** 合并全局默认 option（影响之后创建的表单） */
  install(option?: Option): void;
  /** 按 name 取实例 api */
  getApi(name: string): Fapi | Fapi[] | undefined;
  /** 底层 XHR */
  fetch(opt: Record<string, any>): Promise<any>;
  /** 链式规则构造器 */
  maker: Record<string, any>;
}
```

---

## 7. 校验项（`rule.validate[]`）

```ts
export interface ValidateItem {
  /** 走 form-create 校验引擎（必须为 true 才用下面的键名） */
  adapter?: true;
  required?: boolean;
  min?: number;
  max?: number;
  positive?: boolean;
  negative?: boolean;
  integer?: boolean;
  number?: boolean;
  len?: number;
  minLen?: number;
  maxLen?: number;
  pattern?: string | RegExp;
  email?: boolean;
  url?: boolean;
  ip?: boolean;
  phone?: boolean;
  uppercase?: boolean;
  lowercase?: boolean;
  equal?: any;
  enum?: any[];
  hasKeys?: string[];
  /** 条件组 */
  computed?: Record<string, any>;
  /** 自定义校验；必须调 callback（成功也要调） */
  validator?: (value: any, callback: (msg?: any) => void) => any;
  /** 返回 false 跳过校验 */
  beforeValidate?: (ctx: { value: any; api: Fapi; validate: ValidateItem; rule: Rule }) => any;
  /** 文案，支持 {{$t.key}} */
  message?: string;
  /** 按判定键给文案 */
  error?: Record<string, string>;
  trigger?: 'blur' | 'change' | 'submit';
  /** 透传给 antd rules 的字段（不带 adapter 时使用） */
  [key: string]: any;
}
```

---

## 8. 与上游类型的差异（回答时别照抄旧口径）

| 上游口径 | 本仓库 |
| --- | --- |
| `Vnode` / `ComponentInternalInstance` | 删除：React 侧用 `ReactNode` / DOM / 组件 ref |
| `formEl()` / `wrapEl()` 返回组件实例 | 返回 antd `Form` 实例 / `Form.Item` 节点 |
| `renderSlots` 返回 VNode | 返回 **React 节点** |
| 表单组件的输入 props（双向绑定值 / `index` / `inFor` 等） | `FormRuntimeProps` + `extraProps`（内部落到 `FcFormProps`） |
| `api.getOptions()` | 用 `api.config` / `api.options`；`designer.getOption()` 在设计器侧 |
| `api.validate()` 可能返回布尔 | 本仓库**总是** `Promise`（失败 reject） |
| 上传值可能是 `fileList` 对象 | 值是 URL 字符串数组（`limit === 1` 时单值），`fileList` 只在组件内部 |
| `$required` 之外的 `required` | 运行态只认 `$required` / `effect.required` |
