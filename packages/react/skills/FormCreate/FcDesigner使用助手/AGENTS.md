# FcDesigner使用助手 · React 移植版使用手册

**版本** 2.0.0
维护范围：`skills/FormCreate/FcDesigner使用助手/**`
事实来源：`web/src/modules/form-create`（代码与测试为准）

> 本文供 Agent 一次性加载，回答「设计器怎么用、怎么配、怎么扩展、为什么没反应」。
> 类型与签名以 `references/types.md` 为准；排障见 `references/faq-runtime.md`；单主题见 `rules/*.md`。

---

## 摘要

本仓库的 FcDesigner 是一个 **React 组件**（`designer/FcDesigner.tsx`）：`<FcDesigner ref={...} />` + `useRef<FcDesignerRef>(null)`，方法通过 `ref.current?.xxx()` 调用；状态层是 MobX `observable`（`designer/state.ts` 的 `createDesignerState`）；数据契约与上游一致：`conf`（option JSON 字符串）+ `fields`（每个顶层规则一个 JSON 字符串）。

因此本手册只讲三件事：**ref 能做什么、config 能改什么、扩展点在哪**。所有涉及安装包、发行目录、UI 库分支、插件注册的问题都不适用（那是 `FcDesigner安装助手` 的排除项）。

---

## 目录

- [1. 目标与范围](#1-目标与范围)
- [2. 事实基线](#2-事实基线)
- [3. 组件 props（FcDesignerProps）](#3-组件-propsfcdesignerprops)
- [4. 实例能力（FcDesignerRef）](#4-实例能力fcdesignerref)
- [5. 配置项（config / DesignerConfig）](#5-配置项config--designerconfig)
- [6. 数据契约：保存与回显](#6-数据契约保存与回显)
- [7. 扩展物料与菜单](#7-扩展物料与菜单)
- [8. 扩展右侧配置面板](#8-扩展右侧配置面板)
- [9. 默认值的四层](#9-默认值的四层)
- [10. 事件与回调](#10-事件与回调)
- [11. React 版特有](#11-react-版特有)
- [12. 常见坑速查](#12-常见坑速查)
- [13. 内置分组与物料标识](#13-内置分组与物料标识)
- [14. 数据结构最小集](#14-数据结构最小集)
- [15. 实战建议](#15-实战建议)
- [16. 排障入口](#16-排障入口)
- [17. 维护约定](#17-维护约定)

---

## 1. 目标与范围

### 1.1 本技能管什么

- 页面里怎么用 `<FcDesigner>`：props、ref、调用时机。
- 用 `config` 改设计器行为（显隐、权限、拖拽限制、面板项、默认值）。
- 运行时扩展：加菜单分组、加物料、改面板字段、换面板规则。
- 设计态的读写：`setRule` / `getRule` / `getJson` / `setOption` / `getOption`、预览、设备、撤销重做、SQL/HTML 导出。
- 上述能力的**副作用、边界与已知未接线项**。

### 1.2 不管什么（分流）

| 问题 | 去哪 |
|---|---|
| 依赖、入口挂载、白屏、样式、路由 | `FcDesigner安装助手` |
| 运行态 `rule` / `option` 写法、联动、校验、序列化语义 | `FormCreate使用助手` |
| 改移植源码：新增物料文件、改面板实现、改默认规则、测试 | `FcDesigner二开助手` |

---

## 2. 事实基线

| 项 | 值 |
|---|---|
| 组件文件 | `web/src/modules/form-create/designer/FcDesigner.tsx`（`FcDesignerProps` / `FcDesignerRef` 都在这） |
| 状态层 | `designer/state.ts`：`createDesignerState(config, { t, locale, emit })`，`observable(obj, {}, { deep: false })` |
| 外壳 | `designer/shell/`：`LeftModuleBar` / `MenuPanel` / `CanvasToolbar` / `RightPanel` / `PreviewModal` |
| 面板 | `designer/panels.tsx`（`PanelForm` + 5 个面板 + `PANEL_COMPONENTS`） |
| 物料 | `designer/config/rule/*.ts`（44 个）+ `config/index.ts`（`ruleList`）+ `config/menu.ts`（4 分组） |
| 渲染实例 | `designer/utils/form.ts`：`viewForm = antdFormCreate()`、`designerForm = viewForm.factory()` |
| 数据契约 | `antd/conf.ts`：`encodeConf` / `encodeFields` / `decodeConf` / `decodeFields` |
| 运行时 | `runtime/FormRuntime.tsx`（`conf + fields` → 表单） |
| 技术栈 | React 18.3 + antd 6.7 + TypeScript 5.6 + MobX 7 + Vite 5 |
| 真实接入页 | `pages/FormDesignerPage.tsx`（设计器 + 保存发布）、`pages/FormFillPage.tsx`（填报） |

**导入点**（四个入口都可用，**推荐模块根出口**）：`index.ts` 已导出 `FcDesigner`、`FcDesignerProps`、`FcDesignerRef`、`FormRuntime`、`FormRuntimeProps`、`designerForm`，以及 `encodeConf` / `encodeFields` / `decodeConf` / `decodeFields`。

```tsx
// A. 推荐：模块根出口（README 示例同款）
import { FcDesigner, FormRuntime, designerForm } from '<相对>/modules/form-create';
import type { FcDesignerProps, FcDesignerRef } from '<相对>/modules/form-create';
import { encodeConf, encodeFields, decodeConf, decodeFields } from '<相对>/modules/form-create';

// B. 等价：设计器子出口（仓库内 FormDesignerPage 用的是直连组件文件那条）
import { FcDesigner } from '<相对>/modules/form-create/designer';
import type { FcDesignerProps, FcDesignerRef } from '<相对>/modules/form-create/designer';

// C. 等价：直连组件文件
import { FcDesigner } from '<相对>/modules/form-create/designer/FcDesigner';
import type { FcDesignerRef } from '<相对>/modules/form-create/designer/FcDesigner';

// D. 也仍然可用：命名空间形式
import { designer } from '<相对>/modules/form-create';
const FcDesigner = designer.FcDesigner;
```

> 上述 A/B/C 三个入口都提供**具名导出** `FcDesigner`；只有直连文件 `designer/FcDesigner.tsx` 另外带 `default`，从根出口或 `designer/` 子出口用默认导入会报错。
> 另一个实际差别：根出口会连带加载 `pages/*`（`FormListPage` 等，依赖 `react-router-dom`）。只接设计器、宿主没有路由依赖时，用子出口 B 或直连文件 C 更稳。

仓库**没有 `@` 别名**，示例统一相对路径。

---

## 3. 组件 props（`FcDesignerProps`）

```tsx
<FcDesigner
  ref={ref}
  height="90vh"
  config={config}
  locale="zh-cn"
  footerHandle={<Button size="small" type="primary" onClick={save}>保存</Button>}
  handle={[{ label: '导出 JSON', handle: () => download(ref.current?.getJson()) }]}
  onSave={({ rule, options }) => console.log(rule, options)}
  onChangeDevice={(device) => console.log(device)}
/>
```

### 3.1 生效的属性

| prop | 类型 | 行为 |
|---|---|---|
| `height` | `number \| string` | 数字 → `${n}px`；字符串原样作为 CSS `height`（同时 `flex:'initial'`）；不传时用样式里的 `height:100%` + `min-height:500px` |
| `config` | `DesignerConfig` | 见 §5；**只在首次挂载读取** |
| `footerHandle` | `ReactNode` | 渲染在画布工具条右侧（放「保存」「发布」） |
| `handle` | `any[]` | 工具条右侧「更多」下拉：`[{ label, handle }]`，点击执行 `handle()` |
| `locale` | `any` | `'en'` / `{ name }` / `{ t(path, option) }`；每次渲染从 `localeRef` 读，切换语言不需重挂 |

### 3.2 回调（生效）

| 回调 | 触发点 | 载荷 |
|---|---|---|
| `onSave` | 内置保存按钮（`showSaveBtn: true`）或 `ref.save()` | `{ rule: string, options: string }`（两个 JSON 字符串） |
| `onClear` | 工具条「清空」确认 / `ref.clearDragRule()` | — |
| `onChangeDevice` | 设备切换 / `ref.setDevice()` | `'pc' \| 'pad' \| 'mobile'` |
| `onActive` | 选中字段 | 规则对象 |
| `onCreate` / `onCopy` / `onDelete` | 画布字段工具条按钮 | 规则对象 |
| `onDrag` | 点击物料 / 拖入画布 | `{ item, dragRule }` |
| `onInputData` | 「录入数据」保存 | 表单数据对象 |

### 3.3 声明了但**不生效**的

| prop | 现状 |
|---|---|
| `menu` / `mask` | 类型保留，实现未读取（全局遮罩用 `config.mask`，逐物料用物料配置的 `mask`） |
| `header` | 已传给 `CanvasToolbar`，工具条未渲染 |
| `previewSlots` | 已传给 `PreviewModal`，弹窗未渲染插槽 |
| `onCopyRule` / `onPasteRule` / `onSortUp` / `onSortDown` | 只在 `bundle.bindHotkey()` / `bindPaste()` 里 `emit`，这两个方法没有挂键盘/粘贴监听，仓库内无调用点 |
| `onPreviewSubmit` / `onPreviewReset` | 状态层有 `previewSubmit/previewReset`，预览弹窗未调用 |
| `onChangeField` | 字段控件会 `emit('changeField')`，设计器上下文未提供 `emit` |

> 写示例时只用 §3.1/§3.2 的能力；要「顶部品牌区」就用页面自己的 `div` 包住 `<FcDesigner>`。

---

## 4. 实例能力（`FcDesignerRef`）

### 4.1 完整方法表（30 项）

| 方法 | 签名 | 关键行为 |
|---|---|---|
| `getOption` | `() => object` | 规范化后的 option：`submitBtn`/`resetBtn` 还原、`_event` 展开成 `onSubmit` 等、空值剔除、有录入数据时带 `formData` |
| `setOption` | `(opt: object \| string) => void` | 与 `config.formOptions` 合并（`form` 深合并，传入优先）；重置 `inputForm.data` |
| `getRule` | `() => any[]` | 深拷贝导出；内部壳（`DragTool`/`DragBox`）与 `_menu`/`_fc_id` 已剥离 |
| `setRule` | `(rules: any[] \| string \| null) => void` | 字符串走 `parseJson`；重建画布根规则、**清空选中**、`updateTree()`（延迟 300ms） |
| `getJson` | `() => string` | `toJson(getRule())`（整数组；函数被包成 `[[FORM-CREATE-PREFIX-…]]`） |
| `getHtml` | `() => string` | 当前规则 + option → HTML 模板字符串 |
| `getSQL` | `() => any[]` | `[{ name, sql }]` |
| `getSQLDiff` | `(oldSql?: any[]) => any[]` | 与基线比较出的变更语句 |
| `refreshSQL` | `() => void` | `setTimeout(0)` 记录当前 SQL 为基线 |
| `getFormData` / `setFormData` | `() => object` / `(data) => void` | 「录入数据」数据（**不是**运行态表单值） |
| `addComponent` / `addDragRule` | `(dragRule) => void` | 注册物料：写 `dragRuleList` + 追加到 `dragRule.menu` 分组 |
| `addMenu` | `(menu) => void` | 同名替换；否则按 `before` 决定头/尾插入 |
| `setMenuItem` | `(name, list) => void` | 替换已存在分组的 `list` |
| `appendMenuItem` | `(name, item) => void` | 追加（item 可为数组） |
| `removeMenuItem` | `(item) => void` | 按名字或对象从所有分组移除 |
| `undo` / `redo` | `() => void` | 操作记录前后翻页（上限 20 条、写操作节流 3s、翻页会清空选中） |
| `save` | `() => void` | `emit('save', { rule: getJson(), options: getOptionsJson() })` |
| `openPreview` | `() => void` | 打开预览弹窗（页签由 `previewTabs` 决定） |
| `clearDragRule` | `() => void` | `setRule([])` + 记一条操作 + `emit('clear')` |
| `toolHandle` | `(rule, event) => void` | `event ∈ delete \| copy \| create \| addChild` |
| `toolHidden` | `(rule) => void` | 切换隐藏（写 `_hidden` 与外壳 `props.hidden`） |
| `triggerActive` | `(rule \| string) => void` | 选中；字符串会先在结构树里按 `field`/`name`/`_fc_id` 查 |
| `setDevice` | `(device) => void` | `pc` / `pad` / `mobile` |
| `setBaseRuleConfig` / `setComponentRuleConfig` / `setValidateRuleConfig` / `setFormRuleConfig` | `(...args) => void` | 运行时替换面板规则（等价 `config.baseRule` 等） |

### 4.2 只在状态 bundle 上（不在 ref）

`createDesignerState()` 的返回值（开发态挂在 `window.__fcDesigner`，仅 `import.meta.env.DEV`）：

| 能力 | 方法 |
|---|---|
| option 其它形态 | `getOptions()`、`getOptionsJson()`（**对象**的 JSON 字符串） |
| 结构树 | `getDescription()`、`getFormDescription()` |
| 选中 | `clearActiveRule()`、`toolActive(rule)` |
| 录入数据 | `openInputData(flag?)`、`inputSave()`、`inputReset()`、`inputClear()` |
| 预览 | `closePreview()`、`copyCode(text)` |
| 操作记录 | `prevOperationRecord()`、`nextOperationRecord()` |
| 画布刷新 | `refreshCanvas()`、`refreshCanvasTree()` |
| 配置 | `getConfig(key, def?)`、`configFormOrderStyle()`、`formMounted()` |
| 菜单/物料 | `menuList()`、`removeMenu(name)`、`getPropsRule(rule)`、`clickMenu(menu)` |
| 快捷键/粘贴 | `bindHotkey(event)`、`bindPaste(content)`（**未接线**） |
| 预装配规则 | `formRuleList`、`baseRuleList`、`styleRuleList`、`validateRuleList` |

### 4.3 调用时机（必须遵守）

1. **render 期 `ref.current === null`**：`useImperativeHandle` 在提交阶段赋值。
2. `useEffect` 里通常可用，但条件渲染（Modal / `loading` / 懒加载）时不保证 → 用「`setTimeout` + 重试」。
3. 所有调用加 `?.`；事件回调里调最安全。

```tsx
useEffect(() => {
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const init = () => {
    const designer = ref.current;
    if (!designer) {
      if (tries++ < 40) timer = setTimeout(init, 50);
      return;
    }
    designer.setOption(decodeConf(conf));
    designer.setRule(decodeFields(fields));
  };
  timer = setTimeout(init, 0);
  return () => {
    if (timer) clearTimeout(timer);
  };
}, [conf, fields]);
```

> 这是 `pages/FormDesignerPage.tsx` 的真实写法，可直接抄。

---

## 5. 配置项（`config` / `DesignerConfig`）

取值顺序：**config 显式值 → `getConfigDefault(key)` → 消费方兜底**。

### 5.1 左栏 / 工具条 / 右栏

| 键 | 默认 | 位置 | 作用 |
|---|---|---|---|
| `showMenuBar` | `true` | `LeftModuleBar` | 整条左侧模块条 |
| `showLanguage` | `true` | `LeftModuleBar` | 「语言」入口 |
| `showJsonPreview` | `true` | `LeftModuleBar` | 「JSON」入口 |
| `showDevice` | `true` | `CanvasToolbar` | PC/平板/移动切换 |
| `showSaveBtn` | **`false`** | `CanvasToolbar` | 内置保存按钮（触发 `onSave`） |
| `showPreviewBtn` | `true` | `CanvasToolbar` | 预览按钮 |
| `showInputData` | `true` | `CanvasToolbar` | 「录入数据」开关 |
| `showConfig` | `true` | `RightPanel` | 整块右栏 |
| `showFormConfig` | `true` | `RightPanel` | 「表单」页签 |
| `showComponentName` | `true` | `RightPanel` | 组件名输入框 |
| `nameReadonly` | **`true`（只读）** | `RightPanel` | 组件名可编辑需显式 `false` |
| `showCustomProps` | `true` | `RightPanel` | 自定义属性入口 |

### 5.2 画布与面板区块

| 键 | 默认 | 作用 |
|---|---|---|
| `hiddenDragMenu` / `hiddenDragBtn` | `false` | 画布不显示拖拽操作菜单 / 移动把手（初始化时读入 `state`） |
| `autoActive` | `true` | 新增/拖入后自动选中 |
| `device` | `'pc'` | 初始画布档位 |
| `showBaseForm` / `showPropsForm` / `showStyleForm` / `showEventForm` / `showValidateForm` | `true` | 五个面板区块 |
| `showControl` | `true` | 联动配置区（`false` 隐藏 `_control`） |
| `validateOnlyRequired` | `false` | 校验面板只留必填 |
| `configFormOrder` | `['base','props','style','event','validate']` | 区块顺序（拼成 CSS `grid-template-areas`） |

### 5.3 物料与字段

| 键 | 默认 | 作用 |
|---|---|---|
| `hiddenMenu` / `hiddenItem` | `[]` | 按分组名 / 物料名隐藏左栏项 |
| `collapseMenu` | `[]` | 左栏默认折叠分组 |
| `fieldReadonly` | **只读**（`!== false` 判定） | 字段 ID 可编辑需显式 `false` |
| `checkFieldUnique` | `true` | 字段 ID 查重 |
| `switchType` | `[]` | 类型切换分组；`false` 禁止切换 |
| `fieldList` / `relationField` / `fieldLeafSelectable` | 无 / `true` / `true` | 候选字段树与子表单联动，见 §12 坑 9 |
| `autoResetField` / `autoResetName` | `true` | 复制/粘贴时自动换 `field` / `name` |

### 5.4 面板项显隐与禁用

| 键 | 粒度 |
|---|---|
| `hiddenItemConfig` / `disabledItemConfig` | `{ default: [...], [物料名]: [...] }` |
| `hiddenFormConfig` / `disabledFormConfig` | 表单面板字段路径数组（如 `_submitBtn>show`） |
| `componentPermission[].permission.hiddenConfig` / `disabledConfig` | 按规则命中（`field`/`name`/`tag`/`id`） |

### 5.5 拖拽与权限

| 键 | 作用 |
|---|---|
| `allowDrag` / `denyDrag` | 按容器限制可拖入（`{ item, menu }`） |
| `checkDrag` | 最终裁决 `({ menu, toMenu, rule, toRule }) => boolean` |
| `componentPermission` | 按 `field`/`name`/`tag`/`id` 限制删除、复制、移动、面板、名称、类型切换 |
| `beforeRemoveRule` | 删除前拦截（`false` 阻止） |
| `beforeActiveRule` | 选中前拦截（`false` 阻止） |

### 5.6 默认值、面板规则与预览

| 键 | 作用 |
|---|---|
| `updateDefaultRule` | 只影响**新拖入**的默认规则 |
| `baseRule` / `componentRule` / `validateRule` / `formRule` | 覆盖/追加面板规则（`{ rule, append }` / `{ rule, prepend }`） |
| `appendConfigData` | 让自定义面板字段参与回填与保存 |
| `formOptions` | 表单级默认（与 `setOption` 合并，传入优先） |
| `localeOptions` / `fontFamily` | 语言下拉 / 字体下拉候选 |
| `previewTabs` | 预览页签集合，默认 `['form','component','html','sql']` |
| `showPreviewForm` / `showPreviewComponent` / `showPreviewHtml` / `showPreviewSql` | 单个预览页签显隐 |
| `updateConfigOnBlur` | 面板失焦写回（`true`） |
| `mask` | 物料遮罩的全局兜底 |

### 5.7 写进 config 但**没有任何读取点**的键

`hotKey`、`exitConfirm`、`showPrintBtn`、`showImportBtn`、`showTemplate`、`showAdvancedForm`、`showSaveFieldBtn`、`showGridLine`、`showQuickLayout`、`theme`、`useTemplate`、`showLabelConfig`、`showVariable`、`showPageManage`。

写下不会报错，但不会有效果。需要等价能力时：快捷键/粘贴自行调 `bindHotkey`/`bindPaste`；打印导出用业务侧 `html2canvas` + `jspdf`；主题用 CSS 覆盖 `._fc-*`。

### 5.8 硬约束：config 只读一次

```tsx
// FcDesigner 内部
if (!bundleRef.current) {
  bundleRef.current = createDesignerState(configRef.current, {...});
}
```

→ 挂载后再传新的 `config` 对象**不会**生效。要换配置就换 `key` 重挂（会丢已编辑内容）：

```tsx
<FcDesigner key={configKey} config={config} />
```

---

## 6. 数据契约：保存与回显

### 6.1 存储形态

```ts
conf:   string     // 表单级配置（option）的 JSON 字符串
fields: string[]   // 每个顶层规则一个 JSON 字符串
```

### 6.2 保存

```tsx
const designer = ref.current;
if (!designer) return;
const payload = {
  conf: encodeConf(designer.getOption()),
  fields: encodeFields(designer.getRule()),
};
await formDesignerApi.updateForm(id, payload);
```

**不要**用 `JSON.stringify(getRule())` 或 `getJson()` 直接落库：`getJson()` 是**整数组**的字符串，与 `fields: string[]` 不同构；只有 `encodeFields` 给出「每条一个字符串」。

### 6.3 回显

```tsx
designer.setOption(decodeConf(detail.conf));
designer.setRule(decodeFields(detail.fields));
```

顺序建议 `setOption` → `setRule`（前者重置 `formOptions` 与 `inputForm.data`，后者重建画布）。

### 6.4 函数与序列化

- `toJson` 把函数包成 `[[FORM-CREATE-PREFIX-<源码>-FORM-CREATE-SUFFIX]]`；`parseJson` 用 `new Function` 还原。
- 另有 `$FN:` / `$FNX:` / `$EXEC:` / `$GLOBAL:` 四种快捷字符串。
- **闭包变量会丢**；DOM / React 元素 / 循环引用会让序列化抛错。
- 只在页面内往返（localStorage 等）时，读回必须走 `parseJson`，否则函数退化成字符串。

### 6.5 发布快照

`POST /forms/{id}/publish` 写「整版字段快照」并返回 `schemaVersion`；填报页读 `currentVersion`。改草稿不影响已发布版本。

---

## 7. 扩展物料与菜单

### 7.1 两个 `addComponent`（同名不同物）

| 调用 | 位置 | 作用 |
|---|---|---|
| `ref.current.addComponent(dragRule)` | 实例方法 | 注册**物料**（左栏可拖项） |
| `addComponent(id, runtime, canvasView?)` | `designer/components/index.ts` | 注册**渲染组件**（`viewForm` 用 `runtime`，画布用 `canvasView ?? runtime`） |

### 7.2 加菜单分组

```tsx
ref.current?.addMenu({ name: 'biz', title: '业务组件', before: false });
ref.current?.appendMenuItem('biz', { name: 'goodsPicker', label: '商品选择', icon: 'icon-select' });
ref.current?.setMenuItem('biz', [/* 整体替换 */]);
ref.current?.removeMenuItem('goodsPicker');
```

- 内置 4 个分组：`main`（基础组件）、`subform`（子表单组件）、`aide`（辅助组件）、`layout`（布局组件）。
- `addMenu` 同名替换；`setMenuItem` / `appendMenuItem` 只改已存在分组；`removeMenuItem` 扫所有分组。
- `menuList()` 是普通数组，不是 observable——左栏折叠状态由 `MenuPanel` 本地 `useState` 管。

### 7.3 物料（DragRule）最小形态

```ts
const dragRule = {
  name: 'bizNote',            // 唯一，且等于规则的 _fc_drag_tag
  label: '业务说明',
  icon: 'icon-text',
  menu: 'biz',
  input: false,
  rule: ({ t }: any) => ({ type: 'text', title: t('com.bizNote.name') || '业务说明', props: {} }),
  props: (_: any, { t }: any) => [{ type: 'input', field: 'text', title: '内容' }],
};
ref.current?.addComponent(dragRule);
```

- `rule()` 返回值必须有 `type`（运行态组件名）与 `props`。
- `props()` 的 `field` 名必须与运行态组件消费的 props 同名。
- 容器类要 `drag: true` + `children: []`；`only` / `maxChildren` / `allowDragTo` / `dragBtn` / `mask` / `inside` 按需。
- `loadRule` / `parseRule` 成对出现（历史迁移 / 导出改写）。
- **持久化**要改源码 `designer/config/index.ts` 的 `ruleList`（见 `FcDesigner二开助手`）。

### 7.4 让新 `type` 渲染出来

1. 复用已有 `type`（如 `input`）——零运行态改动；
2. 适配层加映射（二开）：`antd/alias.ts` + `antd/components.ts`；
3. 注册自定义 React 组件（二开）：`addComponent('GoodsPicker', Runtime, CanvasView)`，组件内用 `fieldValue` / `emitFieldValue` 兼容 `value` 与 `modelValue` 两种绑定。

---

## 8. 扩展右侧配置面板

### 8.1 四个入口

| 配置键 | 面板 | 运行时方法 |
|---|---|---|
| `baseRule` | 基础（字段 ID / 标题 / 提示 / 标签宽度 / 联动） | `setBaseRuleConfig(rule, append?)` |
| `componentRule` | 属性（`props()` 段） | `setComponentRuleConfig(name, rule, append?)` |
| `validateRule` | 校验 | `setValidateRuleConfig(rule, append?)` |
| `formRule` | 表单配置 | `setFormRuleConfig(rule, append?)` |

形态：数组 / `({ t }) => 数组` / `{ rule, append }` / `{ rule, prepend }`。都不写 `append`/`prepend` 时**整体替换**默认规则。

`componentRule.default` 对全部物料生效，`componentRule[物料名]` 只对单个物料生效；合并顺序：物料 `props()` → `componentRule[名]` → `componentRule.default`。

### 8.2 字段路径（决定写到哪）

| 面板 `field` | 写入位置 |
|---|---|
| `field` / `title` / `info` | `rule.field` / `rule.title` / `rule.info` |
| `formCreateXxx` | `rule.xxx`（首字母小写） |
| `formCreateProps>xxx` | `rule.props.xxx` |
| `formCreateStyle>xxx` | `rule.style.xxx` |
| `formCreateWrap>labelCol>style>width` | `rule.wrap.labelCol.style.width` |
| `formCreateChild` | `rule.children[0]` |
| `_control` | `rule._control`（导出还原成 `control`） |
| `_submitBtn>show` / `_resetBtn>show` | `formOptions._submitBtn.show` / `_resetBtn.show` |
| `>form>labelCol>style>width` | `formOptions.form.labelCol.style.width` |

### 8.3 `appendConfigData`

自定义字段要参与「选中回填 + 保存」，必须登记：

```tsx
const config = {
  appendConfigData: ['formCreateMark'],
  // 或者函数：appendConfigData: (rule) => ({ formCreateMark: rule.mark })
  baseRule: { prepend: true, rule: () => [{ type: 'input', field: 'formCreateMark', title: '组件备注' }] },
};
```

不登记的症状：面板改了切走再回来是空的、`getJson()` 里没有这个键。

---

## 9. 默认值的四层

| 层 | 位置 | 生效范围 | 落库 |
|---|---|---|---|
| 物料默认规则 | `designer/config/rule/*.ts` 的 `rule()` | 新拖入 / 新建 | 是 |
| 设计态覆盖 | `config.updateDefaultRule[物料名]` | **只影响新拖入**（`makeRule` 的 `_rule` 为空时才走） | 是 |
| 载入迁移 | 物料 `loadRule(rule)` | 每次 `setRule` 载入历史数据 | 是 |
| 运行时兜底 | `option.global` / `option.global.deep` / `parser` | 每次渲染 | 否 |

```tsx
const config = {
  updateDefaultRule: {
    input: { props: { maxlength: 50 } },
    select: (rule: any) => { rule.props = { ...(rule.props || {}), showSearch: true }; },
  },
};
```

结论：**「改了默认值，老表单没变」是设计如此**。历史数据只能靠 `loadRule`（二开）或运行时 `option.global` 兜底。

---

## 10. 事件与回调

### 10.1 两层事件

| 层 | 形态 | 消费方 |
|---|---|---|
| 设计器回调 | `<FcDesigner onXxx={...} />` | 业务页面 |
| 规则事件 | 规则里 `on.click` / `on.change` | 运行态表单（预览 / 填报） |

### 10.2 设计器回调

见 §3.2（生效）与 §3.3（不生效）。落库别依赖 `onSave` 的字符串，建议直接读 `getOption()` / `getRule()` 再 `encode*`。

### 10.3 规则事件（运行态）

```ts
const rule = {
  type: 'button',
  field: 'checkBtn',
  title: '校验',
  on: {
    click: (ctx: any) => { ctx.api.validate().catch(() => ctx.api.emit('biz:invalid')); },
  },
};
```

- 事件首参是上下文对象：`api`（= `$f`）、`rule`、`self`、`option`、`args`（另有内部键，勿依赖）。
- 需要页面能力时优先走「`api.emit` + 页面 `api.on`」，别把 React 状态塞进规则（规则会被序列化）。

```tsx
<FormRuntime conf={conf} fields={fields} onReady={(api: any) => api.on('biz:invalid', () => setErr(true))} />
```

---

## 11. React 版特有

### 11.1 `useRef` + `useImperativeHandle`

- 组件是 `observer(forwardRef(...))`；`ref` 拿到的就是 `FcDesignerRef`。
- 没有全局实例、没有 `getInstance()`：**一个组件一个 ref**。
- 严格模式（StrictMode）下 effect 会跑两次 → 初始化逻辑要幂等（`setRule`/`setOption` 本身幂等，但 `addMenu`/`appendMenuItem` 会重复追加，注意去重）。

### 11.2 `observer` 与 `uiSnapshot`

- `FcDesigner` 用 `mobx-react-lite` 的 `observer` 包裹；`MenuPanel` / `RightPanel` / `panels.tsx` **没有**各自包 `observer`，靠父级重渲染。
- 因此父级显式读了一批 observable 作为 `uiSnapshot`：

```ts
const uiSnapshot = [
  state.activeMenuTab, state.activeTab, state.activeModule,
  state.preview.state, state.inputForm.state,
  state.hiddenLeft, state.hiddenRight, state.device,
  state.activeRule, state.activeId, state.version,
];
```

- 结论（二开）：新增「应该驱动界面」的状态，必须让 `observer` 读到它（进 `uiSnapshot` 或把子组件包成 `observer`），否则值变了但界面不动。

### 11.3 `deep: false` 的三条规则

1. 只有**第一层属性**可观察：`state.a.b = x` 不通知 → `state.a = { ...state.a, b: x }`。
2. 列表用 `observable.array`（`makeChildren`）；普通数组改 `splice/push` 不通知。
3. 画布列表变化后要 `refreshCanvas()` / `refreshCanvasTree()`（`state.version++` + `dragForm.api.refresh()`）。

### 11.4 用 `key` 重建

适用三种场景：

| 场景 | 写法 |
|---|---|
| 换 `config`（挂载后不可变） | `<FcDesigner key={configKey} />` |
| 切换不同表单（彻底重置） | `<FcDesigner key={formId} />` |
| 画布内容重建（局部） | `designer.setRule(JSON.parse(designer.getJson()))` |

`key` 变化 = 组件销毁重建：已编辑内容、撤销记录全部丢失，**只在确实需要时用**。

### 11.5 `designerForm.create()` 命令式渲染

`create(rules, option, extraProps)` 的实现是 `createRoot(div)` + `flushSync(render)`：

- **不能**在 render / effect 里同步调用 → 放 `setTimeout(0)`。
- 返回值上挂了 `__unmount()`，卸载时必须调并清空宿主 `innerHTML`，否则会叠加 React root。
- 适合：预览弹窗、详情弹窗、填报页这类「容器挂载时机不稳定」的场景。
- 参考实现：`designer/shell/PreviewModal.tsx`、`pages/FormFillPage.tsx`。

### 11.6 上下文：`DesignerContext`

- `designer/designerState.tsx` 提供 `DesignerContext` + `useDesigner()` / `useDesignerT()`，还有字段值适配 `fieldValue(props, def)` / `emitFieldValue(props, value)`。
- 左栏 / 右栏 / 画布组件在树内，能读到上下文；**属性面板里的表单控件是通过 `designerForm.create()` 挂到独立 React 根上的，不继承该上下文**。自定义面板控件依赖 `activeRule` / `getConfig` / `fieldList` 时要先把这些当 prop 传进去，或按 `FcDesigner二开助手` 改挂载方式。

### 11.7 antd 6 差异（影响示例正确性）

| 旧 | antd 6 |
|---|---|
| `destroyOnClose` | `destroyOnHidden` |
| `bordered={false}` | `variant="borderless"` |
| `Dropdown overlay` | `menu={{ items }}` |
| `Tabs` + `TabPane` | `items={[...]}` |
| 静态 `message.xxx()` / `Modal.confirm` | 仍可用；要继承主题时用 antd `App` 上下文的钩子 |

设计器内部已全部按 antd 6 写；业务侧保持一致。

### 11.8 命令式工厂只有一个

`designerForm`（画布/面板）与 `viewForm`（预览）在模块加载时就装配好了。**不要**再 `antdFormCreate()` 建第三份工厂：组件注册、parser、inherit 会分裂，表现为「画布能画、预览不认」。需要独立实例用 `designerForm.$form()`。

---

## 12. 常见坑速查

| # | 现象 | 原因 | 处理 |
|---|---|---|---|
| 1 | `ref.current` 为 `null` | 在 render 期调用 / 子树未挂载 | `useEffect` + `setTimeout` 重试 + `?.` |
| 2 | 改了 `config` 没反应 | 只在首次挂载读取 | 换 `key` 重挂 |
| 3 | `setRule` 后画布没变 | `deep:false` + 内层 ctx 缓存 | `setRule(JSON.parse(getJson()))`；或 `refreshCanvasTree()` |
| 4 | 右栏换选中不刷新 | 面板重建依赖缺 `activeId` | 保留 `activeId`（现状已处理）；必要时 `triggerActive` 再选一次 |
| 5 | 保存后回显丢事件 | 用了 `JSON.parse` | 用 `parseJson` / `decodeFields` |
| 6 | `fields` 与 `getJson()` 混用 | 两者结构不同 | 落库统一 `encodeConf` / `encodeFields` |
| 7 | 弹窗里表单空白 | `create()` 同步调用 | `setTimeout(0)` + `destroyOnHidden` + `afterOpenChange` |
| 8 | 组件名输入框是灰的 | `nameReadonly` 默认只读 | 显式 `nameReadonly: false` |
| 9 | 字段 ID 不能改 / 候选树不出现 | `fieldReadonly` 默认只读；`fieldList` 依赖面板上下文 | 显式 `fieldReadonly: false`；`fieldList` 先实测（见 §11.6） |
| 10 | `onSave` 没触发 | 用了 `footerHandle` 自定义按钮 | 自己读 `getOption()` / `getRule()` |
| 11 | 快捷键复制/粘贴/排序回调没触发 | `bindHotkey`/`bindPaste` 未接线 | 自行调用或二开接线 |
| 12 | `api.message is not a function` | 运行态 api 没有 message | 用 antd 的 `message` / `Modal.confirm` + `api.emit` |
| 13 | 新 `type` 渲染成未知标签 | `type` 不在 `alias.ts` 也未注册组件 | `addComponent(id, runtime, canvasView)` 注册 |
| 14 | 加物料重启后消失 | 实例级注册不持久 | 改源码 `ruleList`（二开） |
| 15 | `updateDefaultRule` 对老表单无效 | 只影响新拖入 | 用 `loadRule` 迁移或 `option.global` 兜底 |
| 16 | `onCopyRule` 等回调没触发 | 见 §3.3 | 用已接通回调替代 |

---

## 13. 内置分组与物料标识

| 分组名 | 中文 |
|---|---|
| `main` | 基础组件 |
| `subform` | 子表单组件 |
| `aide` | 辅助组件 |
| `layout` | 布局组件 |

- 物料共 44 个（`designer/config/rule/*.ts`），注册顺序 = `config/index.ts` 的 `ruleList` 顺序 = 左栏顺序。
- 规则的 `_fc_drag_tag` 就是物料名；`hiddenItem` / `componentPermission.tag` / `allowDrag` 都用它。
- 查物料名：JSON 面板看 `type` 与 `_fc_drag_tag`；或看 `designer/config/rule/` 文件名与导出的 `name`。

---

## 14. 数据结构最小集

```ts
// 规则（会落库的运行时键）
type Rule = {
  type?: string; field?: string; title?: string; info?: string; name?: string;
  $required?: boolean;                    // 必填标记（不是 required）
  props?: Record<string, any>;
  children?: Array<Rule | string>;
  options?: any[]; validate?: any[]; control?: any[];
  effect?: Record<string, any>; attrs?: Record<string, any>;
  style?: Record<string, any>; class?: string | string[];
  wrap?: Record<string, any>;             // wrap.labelCol.style.width
  id?: string; slot?: string; modelField?: string;
  on?: Record<string, (...args: any[]) => any>;
  hidden?: boolean; display?: boolean;
  [key: string]: any;                     // 未知键透传（I1）
};

// 设计态标记（导出前剥掉）
// _fc_id / _fc_drag_tag / _menu / _config / _control / _hidden / _on / __fc__
```

- `conf` = `toJson(option)`；`fields` = `rules.map(toJson)`。
- 三条不变量：I1 未知键透传、I2 只写已知键、I3 往返等价（`decode(encode(x))` 深比较相等、顺序不变）。

---

## 15. 实战建议

1. **先定数据流**：谁存 `conf/fields`（`formDesignerApi`）、谁发布（`publishForm`）、谁消费（`FormRuntime`）。设计器只负责读写这两列。
2. **配置一次算好**：`config` 挂载后不可变，把它提到模块级常量或 `useMemo`，别在 render 里内联新对象。
3. **保存按钮用自己的**：`showSaveBtn` 默认关闭，用 `footerHandle` 放业务按钮，能完全控制保存/发布/校验文案。
4. **不要动内部壳**：`DragTool` / `DragBox` / `_menu` / `_fc_id` 是设计态内部物，导出统一走 `getRule()` / `getJson()`。
5. **扩展优先选「运行时」**：能用 `addMenu` + `addComponent` + `baseRule` 解决的，不改源码；要持久化才进源码（二开）。
6. **历史兼容写成兜底**：新增字段一律在运行态 `option.global` 有默认值，避免老数据渲染空白。
7. **验证三件套**：`getJson()` 结构正确 → `setRule(getJson())` 能回显 → `openPreview()` 能打开并提交。

---

## 16. 排障入口

| 现象类别 | 看 |
|---|---|
| 白屏 / 高度 / 样式 / 图标 | `FcDesigner安装助手` 的排障章 |
| ref 为 null、MobX 不刷新、config 无效、弹窗空白 | `references/faq-runtime.md` §1–§9 |
| antd 6 属性报错 | `references/faq-runtime.md` §10、`rules/stack-element-antd.md` |
| 回调不触发 | `references/faq-runtime.md` §12、`rules/event-designer.md` |
| 保存回显不一致 | `rules/data-save-parse.md`、`references/faq-runtime.md` §7 |
| 面板换选中不刷新 | `references/faq-runtime.md` §6 |

---

## 17. 维护约定

- 事实来源优先级：`web/src/modules/form-create` 源码与测试 > `doc/technical/` 文档 > 本手册。冲突时先改手册，不要「按印象」回答。
- 新增/接线 props、ref 方法、config 键时，同步更新：本文对应表、`references/types.md`、`SKILL.md` 的触发词（如新增能力值得被检索）。
- 本目录只写「使用态」；源码改动、物料文件、面板实现、测试约定一律写在 `FcDesigner二开助手`。
- 禁止把安装包、发行目录、UI 库分支、插件注册写回本目录。
