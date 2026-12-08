# FcDesigner安装助手

**版本** 2.0.0
React + antd 6 移植版 FcDesigner 的接入与排障手册

> **说明**：本文档供 Agent 一次性加载，用来回答「怎么把本仓库的 FcDesigner 接进 React 页面」「为什么白屏」「config / ref 怎么用」。事实来源是本仓库 `web/src/modules/form-create`（代码为准），与文档冲突时以代码为准并回写本文。

---

## 摘要

本仓库的 FcDesigner 不是 npm 包、不是发行目录、不是插件：它是 `web/src/modules/form-create/designer` 里的一个 **React 组件**（`FcDesigner`），配一个 **ref 接口**（`FcDesignerRef`）。接入动作只有三件事：**import 组件 → 渲染并挂 ref → 用 ref 读写规则**。所有「安装」类问题在本仓库都收敛为：依赖是否齐、导入路径是否正确、ref 时机是否对、样式是否随组件加载。

## 目录

- [1. 目标与范围](#1-目标与范围)
- [2. 事实基线](#2-事实基线)
- [3. 依赖与环境](#3-依赖与环境)
- [4. 模块导入面](#4-模块导入面)
- [5. 组件 props](#5-组件-props)
- [6. config 配置项](#6-config-配置项)
- [7. ref 方法](#7-ref-方法)
- [8. 生命周期与时序](#8-生命周期与时序)
- [9. 数据契约与保存发布](#9-数据契约与保存发布)
- [10. 路由与权限接入](#10-路由与权限接入)
- [11. 样式接入](#11-样式接入)
- [12. Vite 与 TypeScript 约束](#12-vite-与-typescript-约束)
- [13. 网络与身份头](#13-网络与身份头)
- [14. 验证清单](#14-验证清单)
- [15. 排障手册](#15-排障手册)
- 16. 与上游官方 skill 的差异（见文末同名小节）
- [17. 与其它 skill 的边界](#17-与其它-skill-的边界)
- [18. 维护约定](#18-维护约定)

---

## 1. 目标与范围

本文覆盖「把设计器接进页面」这一类问题：

- 组件从哪 import（根出口 / designer 子出口 / 直连文件都行）、以及三类真实导入错误；
- `FcDesignerProps` 每个属性的真实行为（哪些是接通了的、哪些只是类型里有）；
- `DesignerConfig` 的常用键与默认值，以及「config 只在首次挂载生效」这条硬约束；
- `FcDesignerRef` 全部方法签名；
- 首屏回显、`ref` 就绪时机、弹窗内渲染、卸载清理；
- 样式为什么不用引、为什么必须引 antd 样式；
- 白屏 / 空白 / 高度塌陷 / 图标方块 / 表单空白 的定位顺序。

不覆盖（见 §17 分流）：`rule` / `option` 的写法与联动校验、物料与菜单的二次扩展、移植源码本身的修改、运行时渲染（`FormRuntime`）的细节。

## 2. 事实基线

| 项 | 值 |
| --- | --- |
| 设计器源码 | `web/src/modules/form-create/designer/` |
| 组件文件 | `designer/FcDesigner.tsx`（props 与 ref 定义都在这） |
| 状态层 | `designer/state.ts`（`createDesignerState`，约 2,200 行，MobX `observable`） |
| 外壳组件 | `designer/shell/`（`LeftModuleBar`、`MenuPanel`、`CanvasToolbar`、`RightPanel`、`PreviewModal`） |
| 样式汇总 | `designer/styles.ts`（被 `FcDesigner.tsx` 直接 `import './styles'`） |
| 运行时实例 | `designer/utils/form.ts`（`viewForm = antdFormCreate()`、`designerForm = viewForm.factory()`） |
| 真实接入页 | `web/src/modules/form-create/pages/FormDesignerPage.tsx` |
| 模块出口 | `web/src/modules/form-create/index.ts`（根出口：`FcDesigner`/`FcDesignerProps`/`FcDesignerRef`、页面、编解码、`formDesignerApi`、`FormRuntime`、`designerForm`，另有 `designer` 命名空间） |
| 技术栈 | React 18.3 + antd 6.7 + TypeScript 5.6 + Vite 5 |
| 上游版本 | form-create `v3.3.6`、form-create-designer `v3.6.0`（只转译，不新增能力） |
| 数据契约 | `conf`（option 的 JSON 字符串）+ `fields`（每个顶层 rule 一个 JSON 字符串） |

设计器**不自带** antd 适配层之外的运行时：`designerForm` 与 `viewForm` 在模块加载时就已用 `antdFormCreate()` 装配好，页面不需要（也不能）再注册一遍。

## 3. 依赖与环境

### 3.1 宿主必须已有

| 依赖 | 版本 | 谁在用 |
| --- | --- | --- |
| `antd` | `^6.7.2` | 设计器全部 UI；6.x 属性（如 `destroyOnHidden`） |
| `react` / `react-dom` | `^18.3.1` | 组件；core 的 `createRoot` + `flushSync` |
| `mobx` / `mobx-react-lite` | `^7.1.8` / `^5.1.4` | 设计器状态与重渲染 |
| `@dnd-kit/core` / `@dnd-kit/sortable` / `@dnd-kit/utilities` | `^6.3.1` / `^10.0.0` / `^3.2.2` | 拖拽与容器排序 |
| `@ant-design/icons` | `^6.3.4` | 上传/框架组件图标 |
| `dayjs` | `^1.11.13` | core `frame/util` |
| `react-router-dom` | `^6.28.0` | 模块自带 `pages/*` 需要；**从根出口导入 `FcDesigner` 会连带加载这些页面**，所以会间接依赖它。只接设计器时用 designer 子出口可完全避开 |

### 3.2 明确不要做的事

- 不要 `pnpm add` `form-create`、`form-create-designer`、`@form-create/*`——本移植版不依赖它们，装了也不会被引用。
- 不要找发行目录（`dist/`）、不要引 CDN 脚本、不要找移动端设计器包：仓库里都没有。
- 不要做全局注册（设计器不是插件），也不要为它准备 UI 库的分支适配：UI 只有 antd 6。

### 3.3 环境自检

```bash
cd web
pnpm typecheck                 # TS 5.6 + strict，改完 TSX 必跑
pnpm dev                       # Vite 5，默认 5173
node node_modules/vitest/vitest.mjs run --project=dom   # 触及组件/DOM 时
```

## 4. 模块导入面

### 4.1 正确写法（四条都成立）

```tsx
// A. 根出口（模块 index.ts，推荐：一处拿到组件、类型、编解码、API）
import { FcDesigner, type FcDesignerRef } from '../modules/form-create';

// B. designer 子出口（只接设计器时更聚焦，不会一并加载 pages/*）
import { FcDesigner, type FcDesignerRef } from '../modules/form-create/designer';

// C. 直连组件文件（仓库内 FormDesignerPage 用的就是这条；此文件同时有 default 导出）
import { FcDesigner } from '../modules/form-create/designer/FcDesigner';
import type { FcDesignerRef } from '../modules/form-create/designer/FcDesigner';

// D. designer 命名空间（历史写法，仍可用）
import { designer } from '../modules/form-create';
const { FcDesigner } = designer;
```

两处出口都是**具名导出**，来源分别是：

```ts
// web/src/modules/form-create/index.ts（根出口，当前已包含）
export { FcDesigner } from './designer/FcDesigner';
export type { FcDesignerProps, FcDesignerRef } from './designer/FcDesigner';

// designer/index.ts（子出口）
export { FcDesigner } from './FcDesigner';
export type { FcDesignerProps, FcDesignerRef } from './FcDesigner';
```

唯一的实际差别：**根出口会连带加载 `pages/*`**（`FormListPage` 等），这些页面 import `react-router-dom`。所以"只渲染设计器、宿主没有路由依赖"时，用 B/C 更稳；用 A 则宿主需要已装 `react-router-dom`。

### 4.2 真实会报错的三种导入写法

根出口与 designer 子出口都能拿到 `FcDesigner`，报错只发生在下面三类：

```tsx
// ✗ 1) 相对层级错（假设文件在 web/src/pages/Foo.tsx）
import { FcDesigner } from '../form-create';
// Vite: Failed to resolve import "../form-create"；TS: Cannot find module

// ✗ 2) 导出名拼错（大小写 / 少字母）
import { Fcdesigner } from '../modules/form-create';
// does not provide an export named 'Fcdesigner'

// ✗ 3) 用默认导入取组件（根出口与子出口都没有 default）
import FcDesigner from '../modules/form-create';
// does not provide an export named 'default'
```

只有 `designer/FcDesigner.tsx` 这一个文件自带 `export default FcDesigner`，所以 `import FcDesigner from '../modules/form-create/designer/FcDesigner'` 是合法的——但**不要**对 `../modules/form-create` 或 `../modules/form-create/designer` 这么做。

### 4.3 同模块其它公开能力

```tsx
// 根出口一次拿全：编解码 + HTTP 封装 + 页面组件 + 运行时 + 命令式工厂
import {
  encodeConf, encodeFields, decodeConf, decodeFields,   // conf/fields 编解码
  formDesignerApi,                                       // HTTP 封装
  FormRuntime,                                           // 只渲染不设计
  designerForm,                                          // 命令式工厂
  FormDesignerPage, FormListPage, FormFillPage, FormDataDetailPage, FormFillListPage,
} from '../modules/form-create';

// 也可以按真实文件路径精确引入（不拉入 pages/*）
import { designerForm } from '../modules/form-create/designer/utils/form';
import { FormRuntime } from '../modules/form-create/runtime/FormRuntime';
```

### 4.4 相对路径层级

仓库**没有** `@` 别名（`web/tsconfig.json` 无 `paths`，`web/vite.config.ts` 无 `resolve.alias`）。所有示例用相对路径：

| 你的文件 | 根出口 | designer 子出口 |
| --- | --- | --- |
| `web/src/pages/Foo.tsx` | `../modules/form-create` | `../modules/form-create/designer` |
| `web/src/pages/a/Foo.tsx` | `../../modules/form-create` | `../../modules/form-create/designer` |
| `web/src/modules/form-create/pages/Foo.tsx` | `..` | `../designer` |

## 5. 组件 props

`FcDesignerProps`（`designer/FcDesigner.tsx`）逐项真实行为：

| prop | 类型 | 状态 | 行为 |
| --- | --- | --- | --- |
| `height` | `number \| string` | 生效 | 数字 → `Npx`，字符串原样透传为 CSS `height`（同时 `flex:'initial'`）；不传则沿用 CSS `height:100%; min-height:500px` |
| `config` | `DesignerConfig` | 生效 | 面板/工具条/默认规则开关。**只在首次渲染时读取**（见 §6.3） |
| `footerHandle` | `ReactNode` | 生效 | 渲染在画布工具条右侧（`_fc-m-tools-r`），放「保存」等业务按钮 |
| `handle` | `any[]` | 生效 | 工具条「更多」下拉：元素形如 `{ label, handle }`，点击调 `designer.triggerHandle(item)` |
| `locale` | `any` | 生效 | 三形态：语言名（`'en'`）、`{ name: 'en' }`、或带 `t(path, option)` 的对象。每次渲染经 `localeRef` 读取，切换语言不需要重挂载 |
| `onActive` | `(rule) => void` | 生效 | 选中字段时 |
| `onCreate` / `onCopy` / `onDelete` | `(rule) => void` | 生效 | 新增 / 复制 / 删除字段 |
| `onDrag` | `(payload) => void` | 生效 | 拖入物料（`{ item, dragRule }`） |
| `onSave` | `({ rule, options }) => void` | 生效 | **仅内置保存按钮**（`showSaveBtn: true`）触发；用 `footerHandle` 自定义按钮时不触发 |
| `onClear` | `() => void` | 生效 | 清空画布（工具条「清空」确认后） |
| `onChangeDevice` | `(device) => void` | 生效 | 设备切换（`pc` / `pad` / `mobile`） |
| `onCopyRule` / `onPasteRule` | `(payload) => void` | 生效 | 快捷键复制/粘贴规则 |
| `onSortUp` / `onSortDown` | `(payload) => void` | 生效 | 快捷键上/下移 |
| `onPreviewSubmit` / `onPreviewReset` | `(...args) => void` | 生效 | 预览表单提交/重置 |
| `onInputData` | `(data) => void` | 生效 | 「录入数据」保存 |
| `header` | `ReactNode` | **未接线** | 已透传给 `CanvasToolbar`，但工具条当前不渲染它 |
| `previewSlots` | `Record<string, ReactNode>` | **未接线** | 已透传给 `PreviewModal`，但预览弹窗当前不渲染插槽 |
| `menu` / `mask` | — | **未接线** | 类型中保留，当前实现未使用 |
| `onChangeField` | — | **未触发** | 状态层没有对应 `emit` |

> 结论：能用的是 `height` / `config` / `footerHandle` / `handle` / `locale` + 上表标「生效」的回调。其余不要写进示例，也不要据此承诺功能。

## 6. config 配置项

### 6.1 默认值来源

`designer/state.ts` 的 `getConfigDefault(key)` 提供缺省值，`getConfig(key, def)` 的取值顺序是：**config 显式值 → 内置默认 → 调用方兜底值**。因此「默认」一列写的是**不传 config 时的行为**。

### 6.2 全量表（按消费位置分组）

**左侧模块条**（`shell/LeftModuleBar.tsx`）

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `showMenuBar` | `true` | 设为 `false` 整条左栏模块条消失 |
| `showLanguage` | `true` | 「语言」入口 |
| `showJsonPreview` | `true` | 「JSON」预览入口 |

**画布工具条**（`shell/CanvasToolbar.tsx`）

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `showDevice` | `true` | PC / 平板 / 移动 切换 |
| `showSaveBtn` | `false` | 内置保存按钮（触发 `onSave`） |
| `showPreviewBtn` | `true` | 预览按钮 |
| `showInputData` | `true` | 「录入数据」开关 |

**右侧配置区**（`shell/RightPanel.tsx`）

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `showConfig` | `true` | 整块右栏；`false` 时右栏完全不渲染 |
| `showFormConfig` | `true` | 「表单」页签；`false` 时只剩组件属性页签 |
| `showComponentName` | `true` | 组件名称输入框 |
| `nameReadonly` | `true` | 组件名只读；传 `false` 才可编辑 |
| `showCustomProps` | `true` | 「自定义属性」入口 |
| `configFormOrder` | 上游顺序 | 区块顺序，取值含 `base` / `props` / `style` / `event` / `validate` |

**物料与字段**（`state.ts` 派生）

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `fieldReadonly` | `true` | 字段名（field）只读；传 `false` 可改（真实页面就是这么传的） |
| `hiddenMenu` | `[]` | 按菜单名隐藏左侧分组 |
| `hiddenItem` | `[]` | 按物料名隐藏单个物料 |
| `hiddenDragMenu` / `hiddenDragBtn` | `false` | 画布上的拖拽菜单/按钮 |
| `checkFieldUnique` | `true` | 字段名唯一性校验 |
| `switchType` | `[]` | 允许切换的组件类型（空 = 不允许改类型） |
| `device` | `'pc'` | 初始设备 |

**右栏分区块开关**（`baseChange` 内计算）

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `showBaseForm` | `true` | 基础（字段名/标题/提示） |
| `showPropsForm` | `true` | 属性 |
| `showStyleForm` | `true` | 样式 |
| `showEventForm` | `true` | 事件 |
| `showValidateForm` | `true` | 校验 |
| `showControl` | `true` | 联动配置（`false` 会隐藏 `_control`） |
| `validateOnlyRequired` | `false` | 校验面板只留必填 |

**行为与表单级默认**

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `autoActive` | `true` | 新增/拖入后自动选中 |
| `autoResetName` / `autoResetField` | `true` | 类型切换时自动重置名称/字段名 |
| `updateConfigOnBlur` | `true` | 属性面板失焦写回 |
| `collapseMenu` | `[]` | 默认折叠的菜单分组 |
| `formOptions` | `{ form: { layout:'horizontal', labelAlign:'right', size:'middle', colon:false, labelCol:{ style:{ width:'125px' } }, wrapperCol:{ span:24 } } }` | 表单级默认配置；`setOption` 时与传入 option 合并（传入值优先） |
| `baseRule` / `componentRule` / `validateRule` / `formRule` | 无 | 覆盖默认规则；支持数组或返回数组的函数 |
| `localeOptions` | 中/英两项 | 多语言下拉 |
| `fontFamily` | 8 个字体族 | 字体下拉 |
| `previewTabs` | 四个页签 | 预览页签与默认页签 |
| `showPreviewForm` / `showPreviewComponent` / `showPreviewHtml` / `showPreviewSql` | `true` | 单个预览页签开关 |

**高级挂点**

| 键 | 用途 |
| --- | --- |
| `allowDrag` / `denyDrag` | 按容器限制可拖入的物料 |
| `componentPermission` / `hiddenItemConfig` / `disabledItemConfig` | 按字段名/组件名/id/标签控制面板项可见与禁用 |
| `beforeActiveRule` | 选中前的拦截钩子，返回 `false` 可阻止选中 |
| `checkDrag` | 拖放合法性扩展判断（`configRef.checkDrag`） |

### 6.3 三条硬约束

1. **只在首次挂载读取**：`FcDesigner` 用 `if (!bundleRef.current) createDesignerState(configRef.current, …)`，之后不再重建。运行时换一个 `config` 对象**不会**生效 → 需要变更时改 `key` 重新挂载。
2. **可以被 `formOptions` 影响的只有表单默认项**：`setOption` 会把 `config.formOptions.form` 与传入 option 的 `form` 合并；页面通常就是靠它改 `labelCol` 宽度。
3. **config 里允许函数**（`beforeActiveRule` / `checkDrag` / `baseRule` 等），这些函数不进存储；但 `setOption` / `setRule` 的数据会被 JSON 序列化，那边不能放 DOM 节点、React 元素或循环引用。

## 7. ref 方法

`FcDesignerRef`（`designer/FcDesigner.tsx`）是 `useImperativeHandle` 暴露的完整接口，**没有**别的隐藏方法对外：

| 方法 | 签名 | 语义 |
| --- | --- | --- |
| `getOption` | `() => Record<string, any>` | 取表单级 option（已做规范化：合并 `formOptions`、还原 `submitBtn`/`resetBtn`、剔除空值） |
| `setOption` | `(opt) => void` | 接受对象**或** JSON 字符串；与 `config.formOptions` 合并后写入 |
| `getRule` | `() => any[]` | 取顶层规则数组（深拷贝） |
| `setRule` | `(rules) => void` | 接受数组**或** JSON 字符串；`null`/空值清空画布 |
| `getJson` | `() => string` | 整个规则数组的 JSON 字符串 |
| `getHtml` | `() => string` | 由当前规则生成 HTML 模板字符串 |
| `getSQL` | `() => any[]` | 由当前规则生成建表 SQL：`[{ name, sql }]` |
| `getSQLDiff` | `(oldSql?) => any[]` | 相对旧 SQL 的变更语句数组 |
| `refreshSQL` | `() => void` | 记录当前 SQL 作为基线（内部 `setTimeout(0)`） |
| `getFormData` | `() => Record<string, any>` | 「录入数据」里的数据 |
| `setFormData` | `(data) => void` | 写入「录入数据」数据 |
| `addComponent` / `addDragRule` | `(component) => void` | 追加物料到画布（两者等价） |
| `addMenu` | `(menu) => void` | 新增/替换左侧菜单分组 |
| `setMenuItem` | `(name, list) => void` | 替换某分组的物料列表 |
| `appendMenuItem` | `(name, item) => void` | 追加单个物料 |
| `removeMenuItem` | `(item) => void` | 移除物料 |
| `undo` / `redo` | `() => void` | 操作记录前进/回退 |
| `save` | `() => void` | 等价于点内置保存按钮：`emit('save', { rule: getJson(), options: getOptionsJson() })` |
| `openPreview` | `() => void` | 打开预览弹窗 |
| `clearDragRule` | `() => void` | 清空画布并触发 `onClear` |
| `toolHandle` | `(rule, event) => void` | 字段工具按钮统一入口（`delete` / `copy` / `add` …） |
| `toolHidden` | `(rule) => void` | 切换字段隐藏 |
| `triggerActive` | `(rule) => void` | 选中字段（会重建右栏面板） |
| `setDevice` | `(device) => void` | `pc` / `pad` / `mobile`，并触发 `onChangeDevice` |
| `setBaseRuleConfig` / `setComponentRuleConfig` / `setValidateRuleConfig` / `setFormRuleConfig` | `(...args) => void` | 运行时替换对应区块的规则配置 |

调用约定：

```tsx
const designer = designerRef.current;
if (!designer) return;               // 一律先判空
designer.setRule(rules);              // 写入
const json = designer.getJson();      // 读出
```

## 8. 生命周期与时序

### 8.1 ref 什么时候可用

`useImperativeHandle` 在**提交阶段**完成赋值，因此：

- render 期间 `ref.current` 必然为 `null`；
- `useEffect` 里通常已可用，但**不保证**——当设计器被条件渲染（Modal 未打开、`loading` 遮罩、`Suspense`/懒加载）时，effect 先于子树挂载跑。

真实页面（`FormDesignerPage.tsx`）的写法可以直接抄：`setTimeout(init, 0)` 起手，`ref` 为空则 50ms 重试、最多 40 次。

```tsx
useEffect(() => {
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const init = () => {
    const designer = designerRef.current;
    if (!designer) {
      if (tries++ < 40) timer = setTimeout(init, 50);
      return;
    }
    designer.setOption(decodeConf(conf));
    designer.setRule(decodeFields(fields));
  };
  timer = setTimeout(init, 0);
  return () => { if (timer) clearTimeout(timer); };
}, [conf, fields]);
```

### 8.2 不要同步创建表单

`designerForm.create(rules, option, extraProps)` 的实现是 `createRoot(div)` + `flushSync(() => root.render(...))`（`core/frame/index.ts`）。在 render 或 effect 里同步调用会和 React 提交流程冲突，表现为告警 `flushSync was called from inside a lifecycle method`，弹窗内表单空白。正确做法：

```tsx
const timer = setTimeout(() => {
  const api = designerForm.create(rule, { ...option, el: host });
  apiRef.current = api;
}, 0);
// 卸载
clearTimeout(timer);
apiRef.current?.__unmount?.();     // create() 返回值上挂了 __unmount
host.innerHTML = '';
```

参考实现：`designer/shell/PreviewModal.tsx`、`pages/FormDataDetailPage.tsx`、`pages/FormFillPage.tsx`。

### 8.3 `option.el` 的边界

`el` 是挂载宿主，**只能**出现在 `create()` 的 option 里；`create()` 内部会把它从 option 上摘掉再交给表单实例。不要把 DOM 节点写进 `setOption` / `setRule` 的数据里——那份数据要 JSON 序列化。

### 8.4 画布不刷新

设计器内部状态是 MobX `observable`。`setRule` 之后若画布没变化，用「先序列化再解析」重建规则对象（避开同一批对象复用）：

```tsx
designer.setRule(JSON.parse(designer.getJson()));
```

例如：先 `setOption` 再 `setRule`、或连续两次 `setRule` 同一份数组时遇到不刷新，用这条兜底。

### 8.5 卸载

设计器卸载时不需要手动清理（样式全局一次，状态随组件销毁）。**只有**你用 `designerForm.create()` 自己挂的表单需要 `__unmount()` + 清空宿主 `innerHTML`，否则重复打开弹窗会叠加多份 React root。

## 9. 数据契约与保存发布

### 9.1 存储形态

```ts
conf:   string    // designer.getOption() 序列化后的 JSON 字符串
fields: string[]  // designer.getRule().map(toJson) —— 每个顶层 rule 一个 JSON 字符串
```

编解码用模块导出的四个函数（`antd/conf.ts`）：

```tsx
import { encodeConf, encodeFields, decodeConf, decodeFields } from '../modules/form-create';

const conf = encodeConf(designer.getOption());
const fields = encodeFields(designer.getRule());   // string[]

designer.setOption(decodeConf(conf));
designer.setRule(decodeFields(fields));
```

容错口径（容易记错，按代码为准）：

- `decodeConf('')` / `decodeConf(null)` → `{}`；
- `decodeConf` 与 `decodeFields` **内部都不做 try/catch**，非法 JSON 会直接抛错，调用方要自己 `try/catch`（`FormDesignerPage` 是把它们放在 `.then` 里靠 Promise 捕获）；
- 真正逐项容错的是运行时 `buildRuntimeProps`（`runtime/props.ts`）：`conf` 解码失败退化为 `{}`，`fields` 非法项跳过并计入 `invalidCount`，所以单据渲染不会因一条脏数据整页失败。

### 9.2 保存与发布

`formDesignerApi`（`api/formDesigner.ts`）常用：

| 方法 | 说明 |
| --- | --- |
| `listForms(name?)` | `GET /forms?name=` → `{ list, total }` |
| `getForm(id)` | `GET /forms/{id}` → 含 `conf` / `fields` |
| `createForm(payload)` | `POST /forms` → `{ id }` |
| `updateForm(id, payload)` | `PUT /forms/{id}` |
| `publishForm(id, { remark? })` | `POST /forms/{id}/publish` → `{ schemaVersion, fieldCount }` |
| `deleteForm(id)` | `DELETE /forms/{id}`（软停用） |
| `saveFormData(formId, { schemaVersion, data })` | `POST /forms/{id}/data` |

真实页面（`FormDesignerPage.tsx`）的保存流程：

1. 工具栏「保存」（`footerHandle`，`showSaveBtn: false`）打开弹窗；
2. 弹窗收集 `name` / `code` / `remark` / `publish`；
3. `conf = encodeConf(getOption())`、`fields = encodeFields(getRule())`；
4. 有 id 走 `updateForm`（勾了「同时发布」接着 `publishForm`），无 id 走 `createForm` 后跳转 `/form-designer/{id}`。

后端接口前缀 `/api/v1/form-designer`（`FORM_DESIGNER_API_PATH`），权限码 `op:form-designer:*`。

## 10. 路由与权限接入

现有路由（`web/src/App.tsx`，`HashRouter`）：

```tsx
<Route path="/form-designer" element={<FormListPage />} />
<Route path="/form-designer/:id" element={<FormDesignerPage />} />
<Route path="/form-fill" element={<FormFillListPage />} />
<Route path="/form-fill/:id" element={<FormFillPage />} />
<Route path="/form-fill/data/:dataId" element={<FormDataDetailPage />} />
```

接自己的页面时只需加一条 `Route`，设计器不依赖路由上下文；但要注意**不要在它上面再套一层会延迟挂载的容器**（见 §8.1）。

共享文件改动由主智能体单点处理：`App.tsx` 的导入/路由/`ROUTE_PERMISSIONS`/`menuGroups`、`permissionCatalog.ts`、角色种子。现有约定：`/form-designer` 与 `/form-designer/demo` 都不挂前端菜单权限，写操作由后端 `op:form-designer:*` 鉴权。

## 11. 样式接入

### 11.1 设计器样式随组件自动加载

`FcDesigner.tsx` 尾部 `import './styles'`，`designer/styles.ts` 汇总五份 CSS：

```ts
import './style/index.css';        // 布局与全部组件样式（类名前缀 _fc- / _fd-）
import './style/icon.css';         // @font-face + 图标码点，字体 url(fonts/fc-icons.woff)
import './components/panels.css';  // 面板与组件库样式
import '../antd/styles/frame.css'; // 适配层 frame
import '../antd/styles/group.css'; // 适配层 group
```

所以：**不要**再手工 import 设计器 CSS，也**没有**发行包版式的 `style.css` 可引。

### 11.2 宿主必须引 antd 样式

```tsx
import 'antd/dist/reset.css';   // web/src/main.tsx 就是这么引的
```

设计器 CSS 依赖 antd 的 `Layout` 等类名做布局，缺 reset 会高度/间距错乱。

### 11.3 高度

`._fc-designer { height: 100%; min-height: 500px; }`（`designer/style/index.css`）

- 传 `height`：用传入值（数字 → `px`）。
- 不传：`100%` 依赖父容器高度；父容器 `auto` 时只剩 500px。

```tsx
<div style={{ height: '90vh' }}>
  <FcDesigner height="100%" />
</div>
```

### 11.4 覆盖样式

类名沿用上游（`._fc-designer`、`._fc-l`、`._fc-m`、`._fc-r`），在业务全局样式里加前缀覆盖，不要改模块内 CSS：

```css
.app-content ._fc-designer ._fc-r { width: 340px; }
```

### 11.5 图标字体

`icon.css` 用相对 `url(fonts/fc-icons.woff)`，Vite 会自动处理。若把 CSS 手工拷到别处、或不经打包直接开静态 HTML，字体会 404 → 图标显示成方块。

## 12. Vite 与 TypeScript 约束

```ts
// web/vite.config.ts（现状）
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8080' } },
  preview: { port: 4173, proxy: { '/api': 'http://localhost:8080' } },
});
```

```jsonc
// web/tsconfig.json（现状，节选）
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "allowImportingTsExtensions": false,
    "noEmit": true
  },
  "include": ["src"]
}
```

约束：

- **无 `paths`**：不写 `@/...`。
- **strict**：`useRef<FcDesignerRef>(null)` 必须带类型参数；`ref.current` 视为 `FcDesignerRef | null`。
- **不带 `.tsx` 后缀**导入。
- 设计器 CSS/字体不需要额外 `assetsInclude` 或预处理器配置。

## 13. 网络与身份头

设计器本身不发请求；保存/发布走 `api/http.ts`：

| 项 | 值 |
| --- | --- |
| 基址 | `VITE_API_BASE`（默认同源，走 Vite proxy） |
| 模块前缀 | `/api/v1/form-designer` |
| 身份头 | `X-Dev-User: <identity>`（后端 `IdentityFilter` 只认它） |
| 身份取值 | `?user=` → `localStorage['zb.devUser']` → `zhangmin` |
| 可选令牌 | `VITE_API_TOKEN` → `Authorization: Bearer …` |
| 错误类型 | `FormDesignerApiError`（`status` / `code` / `message` / `requestId`），页面用 `errorMessageOf(e)` 取文案 |

排查：401/403 先看请求头有没有 `X-Dev-User`；再看该身份有没有 `menu:form-designer` 与 `op:form-designer:*`。

## 14. 验证清单

- [ ] 三栏都在：左侧模块条 + 物料面板、中间画布（空态文案）、右侧配置区。
- [ ] `height` 符合预期；不传时填满有高度的父容器（最小 500px）。
- [ ] 控制台干净：无 antd 版本告警、无 `flushSync` 告警、无 CSS/字体 404。
- [ ] 点物料能在画布生成字段；改标题/属性后画布即时更新。
- [ ] `setRule` 回显字段顺序与标题；`$required` 生效。
- [ ] `encodeConf` / `encodeFields` → 存 → `decodeConf` / `decodeFields` → `setOption` / `setRule` 往返一致。
- [ ] `footerHandle` 的按钮在工具条右侧，点击能拿到最新 `getOption()` / `getRule()`。
- [ ] 预览弹窗能打开，「表单」页签真实渲染当前规则。
- [ ] 图标是字体图标；DOM 上有 `_fc-designer` 类名（证明样式已加载）。
- [ ] 弹窗/懒加载场景反复打开关闭无残留（`__unmount` 被调、宿主被清空）。
- [ ] `pnpm typecheck` 通过。

## 15. 排障手册

### 15.1 先按现象定位

| 现象 | 优先怀疑 | 一步验证 |
| --- | --- | --- |
| 整块空白 | antd 版本不对 / CSS 未加载 / 父容器高度 0 | 看 DOM 有没有 `_fc-designer`；看 antd 版本；给 `height` |
| 只有 500px 高 | 没传 `height` 且父容器无高度 | 传 `height="90vh"` 试 |
| 画布空白但三栏都在 | 规则为空（正常空态） | `ref.current?.getRule()` 是否 `[]` |
| 控制台抛错后区域中断 | `ref.current` 为 null 时调了方法 | 改成 `ref.current?.` |
| 弹窗里表单空白 | `create()` 在 effect 里同步调用 | 移到 `setTimeout(0)` |
| 保存后丢字段 / JSON 报错 | rule/option 里有 DOM/元素/循环引用 | 打印 `JSON.stringify` 复现 |
| config 改了没反应 | config 只在首次挂载读取 | 改 `key` 重挂 |
| 名称/字段名输入框是灰的 | `nameReadonly` / `fieldReadonly` 默认 `true` | 传 `false` |
| 图标方块 | `fc-icons.woff` 未打包 | 走 Vite 引组件，别手工搬 CSS |
| 接口 401/403 | 缺 `X-Dev-User` / 身份无权限 | 看 Request Headers |

### 15.2 五条最常见的白屏原因（按概率）

1. **antd 不是 6.x**：6.x 属性（`destroyOnHidden` 等）与内部用法都可能不兼容，升级到 `antd@^6.7.2`。
2. **高度没给**：父容器 `auto` + 未传 `height` → 只剩 `min-height:500px`，被误判成"没渲染"。
3. **ref 未就绪就调方法**：抛错打断渲染；所有调用加判空，并放到 `setTimeout` + 重试里。
4. **option/rule 里有不可序列化值**：函数会被 `toJson` 包成 `[[FORM-CREATE-PREFIX-…]]`（闭包变量丢失），DOM/元素/循环引用会丢字段或抛 `Converting circular structure to JSON`。
5. **在 React 生命周期里同步 `designerForm.create()`**：`flushSync` 冲突，弹窗内空白。

补充第 6 条：**照搬上游发行版示例**（安装包、从发行目录 import、额外引 CSS、写组件标签名）在本移植版全部不成立——组件就是 `<FcDesigner />`。

### 15.3 分步排查流程

1. 看控制台第一条错误：模块导出 → 依赖缺失 → 运行时报错，按顺序处理。
2. 确认 import 路径来自根出口 `../modules/form-create` 或 designer 子出口 `../modules/form-create/designer`，且相对层级与文件位置匹配（§4）。
3. 确认宿主 `antd` 版本是 6.x、入口引了 `antd/dist/reset.css`。
4. 确认 `height` 与父容器高度。
5. 确认调用 `ref` 方法时 `ref.current` 非空（加日志）。
6. 确认传给 `setOption` / `setRule` 的数据能被 `JSON.stringify` 通过。
7. 仍无解：在 `web/src/modules/form-create/pages/FormDesignerPage.tsx`（`#/form-designer/demo`）对照一遍，它是本仓库的验收基线。

## 16. 与上游 Vue 版官方 skill 的差异

| 维度 | 上游 Vue 版 | 本移植版（React + antd 6） |
| --- | --- | --- |
| 接入方式 | 安装包 / 拷贝发行目录后在应用启动时注册 | 普通 React 组件，`import` 即用，无安装、无注册 |
| 组件写法 | 模板标签 + 模板 ref 字符串 | JSX `<FcDesigner ref={…} />` + `useRef<FcDesignerRef>(null)` |
| UI 栈 | 多栈并存（按项目选） | 只有 antd 6 |
| 样式 | 需自行引发行包 CSS | CSS 随组件自动加载 |
| 产物 | 有 PC / 完整包 / 移动端等发行物 | 只有仓库内模块源码 |
| 方法调用 | 实例方法（`this.$refs.designer.getRule()`） | `ref.current?.getRule()` |
| 数据契约 | `conf` + `fields` | **相同**（上游 `rule` / `option` / `api` 语义仍成立） |

结论：上游文档里关于 `rule` / `option` / `api` 的**语义**可以继续用；关于**安装、挂载、UI 栈、样式、发行包**的部分一律不适用。

## 17. 与其它 skill 的边界

| 问题 | 去哪 |
| --- | --- |
| 组件接入、props、config、ref 时序、白屏、样式 | 本 skill |
| `rule` / `option` 写法、联动、校验、序列化语义、antd 6 控件差异 | `FormCreate使用助手` |
| 设计器方法细节、菜单/物料扩展、预览与导入导出 | `FcDesigner使用助手` |
| 改移植源码：加物料、改面板、改默认规则、测试约定 | `FcDesigner二开助手` |
| 运行时渲染（`FormRuntime`）、填报页、单据详情 | `FormCreate安装助手` |

## 18. 维护约定

- 事实来源：`web/src/modules/form-create`（代码）+ `doc/technical/表单设计器移植计划.md`、`doc/technical/表单设计器文件索引说明.md`。冲突时以代码为准，并回写本 skill。
- 上游版本升级（form-create / form-create-designer）时：先更新模块，再同步本文的 props / config / ref 表。
- 新增/接线 props 或 config 键时，把 §5 的「未接线」行改成「生效」并补一行行为说明——不要留下模糊表述。
- 禁止把上游的安装/发行包/多 UI 栈内容写回本目录。
