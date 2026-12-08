# 模块地图：`web/src/modules/form-create`

符号级索引。改代码前先用本文档定位文件与入口，再读那个文件的头注释（每个移植文件头部都写了来源与差异）。

- 事实来源：本目录与 `web/src/modules/form-create` 源码；本文档与源码冲突时以源码为准。
- 相关文档：`web/src/modules/form-create/README.md`（批次与转译约定）、`doc/technical/form-create库移植计划.md`（§7 决策、§8 批次映射与交付状态）。

---

## 1. 目录职责

| 目录 / 文件 | 职责 | 什么时候改 |
|---|---|---|
| `index.ts` | 唯一对外出口：`utils/*`、`core`、`antdFormCreate`、`conf` 编解码、`designer` 命名空间、`FormRuntime`、`formDesignerApi`、5 个页面、`designerForm` | 新增对外能力时（要评估兼容） |
| `README.md` | 来源、批次、转译约定、已确认的上游怪行为 | 批次状态变化时同步 |
| `utils/` | 19 个纯函数模块（含 `index.ts` 出口）：`deepExtend`/`deepSet`/`mergeProps`/`toCase`/`json`/`uniqueId`/`mitt`/`type`/`debounce`… | 极少改；改了要跑 `utils.test.ts` |
| `core/reactivity.ts` | MobX 适配：`reactive`/`ref`/`computed`/`watch`/`effect`/`nextTick`/`markRaw` | 改响应式语义时（高风险，跑全量） |
| `core/factory/` | `parser`/`creator`/`maker`/`node`/`manager`/`context`：规则 → 节点树 | 改规则解析语义时 |
| `core/frame/` | `FormCreate` 工厂、表单实例与 63 个 API、`fetch`、`language`、`attrs`、`util` | 改表单 API 时 |
| `core/handler/` | 装载（`loader`）/取值（`input`）/校验与联动（`context`、`effect`）/生命周期（`lifecycle`）/分页（`page`） | 改运行时行为时 |
| `core/render/` | `ctx` → React 元素（`index`、`render`、`cache`）：缓存、插槽、`wrap`、`modelField` | 改渲染结构时（最容易「改了规则界面不变」） |
| `core/components/` | `formCreate.tsx`（`FcForm` 外壳）、`fragment.tsx` | 改表单壳 props/事件时 |
| `antd/alias.ts` | `type` → 组件名（`input → aInput`、`upload → fcUpload`、`group → fcGroup`…） | 新 `type` 要映射到 antd 组件时 |
| `antd/components.ts` | `RAW_COMPONENTS` + `antdCompat`（清洗 `onUpdate*`/`class` 等非 antd props） | 注册新的 antd 组件时 |
| `antd/parsers/` | 取值转换器：`input`/`checkbox`(+`radio`,`select`)/`datePicker`/`rangePicker`/`timePicker`(+`timeRangePicker`)/`hidden`/`transfer`/`tree`/`row`/`upload` | 改「表单值 ↔ 组件值」转换时 |
| `antd/` 其余 | `manager.ts`（`makeWrap` 等表单项包装）、`maker.ts`、`api.ts`、`config.ts`、`modelFields.ts` | 改 antd 适配行为时 |
| `antd/conf.ts` | `encodeConf`/`encodeFields`/`decodeConf`/`decodeFields`/`parseFormData`/`buildFormData` | **数据契约**，改动要同步集成测试 |
| `antd/components/` | `FcUpload`/`FcFrame`/`FcSubForm`/`FcGroup`/`FcFormItem`/`AntdFormShell` | 改自定义运行时组件时 |
| `designer/FcDesigner.tsx` | 主壳：`observer(forwardRef)`、`uiSnapshot`、`registerDesignerComponents()` 调用、`FcDesignerRef` 方法表、预览挂载 | 新增 UI 驱动状态 / 对外方法 |
| `designer/state.ts` | `createDesignerState()`：配置、菜单、物料注册、`makeRule`/`loadRule`/`parseRule`、`setRule`/`getRule`/`getJson`、`setOption`/`getOption`、选中态与面板数据、操作记录、拖拽方法、预览/导出 | 绝大多数行为改动 |
| `designer/designerState.tsx` | 面板上下文 `DesignerContext`/`useDesigner`/`useDesignerT`、字段值适配 `fieldValue`/`emitFieldValue` | 面板控件取值/写值 |
| `designer/panels.tsx` | `buildPanelOptions`、`PanelForm`、`Base/Props/Style/Validate/Form/Event` 面板、`PANEL_COMPONENTS` | 改面板渲染与区块 |
| `designer/config/index.ts` | `ruleList`（44 个物料，顺序决定左栏顺序）、`defaultDrag(rule)` | 注册物料 |
| `designer/config/menu.ts` | 左栏分组 `main`/`subform`/`aide`/`layout` | 加分组 |
| `designer/config/rule/*.ts` | 44 个物料配置 | 新增/改写物料 |
| `designer/config/base/*.ts` | 右侧基础/表单/样式/校验面板的默认规则 | 加成通用配置项 |
| `designer/components/index.ts` | `registerDesignerComponents()`、`addComponent(id, runtime, canvasView)` | 注册面板控件 / 画布视图 / 运行时组件 |
| `designer/components/*.tsx` | 面板内控件与视图（`FieldInput`/`TypeSelect`/`Struct`/`StructEditor`/`FnEditor`/`FnInput`/`FnConfig`/`Validate`/`FetchConfig`/`EventConfig`/`LanguageConfig`/`OptionsTextInput`/`PropsInput`/`TableOptions`/`TreeOptions`/`ValueInput`/`Required`/`FormLabel`/`FcTitle`/`Warning`/`Row`/`JsonPreview`/`SignaturePad`/`HtmlEditor`/`LanguageInput`） | 新增控件 |
| `designer/components/style/*` | 13 个样式控件（颜色/背景/边框/圆角/阴影/字号/位置/尺寸/间距…） | 改样式面板 |
| `designer/components/{table,tableForm,tree}/*` | 表格视图与选区、表格表单、结构树 | 改对应视图 |
| `designer/components/drag/*` | `DragProvider`（唯一 `DndContext`）、`DragBox`、`DragTool`、`util`（纯逻辑） | 改拖拽 |
| `designer/shell/*` | `LeftModuleBar`/`MenuPanel`/`CanvasToolbar`/`RightPanel`/`PreviewModal` | 改布局与交互入口 |
| `designer/utils/*` | `localeProps`/`localeOptions`/`makeOptionsRule`/`makeTreeOptionsRule`/`makeRequiredRule`/规则树/`sql`/`template`/`message` | 改面板文案与导出 |
| `designer/locale/*` | `zh-cn`/`en` 文案（纯数据） | 新增文案键 |
| `designer/style/*` | `index.css`（`_fc-*`/`_fd-*`）、`icon.css`（`icon-*`）、图标字体 | 一般不改（视觉契约） |
| `runtime/FormRuntime.tsx` | `conf + fields` → 表单；`onReady` 拿 api | 改运行态出口 |
| `runtime/props.ts` | `buildRuntimeProps(conf, fields)`：容错解码（脏数据不白屏） | 改解码容错 |
| `pages/*` | 列表 / 设计器 / 填报 / 填报列表 / 单据详情 | 业务接线 |
| `api/*` | `http.ts` + `formDesigner.ts`（模块内自带，不 import `web/src/api`） | 接口契约变化 |

---

## 2. 扩展点索引

| 我要… | 改这里 | 入口符号 / 字段 | 备注 |
|---|---|---|---|
| 新增一个物料 | `designer/config/rule/<name>.ts` + `designer/config/index.ts` | 配置对象 `name/menu/icon/label/input/rule()/props()`；`ruleList` 数组 | 见 `AGENTS.md` §4 六步 |
| 改某个物料拖入后的默认值 | 同上的 `rule()` | — | 只影响新拖入；历史数据看下一行 |
| 给历史 `fields` 补默认值 | 物料 `loadRule(rule)` | `loadRule` | 每次 `setRule` 都会调用 |
| 给指定物料/全部物料加面板字段（不改源码） | `FcDesigner` 的 `config` | `componentRule[name]` / `componentRule.default` / `baseRule` / `formRule` / `validateRule` / `appendConfigData` | `getPropsRule`、`updateRuleFormData` |
| 新增右侧面板控件 | `designer/components/Xxx.tsx` + `designer/components/index.ts` | `registerDesignerComponents()` 里 `designerForm.component('Xxx', Xxx)` | 面板 `props()` 里用 `{ type: 'Xxx' }` |
| 新增画布专用视图 | `designer/components/index.ts` | `addComponent(id, runtime, canvasView)` 的第 3 参 | 画布用第 3 参，运行时用第 2 参 |
| 新增运行时组件 | `antd/components.ts`（antd 组件）或 `designer/components/index.ts`（自定义） | `RAW_COMPONENTS` / `addComponent` 第 2 参 | 同步在 `antd/alias.ts` 挂 `type` |
| 新增左栏分组 | `designer/config/menu.ts` + `designer/config/rule/*.ts` 的 `menu` | `menus` 数组 | 补 `locale` 的 `menu.<name>` |
| 新增容器物料 | `designer/config/rule/<name>.ts` | `drag`/`inside`/`children`/`childrenLen`/`maxChildren`/`allowDragTo` | 见 `AGENTS.md` §7 |
| 改拖拽落点规则 | `designer/components/drag/util.ts`（纯函数）+ `DragProvider.onDragEnd` | `resolveDropIndex`/`moveItem`/`checkAllowDrag` | 先补 logic 测试 |
| 改画布刷新行为 | `designer/state.ts` | `refreshCanvas` / `refreshCanvasTree` / `setTopChildren` | 见 `AGENTS.md` §6 |
| 新增设计器对外方法 | `designer/state.ts`（返回对象）+ `designer/FcDesigner.tsx`（`FcDesignerRef`） | `createDesignerState` 的返回、`useImperativeHandle` | 两处都要加 |
| 新增表单级配置项（保存进 `conf`） | `designer/config/base/form.ts` + `state.setOption/getOption` | `formOptChange`、`_event`、`_submitBtn` | `getOption` 会做空值清理 |
| 改 `conf`/`fields` 编解码 | `antd/conf.ts` | `encodeConf`/`encodeFields`/`decodeConf`/`decodeFields` | 三条不变量（I1–I3）必须保持 |
| 改预览导出的代码模板 | `designer/utils/template.ts` | `formTemplate` / `formTemplateV3` / `htmlTemplate` | 导出的是 React + antd 代码 |
| 改预览的 SQL 导出 | `designer/utils/sql.ts` | `sqlTemplate` / `sqlAlterTemplate` | 物料侧用 `sqlType`（可为函数） |
| 新增文案 | `designer/locale/zh-cn.ts`（+ `en.ts`） | 键路径 `com.<name>.name` / `com.<name>.props.<field>` | 缺文案会回落 `label`/`title` |

---

## 3. 关键符号速查

| 符号 | 位置 | 用途 |
|---|---|---|
| `createDesignerState(config, { t, locale, emit })` | `designer/state.ts` | 建状态 + 全部方法（返回对象就是 API 面） |
| `DesignerConfig` | `designer/state.ts` | 设计器 `config` 的类型（`hiddenMenu`/`hiddenItem`/`updateDefaultRule`/`componentRule`/`appendConfigData`/`formOptions`…） |
| `makeRule(config, _rule?)` | `designer/state.ts` | 规则装配（内部标记、外壳、默认子级） |
| `loadRule` / `parseRule` | `designer/state.ts` | 载入（含迁移钩子） / 导出（剥内部物） |
| `setRule` / `getRule` / `getJson` | `designer/state.ts` | 规则进出（对外主接口） |
| `setOption` / `getOption` / `getOptionsJson` | `designer/state.ts` | 表单配置进出 |
| `refreshCanvas` / `refreshCanvasTree` | `designer/state.ts` | 画布刷新（`version++` + `api.refresh()`） |
| `dragMenu` / `dragAdd` / `dragEnd` / `dragPut` / `checkAllowDrag` / `checkDrag` | `designer/state.ts` | 拖拽落点与权限 |
| `toolActive` / `updateRuleFormData` / `handleChange` / `propChange` / `baseChange` / `styleChange` / `validateChange` | `designer/state.ts` | 选中态与面板数据流 |
| `config.beforeRemoveRule` / `config.beforeActiveRule` | 设计器 `config`（构造函数入参） | 删除前 / 选中前拦截（返回 `false` 即否决） |
| `PANEL_COMPONENTS` / `PanelForm` / `buildPanelOptions` | `designer/panels.tsx` | 右侧面板 |
| `registerDesignerComponents()` / `addComponent(id, runtime, canvasView)` | `designer/components/index.ts` | 组件注册 |
| `useDesigner` / `useDesignerT` / `fieldValue` / `emitFieldValue` / `DesignerProvider` | `designer/designerState.tsx` | 面板上下文与字段值 |
| `FcDesigner` / `FcDesignerProps` / `FcDesignerRef` | `designer/FcDesigner.tsx` | 设计器组件、props、ref（`getRule`/`setRule`/`getJson`/`getOption`/`addComponent`/`addMenu`…） |
| `DesignerDragProvider` / `DragMenuSource` / `DragRegistry` / `useDragDroppable` | `designer/components/drag/DragProvider.tsx` | 唯一 `DndContext`、物料拖源、容器注册表 |
| `DragBox` / `useDragItem` / `DragTool` / `FcxContext` | `designer/components/drag/*` | 容器、条目、画布外壳 |
| `resolveDropIndex` / `moveItem` / `dragItemId` / `isBtnVisible` / `normalizeHandleBtn` | `designer/components/drag/util.ts` | 拖拽纯逻辑（logic 档可直接测） |
| `localeProps` / `localeOptions` / `makeOptionsRule` / `makeTreeOptionsRule` / `makeRequiredRule` | `designer/utils/index.ts` | 面板文案与选项构造 |
| `getRuleTree` / `getRuleDescription` / `getFormRuleDescription` | `designer/utils/index.ts` | 大纲树与只读结构 |
| `sqlTemplate` / `sqlAlterTemplate` | `designer/utils/sql.ts` | 预览 SQL 页签 |
| `formTemplate` / `htmlTemplate` | `designer/utils/template.ts` | 预览「组件/HTML」页签 |
| `designerForm` / `viewForm` | `designer/utils/form.ts` | 画布实例 / 预览实例 |
| `antdFormCreate()` / `install` | `antd/index.ts` | antd 适配工厂（别名、组件、parser、maker 装配） |
| `alias` / `components` / `parsers` | `antd/alias.ts`、`antd/components.ts`、`antd/parsers/index.ts` | `type` → 组件 → 取值转换 |
| `encodeConf` / `encodeFields` / `decodeConf` / `decodeFields` / `parseFormData` / `buildFormData` | `antd/conf.ts` | 数据契约 |
| `FormRuntime` / `buildRuntimeProps` | `runtime/FormRuntime.tsx`、`runtime/props.ts` | 运行态入口 |
| `reactive` / `ref` / `computed` / `watch` / `effect` / `nextTick` / `markRaw` | `core/reactivity.ts` | MobX 语义适配层 |
| `toJson` / `parseJson` / `parseFn` | `utils/json.ts` | 函数序列化（`[[FORM-CREATE-PREFIX-…]]`、`$FN:`/`$FNX:`/`$EXEC:`/`$GLOBAL:`） |
| `uniqueId` | `utils/uniqueId.ts` | 字段名/id 生成（递增计数器，测试可预测） |

---

## 4. 数据的进出（三条链路）

```
设计 → 保存
  FcDesigner.getOption() ──encodeConf──┐
  FcDesigner.getRule()  ──encodeFields─┴─→ { conf: string, fields: string[] } → 后端

回显 → 设计
  { conf, fields } ──decodeConf──→ designer.setOption(...)
                    ──decodeFields→ designer.setRule(...)   // loadRule + makeRule 重新装配

运行 → 填报
  { conf, fields } ──buildRuntimeProps──→ <FormRuntime> → designerForm.$form() → api.validate()/formData()
```

---

## 5. 不要改的地方

| 位置 | 原因 |
|---|---|
| `core/render/*`、`core/frame/*`、`core/handler/*` 的既有语义 | 运行时契约，动一处要全量回归 + `tsc --noEmit` |
| `antd/alias.ts` 的既有键与 `a`/`fc` 前缀命名 | `component()` 会 `delete aliasMap[name]`，裸名会误删别名 |
| `designer/style/index.css`、`icon.css` 的类名 | 视觉契约（`_fc-*`/`_fd-*`/`icon-*`），改名等于重做视觉 |
| `_fc_*` / `__*` 内部标记的命名 | 落库数据与函数序列化依赖 |
| `index.ts` 的导出面、`designer/index.ts` 的子出口 | 其他模块只依赖它们 |
| `web/vitest.config.ts` 的 `isolate` 与四档划分 | 测试基础设施约定（禁止修改） |
| `runtime/props.ts` 的容错口径（脏数据不抛错） | 与后端解码容错一致，改成抛错会让整页白屏 |
| 物料在 `ruleList` 中的相对顺序 | 决定左栏顺序；调整要同批更新计数断言 |

---

## 6. 测试文件分布（本模块）

| 档位 | 文件 |
|---|---|
| logic（`*.test.ts`） | `utils/utils.test.ts`、`core/core.test.ts`、`core/reactivity.test.ts`、`core/frame/frame.test.ts`、`core/frame/api.test.ts`、`core/handler/*.test.ts`、`core/factory/context.test.ts`、`antd/parsers.test.ts`、`designer/state.test.ts`、`designer/panels.test.ts`、`designer/utils/utils.test.ts`、`designer/utils/sql.test.ts`、`designer/components/drag/util.test.ts`、`designer/components/table/lattice.test.ts`、`designer/components/tree/treeUtils.test.ts`、`designer/golden.test.ts`、`runtime/props.test.ts` |
| dom（`*.test.tsx`） | `core/frame/formCreate.test.tsx`、`antd/antd.test.tsx`、`antd/integration.test.tsx`、`designer/config/config.test.tsx`、`designer/integration.test.tsx`、`designer/components/components*.test.tsx` |
| slow / integration | 本模块暂无独立用例；新增时按后缀归位 |

命令与断言要求见 `AGENTS.md` §8。

---

## 7. 相关文档

| 文档 | 用途 |
|---|---|
| `web/src/modules/form-create/README.md` | 来源 commit、批次状态、转译约定、上游怪行为 |
| `doc/technical/form-create库移植计划.md` | §7 关键决策（MobX 等）、§8 批次与文件映射、§10 验收口径 |
| `doc/technical/表单设计器移植计划.md` | §4 数据契约与 I1–I3、§11 验收方式 |
| `doc/technical/动态表单填报与流程触发.md` | `conf/fields` 在填报与流程链路中的消费方式 |
| `web/AGENTS.md` + `web/docs/unit-test-standard.md` | 测试四档、断言强度、红线 |
