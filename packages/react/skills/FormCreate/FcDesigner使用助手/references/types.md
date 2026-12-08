# FcDesigner 类型口径（React + antd 6 移植版）

本文是**签名与字段的权威口径**，与仓库源码同源：

| 内容 | 来源文件 |
|---|---|
| `FcDesignerProps` / `FcDesignerRef` | `web/src/modules/form-create/designer/FcDesigner.tsx` |
| `DesignerConfig` / 状态方法 | `web/src/modules/form-create/designer/state.ts` |
| 数据契约编解码 | `web/src/modules/form-create/antd/conf.ts` |
| 物料配置 | `web/src/modules/form-create/designer/config/rule/*.ts`、`config/index.ts` |

> 与 `AGENTS.md`、`rules/*.md` 的示例冲突时，以本文（进而以代码）为准。

---

## 1. 导入面

设计器组件有**三个等价入口**，都提供具名导出 `FcDesigner` 与类型 `FcDesignerProps` / `FcDesignerRef`；**推荐模块根出口**（一处拿到组件、类型、编解码、运行时与命令式工厂）：

```ts
// A. 模块根出口（推荐；README 示例同款）
import { FcDesigner, FormRuntime, designerForm } from '<相对路径>/modules/form-create';
import type { FcDesignerProps, FcDesignerRef } from '<相对路径>/modules/form-create';
import { encodeConf, encodeFields, decodeConf, decodeFields } from '<相对路径>/modules/form-create';

// B. 设计器子出口（等价；不会连带加载 pages/*）
import { FcDesigner } from '<相对路径>/modules/form-create/designer';
import type { FcDesignerProps, FcDesignerRef } from '<相对路径>/modules/form-create/designer';

// C. 直连组件文件（等价；仓库内 FormDesignerPage 用这条，此文件另带 default）
import { FcDesigner } from '<相对路径>/modules/form-create/designer/FcDesigner';
import type { FcDesignerRef } from '<相对路径>/modules/form-create/designer/FcDesigner';

// D. 命名空间形式（仍可用）
import { designer } from '<相对路径>/modules/form-create';
const FcDesigner = designer.FcDesigner;
```

- 根出口当前导出：`FcDesigner`、`FcDesignerProps`、`FcDesignerRef`、`FormRuntime`、`FormRuntimeProps`、`designerForm`、`encodeConf` / `encodeFields` / `decodeConf` / `decodeFields` / `parseFormData` / `buildFormData`、5 个页面组件、`formDesignerApi`、`designer` 命名空间。
- 只有 `designer/FcDesigner.tsx` 带 `export default`；从根出口或 `designer/` 子出口用默认导入会报错。

本仓库**没有 `@` 别名**，示例一律用相对路径。

---

## 2. `FcDesignerProps`

```ts
import type { ReactNode } from 'react';

export interface FcDesignerProps {
  /** 自定义左侧菜单（当前实现未读取，勿依赖） */
  menu?: any[];
  /** 高度：数字按 px，字符串原样作为 CSS height */
  height?: number | string;
  /** 设计器配置项，见 §4；只在首次挂载读取 */
  config?: DesignerConfig;
  /** 全局遮罩开关（当前实现未读取；逐物料的 mask 在物料配置里） */
  mask?: boolean;
  /** 界面语言：'en' | { name: string } | { t(path, option) } */
  locale?: any;
  /** 工具条「更多」下拉项：[{ label, handle }] */
  handle?: any[];
  /** 顶部自定义区（已透传给画布工具条，但工具条当前不渲染） */
  header?: ReactNode;
  /** 工具条右侧自定义区，放业务按钮（保存/发布） */
  footerHandle?: ReactNode;
  /** 预览弹窗插槽（已透传，预览弹窗当前不渲染） */
  previewSlots?: Record<string, ReactNode>;

  onActive?: (rule: any) => void;
  onCreate?: (rule: any) => void;
  onCopy?: (rule: any) => void;
  onDelete?: (rule: any) => void;
  onDrag?: (payload: any) => void;
  onSave?: (payload: { rule: string; options: string }) => void;
  onClear?: () => void;
  onChangeDevice?: (device: string) => void;
  onCopyRule?: (payload: any) => void;
  onPasteRule?: (payload: any) => void;
  onSortUp?: (payload: any) => void;
  onSortDown?: (payload: any) => void;
  onPreviewSubmit?: (...args: any[]) => void;
  onPreviewReset?: (...args: any[]) => void;
  onInputData?: (data: any) => void;
  onChangeField?: (payload: any) => void;
}
```

### 2.1 接线状态（以代码为准）

| prop | 状态 | 说明 |
|---|---|---|
| `height` | 生效 | 数字 → `Npx`；字符串原样；不传时用样式里的 `height:100%` |
| `config` | 生效 | 见 §4；**首次挂载后变更无效** |
| `footerHandle` | 生效 | 渲染在画布工具条右侧 |
| `handle` | 生效 | `designer.triggerHandle(item)` → `item.handle()` |
| `locale` | 生效 | 字符串 / `{name}` / `{t}` 三形态 |
| `onActive` `onCreate` `onCopy` `onDelete` `onDrag` `onSave` `onClear` `onChangeDevice` `onInputData` | 生效 | 触发点见 §11 |
| `onCopyRule` `onPasteRule` `onSortUp` `onSortDown` | 已实现、默认不触发 | 只在 `bundle.bindHotkey()` / `bundle.bindPaste()` 内 `emit`；这两个方法当前没有挂键盘/粘贴监听，仓库内无调用点 |
| `onPreviewSubmit` `onPreviewReset` | 未接线 | 状态层有 `previewSubmit/previewReset` 方法，预览弹窗未调用 |
| `onChangeField` | 未接线 | 字段控件会 `emit('changeField')`，但设计器上下文未提供 `emit`，回调不会执行 |
| `menu` `mask` `header` `previewSlots` | 未接线 | 类型保留，实现未消费 |

---

## 3. `FcDesignerRef`

`forwardRef` + `useImperativeHandle` 暴露的**完整**对外方法集（30 项），没有隐藏方法。

```ts
export interface FcDesignerRef {
  getOption: () => Record<string, any>;
  setOption: (opt: any) => void;
  getRule: () => any[];
  setRule: (rules: any) => void;
  getJson: () => string;
  getHtml: () => string;
  getSQL: () => any[];
  getFormData: () => Record<string, any>;
  setFormData: (data: any) => void;
  addComponent: (component: any) => void;
  addDragRule: (component: any) => void;
  addMenu: (menu: any) => void;
  setMenuItem: (name: string, list: any[]) => void;
  appendMenuItem: (name: string, item: any) => void;
  removeMenuItem: (item: any) => void;
  undo: () => void;
  redo: () => void;
  save: () => void;
  openPreview: () => void;
  clearDragRule: () => void;
  toolHandle: (rule: any, event: string) => void;
  toolHidden: (rule: any) => void;
  triggerActive: (rule: any) => void;
  setDevice: (device: string) => void;
  setBaseRuleConfig: (...args: any[]) => void;
  setComponentRuleConfig: (...args: any[]) => void;
  setValidateRuleConfig: (...args: any[]) => void;
  setFormRuleConfig: (...args: any[]) => void;
  refreshSQL: () => void;
  getSQLDiff: (oldSql?: any) => any[];
}
```

| 方法 | 真实签名（实现） | 语义与副作用 |
|---|---|---|
| `getOption()` | `() => Record<string, any>` | 取表单级配置对象；已把 `_submitBtn/_resetBtn` 还原为 `submitBtn/resetBtn`，把 `_event` 展开成 `onSubmit/onReset/...`，剔除空值；有「录入数据」时带 `formData` |
| `setOption(opt)` | `(opt: object \| string) => void` | 与 `config.formOptions` 合并后写入（`form` 子键深合并，传入优先）；重置 `inputForm.data` |
| `getRule()` | `() => any[]` | 深拷贝导出顶层规则；内部壳（`DragTool`/`DragBox`）、`_menu`、`_fc_id` 等已剥离 |
| `setRule(rules)` | `(rules: any[] \| string \| null) => void` | 字符串走 `parseJson`，对象深拷贝；重建画布根规则、清空选中、`updateTree()` |
| `getJson()` | `() => string` | `toJson(getRule())`，函数被包成 `[[FORM-CREATE-PREFIX-…-FORM-CREATE-SUFFIX]]` |
| `getHtml()` | `() => string` | 用当前规则 + option 生成 HTML 模板字符串 |
| `getSQL()` | `() => any[]` | 生成建表/改表 SQL 语句数组（元素含 `sql`） |
| `getSQLDiff(oldSql?)` | `(oldSql?: any[]) => any[]` | 与基线（`oldSql` 或内部快照）比较后的变更语句 |
| `refreshSQL()` | `() => void` | `setTimeout(0)` 记录当前 SQL 为基线 |
| `getFormData()` / `setFormData(data)` | `() => object` / `(data: object) => void` | 「录入数据」模式的数据（**不是**运行态表单值） |
| `addComponent(c)` / `addDragRule(c)` | `(c: DragRule \| DragRule[]) => void` | 物料注册：写入 `dragRuleList` 并 `appendMenuItem` 到 `c.menu`；不涉及运行态组件注册 |
| `addMenu(menu)` | `(menu: Menu) => void` | 同名替换；否则 `before` 为真插头部，否则尾部追加 |
| `setMenuItem(name, list)` | `(name: string, list: any[]) => void` | 整体替换某分组的 `list` |
| `appendMenuItem(name, item)` | `(name: string, item: any \| any[]) => void` | 往某分组追加 |
| `removeMenuItem(item)` | `(item: any) => void` | 传组件名或组件对象，从所有分组里移除 |
| `undo()` / `redo()` | `() => void` | 操作记录前后翻页（记录上限 20 条，写操作节流 3s） |
| `save()` | `() => void` | `emit('save', { rule: getJson(), options: getOptionsJson() })`；与内置保存按钮同路径 |
| `openPreview()` | `() => void` | 打开预览弹窗（页签由 `config.previewTabs` / `showPreview*` 决定） |
| `clearDragRule()` | `() => void` | `setRule([])` + 记一条操作 + `emit('clear')` |
| `toolHandle(rule, event)` | `(rule, 'delete' \| 'copy' \| 'create' \| 'addChild') => void` | 字段工具按钮统一入口 |
| `toolHidden(rule)` | `(rule) => void` | 切换字段隐藏（写 `_hidden` 与外壳 `props.hidden`） |
| `triggerActive(rule)` | `(rule \| field \| name \| _fc_id) => void` | 选中字段（字符串会先在结构树里查） |
| `setDevice(device)` | `('pc' \| 'pad' \| 'mobile') => void` | 切换画布宽度档位并 `emit('changeDevice')` |
| `setBaseRuleConfig(rule, append?)` | `(...args) => void` | 运行时替换基础面板规则（等价 `config.baseRule`） |
| `setComponentRuleConfig(name, rule, append?)` | `(...args) => void` | 运行时替换某物料属性面板规则（等价 `config.componentRule[name]`） |
| `setValidateRuleConfig(rule, append?)` | `(...args) => void` | 运行时替换校验面板规则 |
| `setFormRuleConfig(rule, append?)` | `(...args) => void` | 运行时替换表单配置面板规则 |

### 3.1 只在状态 bundle 上、**不在** `ref` 上的方法

需要这些能力时，要么由页面自行保存 bundle，要么按 `FcDesigner二开助手` 扩 `FcDesignerRef`。

| 方法 | 语义 |
|---|---|
| `getOptions()` / `getOptionsJson()` | 与 `getOption()` 同源；`getOptionsJson()` 是**单个对象**的 JSON 字符串（`getJson()` 是**数组**字符串，两者不可互换） |
| `getDescription()` / `getFormDescription()` | 结构树 / 仅表单结构树 |
| `clearActiveRule()` | 清空选中态（右栏回到表单配置） |
| `openInputData(flag?)` / `inputSave()` / `inputReset()` / `inputClear()` | 「录入数据」模式开关与保存/重置/清空 |
| `closePreview()` / `copyCode(text)` | 关预览、复制预览源码 |
| `prevOperationRecord()` / `nextOperationRecord()` | 操作记录（`undo/redo` 的实现体） |
| `clickMenu(menu)` | 点击物料（含「容器内追加」逻辑） |
| `dragMenu/dragAdd/dragEnd/dragPut/dragStart/dragUnchoose` | 拖拽落点协议 |
| `makeRule/loadRule/parseRule/mergeRule` | 规则构造与导入导出 |
| `getConfig(key, def?)` / `configFormOrderStyle()` | 读配置 / 右栏区块顺序 |
| `menuList()` / `removeMenu(name)` / `getPropsRule(rule)` | 菜单与属性规则 |
| `fields()` / `getTitle(rule)` / `findRule(id)` | 字段列表、标题、按 id 查规则 |
| `refreshCanvas()` / `refreshCanvasTree()` | 刷新画布 / 重建画布根规则后刷新 |
| `watchActiveRule()` / `unWatchActiveRule()` / `notifyActiveRule()` | 选中态变更时的面板同步钩子 |
| `bindHotkey(event)` / `bindPaste(content)` | 快捷键与 `FormCreate:` 前缀粘贴（**未接线**，可自行调用） |
| `config.baseRuleList` / `baseRuleList` … | 预装配的四套面板规则列表（`formRuleList`/`baseRuleList`/`styleRuleList`/`validateRuleList`） |

> bundle 是 `createDesignerState()` 的返回值（`DesignerStateBundle`）。开发态下 `FcDesigner` 会把它挂到 `window.__fcDesigner`（仅 `import.meta.env.DEV`），可用于控制台/自动化验收。

---

## 4. `DesignerConfig`

与 `designer/state.ts` 的 `DesignerConfig` 完全一致（含索引签名，允许扩展键）：

```ts
export interface DesignerConfig {
  fieldReadonly?: boolean;
  hiddenMenu?: string[];
  hiddenItem?: string[];
  hiddenDragMenu?: boolean;
  hiddenDragBtn?: boolean;
  configFormOrder?: string[];
  collapseMenu?: string[];
  formOptions?: Record<string, any>;
  baseRule?: any;
  componentRule?: Record<string, any>;
  validateRule?: any;
  formRule?: any;
  updateDefaultRule?: Record<string, any>;
  device?: string;
  updateConfigOnBlur?: boolean;
  showStyleForm?: boolean;
  showPropsForm?: boolean;
  showControl?: boolean;
  hiddenFormConfig?: string[];
  disabledFormConfig?: string[];
  localeOptions?: any[];
  switchType?: any;
  checkFieldUnique?: boolean;
  showLanguage?: boolean;
  fontFamily?: any[];
  autoActive?: boolean;
  hiddenItemConfig?: Record<string, any>;
  disabledItemConfig?: Record<string, any>;
  beforeActiveRule?: (ctx: { rule: any }) => boolean | undefined;
  relationField?: boolean;
  fieldLeafSelectable?: boolean;
  fieldList?: any[];
  [key: string]: any;
}
```

### 4.1 实现会读取、但接口未显式声明的键

（靠索引签名传入，`state.ts` / `shell/*` 实际消费）

| 键 | 读取位置 | 默认 |
|---|---|---|
| `allowDrag` / `denyDrag` / `checkDrag` | `state.checkAllowDrag` / `checkDrag` | 无 |
| `componentPermission` | `state.getPermission` | 无 |
| `beforeRemoveRule` | `state.handleRemoveBefore` | 无 |
| `appendConfigData` | `state.updateRuleFormData` | 无 |
| `previewTabs` | `state.isPreviewTabVisible` | `['form','component','html','sql']` |
| `showPreviewForm` / `showPreviewComponent` / `showPreviewHtml` / `showPreviewSql` | `shell/PreviewModal.tsx` | `true` |
| `showMenuBar` / `showLanguage` / `showJsonPreview` | `shell/LeftModuleBar.tsx` | `true` |
| `showDevice` / `showSaveBtn` / `showPreviewBtn` / `showInputData` | `shell/CanvasToolbar.tsx` | `true` / **`false`** / `true` / `true` |
| `showConfig` / `showFormConfig` / `showComponentName` / `showCustomProps` / `nameReadonly` | `shell/RightPanel.tsx` | `true` / `true` / `true` / `true` / **`true`（只读）** |
| `showBaseForm` / `showEventForm` / `showValidateForm` / `validateOnlyRequired` | `state.toolActive` | `true` / `true` / `true` / `false` |
| `autoResetName` / `autoResetField` | `state.replaceField` / `bindPaste` | `true` |
| `mask` | `state.makeRule`（全局遮罩兜底） | 无 |
| `updateDefaultRule` | `state.makeRule` | 无 |

> 默认值判定统一走 `getConfig(key, def)`：**config 显式值 → `getConfigDefault(key)` → 调用方兜底**。

---

## 5. 规则（rule）类型

`rule` 同时承载**运行时语义**与**设计态标记**；设计态标记在 `getRule()`/`getJson()` 导出时被剥掉。

```ts
export interface FcRule {
  // ---- 运行时键（会落库，键名不可改）----
  type?: string;
  field?: string;
  title?: string;
  info?: string;
  name?: string;
  $required?: boolean;                 // 必填标记（不是 required）
  props?: Record<string, any>;
  effect?: Record<string, any>;
  attrs?: Record<string, any>;
  style?: Record<string, any>;
  class?: string | string[];
  wrap?: Record<string, any>;          // 常用 wrap.labelCol.style.width
  id?: string;
  slot?: string;
  modelField?: string;                 // 受控字段名（antd 侧为 'value'）
  children?: Array<FcRule | string>;
  options?: any[];
  validate?: any[];
  control?: any[];
  computed?: Record<string, any>;
  on?: Record<string, (...args: any[]) => any>;
  hidden?: boolean;
  display?: boolean;
  // ---- 设计态标记（只在设计器内部活着）----
  _fc_id?: string;
  _fc_drag_tag?: string;
  _menu?: Record<string, any>;
  // 省略：DragTool / DragBox / __fc__ / _config 等内部结构
  [key: string]: any;
}
```

| 键 | 谁写 | 说明 |
|---|---|---|
| `_fc_drag_tag` | `makeRule` | 物料名；`setRule` 靠它反查物料配置恢复右栏；**真实物料导出时保留**，未知物料（`'_'`）导出时删除 |
| `_fc_id` | `makeRule` | 规则实例 id（`id_` + 自增），选中态与面板重建 key |
| `_menu` | `makeRule` | 物料配置快照 + `_get()`；导出时删除 |
| `__fc__` | 渲染层 | 运行时上下文（parent/children/api），不进 `fields` |
| `_control` `_hidden` `_display` `_on` `_computed` `_hook` | 面板编辑 | 导出时还原成无下划线的同名键 |

### 5.1 函数字段的序列化

`getJson()` / `encodeFields()` / `save()` 走 `toJson`：函数被包成 `[[FORM-CREATE-PREFIX-<源码>-FORM-CREATE-SUFFIX]]`；读取时 `parseJson` 用 `new Function` 还原。另有四种快捷字符串：

| 前缀 | 形态 |
|---|---|
| `[[FORM-CREATE-PREFIX-…-FORM-CREATE-SUFFIX]]` | 完整序列化形态（`toJson` 产出） |
| `$FN:` | 函数表达式源码，如 `$FN:function(a){return a}` |
| `$FNX:` | 函数体快捷写法（自动包成「单参数（上下文对象）」的函数） |
| `$EXEC:` | 立即执行表达式 |
| `$GLOBAL:` | 引用全局事件（`getGlobalEvent(name)`） |

> 结论：函数可以写在规则里，但**闭包变量会丢**（还原时只按源码重建）。

---

## 6. `option`（表单级配置）类型

```ts
export interface FcOption {
  form?: Record<string, any>;                       // layout/labelAlign/size/labelCol/wrapperCol…
  submitBtn?: boolean | { show?: boolean; innerText?: string; [k: string]: any };
  resetBtn?: boolean | { show?: boolean; innerText?: string; [k: string]: any };
  formData?: Record<string, any>;                    // 「录入数据」保存后的默认值
  global?: Record<string, any>;                      // 运行时全局默认（字段级兜底）
  globalData?: Record<string, any>;
  globalVariable?: Record<string, any>;
  globalEvent?: Record<string, any>;
  globalClass?: Record<string, any>;
  language?: Record<string, Record<string, string>>;
  onSubmit?: (formData: Record<string, any>, api: any) => void;
  onReset?: (...args: any[]) => void;
  onCreated?: (...args: any[]) => void;
  onMounted?: (...args: any[]) => void;
  onBeforeUnmount?: (...args: any[]) => void;
  onReload?: (...args: any[]) => void;
  onChange?: (...args: any[]) => void;
  beforeSubmit?: (formData: Record<string, any>) => Promise<any> | any;
  beforeFetch?: (fetchConfig: any, data: any) => any;
  [key: string]: any;
}
```

| 事实 | 位置 |
|---|---|
| `setOption` 会插入默认 `form`（`layout:'horizontal'`、`labelAlign:'right'`、`size:'middle'`、`colon:false`、`labelCol.style.width:'125px'`、`wrapperCol.span:24`），再被 `config.formOptions.form` 与传入 `form` 覆盖 | `state.setOption` |
| 面板里编辑提交/重置按钮写的是 `_submitBtn` / `_resetBtn`，`getOption()` 时还原成 `submitBtn` / `resetBtn` | `state.setOption` / `getOption` |
| 事件面板写的回调存在 `_event`，`getOption()` 展开回顶层键 | 同上 |
| `getOption()` 会删空值、空对象、空的多语言条目 | 同上 |
| `conf` 就是 `toJson(getOption())` | `antd/conf.ts` `encodeConf` |

---

## 7. 物料（DragRule）类型

`state.ts` 实际读取的字段：

```ts
export interface DragRule {
  name: string;                        // 物料唯一名，同时作为 _fc_drag_tag
  label?: string;                      // 左栏显示名（缺文案时回落）
  icon?: string;                       // designer/style/icon.css 的类名
  menu?: string;                       // main | subform | aide | layout（缺省则不进左栏）
  input?: boolean;                     // 输入型：无 field 时自动分配；参与基础/校验面板
  subForm?: 'array' | 'object';
  drag?: boolean | string;             // 容器：内部生成 DragBox 列表
  inside?: boolean;                    // 自身包进 DragTool（格子类）
  dragBtn?: boolean;                   // 是否显示移动把手
  mask?: boolean;                      // 是否显示遮罩
  handleBtn?: boolean | Array<'create' | 'copy' | 'addChild' | 'delete'>;
  tool?: boolean;                      // false = 不要 DragTool 外壳
  only?: boolean;                      // 整表单只能一个
  maxChildren?: number;                // 容器容量
  allowDragTo?: string | string[];     // 只允许落到这些容器
  allowDrag?: any;                     // 容器可拖入的 { item, menu }
  denyDrag?: any;
  checkDrag?: (ctx: any) => boolean;
  children?: string;                   // 默认子物料名（如 row → col）
  childrenLen?: number;                // 默认造几个子规则（缺省 1）
  component?: any;                     // 直接写死 rule.component（高级）
  languageKey?: string[];              // 多语言键，写进 formOptions.language
  hiddenBaseField?: string[];          // 基础面板额外隐藏字段
  event?: Array<string | { name: string; info: string }>;
  validate?: string[] | 'required' | boolean;
  sqlType?: string | ((rule: any) => string);
  rule(arg: { t: (k: string, o?: any) => string }): any;
  props?(rule: any, arg: { t: any; api: any }): any[];
  watch?: Record<string, (ctx: { field: string; value: any; api: any; rule: any; ctx: any }) => void>;
  loadRule?(rule: any): void;          // 载入历史规则时迁移
  parseRule?(rule: any): void;         // 导出时改写
  [key: string]: any;
}
```

---

## 8. 菜单类型

```ts
export interface MenuItem {
  name: string;        // 物料名
  label?: string;
  icon?: string;
  [key: string]: any;
}

export interface Menu {
  name: string;        // 分组 id
  title?: string;      // 分组标题（locale 缺 menu.<name> 时回落）
  list?: MenuItem[];
  before?: boolean;    // addMenu 时插到最前
  hidden?: boolean;    // collapseMenu 初始化会写
  [key: string]: any;
}
```

内置 4 个分组（`designer/config/menu.ts`）：`main`（基础组件）、`subform`（子表单组件）、`aide`（辅助组件）、`layout`（布局组件）。

---

## 9. 字段候选与表单列表

```ts
export interface FieldItem {
  value: string;
  label: string;
  icon?: string;
  disabled?: boolean;
  /** 选中该字段时写回当前规则 */
  update?: {
    required?: boolean;
    disabled?: boolean;
    info?: string;
    title?: string;
    props?: Record<string, any>;
  };
  children?: FieldItem[];
}

/** 多表单列表：类型保留，当前设计器未读取（`props.menu`/`list` 未接线） */
export interface FormItem {
  label: string;
  disabled?: boolean;
  rule?: string | any[];
  options?: string | Record<string, any>;
  children?: FormItem[];
  [key: string]: any;
}
```

> `config.fieldList` 由字段控件 `designer/components/FieldInput.tsx` 读取，而该控件跑在属性面板的**独立 React 根**里（`designerForm.create()` 挂载），不继承设计器上下文。使用前按 `references/faq-runtime.md` §8 实测。

---

## 10. 状态 bundle（`DesignerStateBundle`）

```ts
import type { createDesignerState } from '<相对路径>/modules/form-create/designer/state';
export type DesignerStateBundle = ReturnType<typeof createDesignerState>;
```

返回对象包含：

| 分组 | 成员 |
|---|---|
| 状态 | `state`（MobX observable：`activeRule`/`activeId`/`children`/`dragForm`/`treeInfo`/`operation`/`preview`/`inputForm`/`device`/`version`/`formOptions`/`menuList` 相关 …）、`configRef` |
| 配置 | `getConfig`、`dragHeight`、`configFormOrderStyle`、`formMounted` |
| 菜单与物料 | `menuList`、`initMenuDefaultCollapse`、`addMenu`、`removeMenu`、`setMenuItem`、`appendMenuItem`、`removeMenuItem`、`addComponent` |
| 规则构造 | `makeChildren`、`makeDrag`、`makeDragRule`、`makeRule`、`loadRule`、`parseRule`、`mergeRule`、`tidyRuleConfig`、`replaceField`、`batchReplaceField`、`batchReplaceName`、`batchReplaceUni` |
| 规则读写 | `setRule`、`getRule`、`getJson`、`getOption`、`getOptions`、`getOptionsJson`、`setOption`（= `setOptions`）、`mergeOptions`、`updateOptionsValue`、`flatOptionValue` |
| 选中与面板 | `toolActive`、`triggerActive`、`clearActiveRule`、`findRule`、`getTitle`、`getPropsRule`、`updateRuleFormData`、`handleChange`、`baseChange`、`propChange`、`styleChange`、`validateChange`、`propRemoveField`、`formOptChange`、`customActive`、`customFormChange`、`watchActiveRule`、`unWatchActiveRule`、`notifyActiveRule` |
| 面板规则替换 | `setBaseRuleConfig`、`setComponentRuleConfig`、`setValidateRuleConfig`、`setFormRuleConfig` |
| 拖拽 | `dragStart`、`dragAdd`、`dragEnd`、`dragPut`、`dragUnchoose`、`dragMenu`、`checkDrag`、`checkAllowDrag`、`checkDragToContainer`、`checkOnly`、`handlers`、`getParent`、`getTrueRule`、`getPermission` |
| 结构 | `updateTree`、`findTree`、`getTreeInfo`、`getDescription`、`getFormDescription`、`getSubFormDescription`、`getSubFormChildren`、`fields` |
| 工具栏 | `setDevice`、`toolHidden`、`toolHandle`、`triggerHandle`、`save`、`handleSave`、`clearDragRule`、`copyName`、`updateName`、`changeName` |
| 操作记录 | `addOperationRecord`、`addOperationRecordThrottle`、`prevOperationRecord`、`nextOperationRecord`、`useOperationRecord`、`undo`、`redo` |
| 录入数据 | `openInputData`、`inputSave`、`inputReset`、`inputClear`、`getFormData`、`setFormData` |
| 预览与导出 | `openPreview`、`closePreview`、`isPreviewTabVisible`、`getDefaultPreviewStatus`、`getHtml`、`getSQL`、`getSQLDiff`、`refreshSQL`、`copyCode` |
| 画布刷新 | `refreshCanvas`、`refreshCanvasTree` |
| 剪贴板/快捷键 | `bindHotkey`、`bindPaste` |
| 事件通道 | `changeEvent`、`handleDragenter`、`handleDragleave`、`handleDrop`、`previewSubmit`、`previewReset` |
| 预装配规则 | `formRuleList`、`baseRuleList`、`styleRuleList`、`validateRuleList` |

---

## 11. 事件回调映射

`FcDesignerProps` 的回调由 `emitToProps` 按事件名转发：

| `emit(event, payload)` | prop |
|---|---|
| `active` | `onActive` |
| `create` | `onCreate` |
| `copy` | `onCopy` |
| `delete` | `onDelete` |
| `drag` | `onDrag` |
| `save` | `onSave` |
| `clear` | `onClear` |
| `changeDevice` | `onChangeDevice` |
| `copyRule` | `onCopyRule` |
| `pasteRule` | `onPasteRule` |
| `sortUp` / `sortDown` | `onSortUp` / `onSortDown` |
| `previewSubmit` / `previewReset` | `onPreviewSubmit` / `onPreviewReset` |
| `inputData` | `onInputData` |
| `changeField` | `onChangeField` |

未映射到 prop 的内部事件：`dragenter`、`dragleave`、`drop`（走 `state.bus`）。

---

## 12. 与上游设计器签名的差异（照抄时先看这张表）

| 上游写法 | 本移植版 |
|---|---|
| `getHTML()` | **`getHtml()`** |
| `getTemplate()` / `getSFC()` | **不存在**（不导出模板/SFC） |
| `setOptions()` / `mergeOptions()` / `getOptions()` / `getOptionsJson()` / `getDescription()` / `getFormDescription()` / `clearActiveRule()` / `openInputData()` | 在 bundle 上，**不在 `FcDesignerRef`** |
| `setGlobalData()` / `setGlobalEvent()` / `setGlobalClass()` / `setGlobalVariable()` / `openGlobalFetchDialog()` / `openGlobalEventDialog()` / `openGlobalClassDialog()` | **不存在** |
| `FcDesigner.component()` / `FcDesigner.addMenu()` / `FcDesigner.addDragRule()` / `FcDesigner.setFormula()` / `FcDesigner.setBehavior()`（静态原型） | **不存在**；等价能力用 `ref.addComponent/addMenu` 与 `designer/components/index.ts` 的 `addComponent(id, runtime, canvasView)` |
| `props.mask` / `props.menu` / `props.header` / `props.previewSlots` | 类型保留，**未接线** |
| `config.hotKey` / `exitConfirm` / `showPrintBtn` / `showImportBtn` / `showTemplate` / `showAdvancedForm` / `showSaveFieldBtn` / `showGridLine` / `showQuickLayout` / `theme` / `useTemplate` / `showLabelConfig` / `showVariable` / `showPageManage` | **未消费**（写进 config 不会报错，但也没有效果） |
| `api.message()` / `api.confirm()` | 运行态 API 里**没有**；提示与确认用 antd 6 的 `message` / `Modal.confirm`（或 antd `App` 上下文的钩子，见 `rules/api-message.md`） |

---

## 13. 维护约定

- 改 `FcDesigner.tsx` 的 props/ref、或 `state.ts` 的 `DesignerConfig`，必须同步本文与 `AGENTS.md` 的对应表。
- 本文只写**代码里读得到**的键；不确定就 `grep` 源码，不要按上游文档补。
