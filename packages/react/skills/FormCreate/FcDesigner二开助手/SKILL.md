---
name: FcDesigner二开助手
description: 只做一件事——改本仓库 React 移植源码。二开对象是 web/src/modules/form-create（React 18.3 + antd 6 + MobX 7 + TypeScript 5.6，pnpm，vitest 四档），不是任何外部仓库。应在需要新增/改写物料（designer/config/rule）、改默认规则与默认属性、扩展或重写右侧配置面板（designer/panels.tsx）、注册设计器或运行时组件（registerDesignerComponents / addComponent）、排查 MobX 响应式与「画布不刷新」、扩展拖拽容器、补 vitest logic 测试时启用。不用于页面接入（FcDesigner安装助手 / FormCreate安装助手），也不用于运行态写 rule/option（FcDesigner使用助手 / FormCreate使用助手）。触发词：web/src/modules/form-create、新增物料、designer/config/rule、registerDesignerComponents、MobX、antd 6、vitest。
metadata:
  version: "2.0.0"
  domain: form-create-designer-react
---

# FcDesigner二开助手

`web/src/modules/form-create` 的**源码级二开手册**：物料（左侧组件）、面板（右侧配置）、画布与拖拽、运行时渲染、MobX 状态层、测试与提交。改的是**本仓库源码**，交付物是 TS/TSX 代码 + 测试，不是安装步骤、不是外部仓库补丁、不是构建产物。

## 何时应用

命中以下任一项就用本技能：

- 新增 / 改写 / 下线一个物料（左栏可拖的组件）。
- 改物料拖入时的默认规则、默认属性、右侧配置项的顺序与联动。
- 扩展或重写右侧面板（基础 / 属性 / 样式 / 校验 / 表单 / 事件）、新增面板内控件。
- 新增设计器画布视图或运行时渲染组件（`registerDesignerComponents` / `addComponent`）。
- 改设计器状态层行为：菜单、物料注册、`setRule/getRule`、`setOption/getOption`、撤销重做、选中态。
- 排查「改了 state 但画布/面板不刷新」「拖完排序不对」「容器内子组件加不进去」。
- 给上述改动补 / 改 vitest 用例。

**不适用**（交给兄弟技能，别在这里重复）：

| 问题 | 去哪 |
|---|---|
| 在 React 页面里接设计器 / 渲染器、白屏、样式、依赖 | `FcDesigner安装助手` / `FormCreate安装助手` |
| 运行态写 `rule` / `option` / 联动校验 / 保存回显的业务写法 | `FormCreate使用助手` |
| `useRef<FcDesignerRef>` 方法、`config` 开关、菜单/物料运行时扩展 | `FcDesigner使用助手` |

## 事实基线

| 项 | 值 |
|---|---|
| 源码模块 | `web/src/modules/form-create`（唯一出口 `index.ts`） |
| 技术栈 | React 18.3 + antd 6.x + TypeScript 5.6 + Vite 5；状态用 `mobx` + `mobx-react-lite` |
| 包管理 | pnpm，在 `web/` 下执行 |
| 状态内核 | `core/reactivity.ts`（MobX → `reactive/ref/computed/watch/nextTick/markRaw` 薄适配） |
| 设计器状态 | `designer/state.ts` 的 `createDesignerState()`；`observable(obj, {}, { deep: false })` |
| 数据契约 | `conf`（option JSON 字符串）+ `fields`（每个顶层 rule 一个 JSON 字符串），编解码在 `antd/conf.ts` |
| 测试 | vitest 四档，默认 `node node_modules/vitest/vitest.mjs run --project=logic` |
| 上游来源 | 移植自 form-create `v3.3.6` + form-create-designer `v3.6.0`（MIT），commit 与批次映射见 `web/src/modules/form-create/README.md`、`doc/technical/form-create库移植计划.md` |

> 本模块是上游移植版：规则/面板语义与上游一致，但所有安装方式与 UI 库分支都已换成 React + antd 6，**不要按上游示例的组件名、双向绑定写法或插件安装方式作答**。

## 源码地图（先定位再动手）

| 路径（相对 `web/src/modules/form-create/`） | 职责 | 什么改动落这里 |
|---|---|---|
| `designer/config/rule/<name>.ts` | 43 个上游物料 + 1 个业务物料 `formItem.ts` | 新增/改写物料：`name/menu/icon/label/input/rule()/props()/watch/loadRule/parseRule` |
| `designer/config/index.ts` | `ruleList` 数组（注册顺序）+ `defaultDrag()` | 新物料必须 import 并加入 `ruleList`；未知物料兜底 |
| `designer/config/menu.ts` | 左栏分组：`main`（基础）、`subform`（子表单）、`aide`（辅助）、`layout`（布局） | 新增分组 / 调整分组顺序 |
| `designer/config/base/{field,form,style,validate}.ts` | 右侧基础 / 表单 / 样式 / 校验面板的默认规则 | 给所有组件加通用配置项 |
| `designer/panels.tsx` | `PanelForm` + `Base/Props/Style/Validate/Form/Event` 六个面板容器，`PANEL_COMPONENTS` | 改面板渲染方式、加面板区块 |
| `designer/components/index.ts` | `registerDesignerComponents()`、`addComponent(id, runtime, canvasView)` | 新增面板控件、新增画布视图 / 运行时组件 |
| `designer/components/*.tsx` | 面板内控件（`FieldInput`/`TypeSelect`/`Struct`/`FnEditor`/`EventConfig`/`style/*`…） | 新增控件实现 |
| `designer/components/drag/*` | `DragProvider.tsx`（唯一 `DndContext`）、`DragBox.tsx`、`DragTool.tsx`、`util.ts`（纯逻辑） | 拖拽落点、容器注册、排序 |
| `designer/state.ts` | `createDesignerState()`：配置、菜单、物料、`makeRule/loadRule/parseRule`、`getRule/getJson/setRule`、选中态、操作记录、预览/导出 | 绝大多数行为改动的落点 |
| `designer/FcDesigner.tsx` | 主壳：`observer(forwardRef)`、`uiSnapshot`、对外 `FcDesignerRef`、预览挂载 | 新增 UI 状态、对外新方法 |
| `designer/shell/*` | 左模块条 / 菜单栏 / 画布工具条 / 右栏 / 预览弹窗 | 布局与交互入口 |
| `designer/designerState.tsx` | 面板上下文 `useDesigner()`、字段值适配 `fieldValue` / `emitFieldValue` | 面板控件取值/写值 |
| `designer/utils/*` | `localeProps/localeOptions`、`makeOptionsRule/makeTreeOptionsRule`、`makeRequiredRule`、规则树、SQL/模板导出 | 面板文案与选项构造 |
| `antd/*` | 适配层：`alias.ts`（type→组件名）、`components.ts`、`parsers/*`、`manager/maker/api/conf` | 运行态组件映射与取值转换 |
| `core/*` | 规则模型（`factory`）、表单实例与 63 个 API（`frame`）、生命周期（`handler`）、渲染（`render`）、`reactivity.ts` | 除非改运行时契约，否则只读 |
| `runtime/*` | `FormRuntime`：`conf + fields` → 表单 | 只读，改渲染出口要同步测试 |
| `pages/*` | 列表 / 设计器 / 填报 / 数据详情页 | 业务接线 |

更细的符号级索引（扩展点 → 文件 → 入口）与「不要改的地方」见 `references/module-map.md`。

## 二开流程

### 1) 先归类，再动手（必须）

| 类别 | 判定信号 | 主要落点 |
|---|---|---|
| 物料 | 要一个新的左栏组件，或改某个组件拖入后的默认规则/配置项 | `designer/config/rule/*.ts` + `config/index.ts`（+ 运行态映射） |
| 面板 | 右侧要出现新的配置项/控件/区块 | `props()`、`designer/components/*`、`panels.tsx` |
| 画布与拖拽 | 选中、排序、容器、跨容器、操作按钮 | `designer/state.ts`、`designer/components/drag/*` |
| 状态与接口 | 新状态、新对外方法、`setRule/getRule` 行为 | `designer/state.ts`、`designer/FcDesigner.tsx` |
| 运行态 | 预览/填报与设计态不一致 | `antd/alias.ts`、`antd/components.ts`、`antd/parsers/*` |

### 2) 定位到最小改动面

1. 先确认该行为**已有**还是**新增**：`designer/state.ts` 的返回对象就是方法清单（`makeRule`、`getPropsRule`、`handleChange`、`dragMenu`、`toolActive`…），先搜再用。
2. 物料相关一律先看同类物料的现成写法：普通输入类看 `input.ts`，选项类看 `select.ts`，容器类看 `col.ts` / `formItem.ts` / `group.ts`（含 `loadRule` / `parseRule`）。
3. 只改自己这一类；**不要顺手改 `core/**`、`render`、`antd/alias.ts` 的既有键名**（见「风险点」）。

### 3) 写代码，同时确定三件事

- **生效范围**：只影响新拖入，还是也影响已存 `fields`？
- **导出形态**：改动会不会出现在 `getRule()` / `getJson()` 里？会不会把内部标记带出去？
- **运行态**：新字段/新 `type` 由哪个组件消费（`antd/alias.ts` → `antd/components.ts` → 自定义组件）？

### 4) 验证并交回

- 纯逻辑（状态、规则构造、纯函数）→ logic 档；
- 触及组件渲染 → 追加 dom 档；
- 改 `core/**` 或对外契约 → 追加 `test:all` 与 `tsc --noEmit`；
- 结论必须写出实际执行的命令与结果，不能写「应该没问题」。

## 测试与提交

```bash
# 在 web/ 下
node node_modules/vitest/vitest.mjs run --project=logic src/modules/form-create   # 默认，改完就跑
node node_modules/vitest/vitest.mjs run --project=dom                              # 触及组件/页面
node node_modules/vitest/vitest.mjs run --project=slow                             # 只在改到慢路径
node node_modules/vitest/vitest.mjs run --project=integration                      # 只在改到请求层
node node_modules/typescript/bin/tsc --noEmit                                      # 类型检查
node scripts/test-audit.mjs                                                        # 提交前自检（可选）
```

- 单档命令**必须**带 `--project`；不带会跑四档全量。
- 文件后缀定档：`*.test.ts` → logic，`*.test.tsx` → dom，`*.slow.test.ts(x)` → slow，`*.integration.test.ts(x)` → integration。
- **禁止改 `vitest.config.ts` 里的 `isolate`**（logic / integration 为 `true`，dom / slow 为 `false`）。
- 每个 `it` 上方写 `// @cost ~50ms`，跑过后回填实测值；单用例超 1s 迁到 `*.slow.test.*` 并写慢因。
- 断言要精确（`toBe` / `toEqual` / `toMatchObject`），禁止只有 `toBeTruthy()`、禁止快照、禁止断言 `className`/`style`；单个 `it` 的 `expect` ≤ 5 条。
- 提交：`<type>: <中文说明>`（`feat` / `fix` / `refactor` / `docs` / `test` / `chore`），一个任务一次提交，只 `git add -- <本次路径>`；推送由用户执行。

## 风险点（回答前逐条自检）

| 风险 | 事实 | 应对 |
|---|---|---|
| 默认规则改了但历史表单没变 | `makeRule` 只在**新建**时应用 `rule()` 与 `config.updateDefaultRule`（`!_rule` 分支），载入历史规则时不走 | 历史数据只能在物料 `loadRule(rule)` 里补默认值，或运行态用 `option.global` / parser 兜底；必须写明「只影响新拖入」 |
| 面板字段写了但运行态不生效 | `props()` 只是面板规则，真正消费靠 `rule.props` + 运行态组件 | 面板 `field` 名必须与运行态 props 同名；`type` 必须能在 `antd/alias.ts` / 自定义组件里解析 |
| 画布不刷新 | 状态是 `deep: false` 的 observable；内层 `DragBox` 有 ctx 缓存 | 见 `AGENTS.md` §6 排查顺序；跨容器/重建列表后走 `refreshCanvasTree()` 或 `setRule(getJson())` |
| 内部标记泄漏到 `fields` | `_menu` / `_config` / `_fc_id` / `__fc__` / `DragTool` / `DragBox` 都是设计态内部物 | 导出统一走 `getRule()` / `getJson()`（内部会 `parseRule` 剥壳），不要手写 `JSON.stringify(state.children)` |
| 组件注册只做了一半 | 设计态注册（`dragRuleList` + 菜单）不等于运行态注册（`viewForm.component`） | 用 `addComponent(id, runtime, canvasView)` 一次注册两侧 |
| 改坏 alias 前缀 | `component(name)` 会 `delete aliasMap[toCase(name)]`，裸名会删掉别名 | 沿用 `aInput` / `fcUpload` 这类命名，不要新增裸名 |
| 测试拖慢默认档 | slow 用例混进 `*.test.ts` | 迁到 `*.slow.test.*` 并写根因 |

## 输出要求

回答二开问题时固定给四段：

1. **目标与改动点**：按文件列出（`路径:符号`），一句话说明改什么。
2. **生效范围与兼容**：新拖入 / 已存 `fields` / 运行态 / 导出形态各是什么结论。
3. **验证**：具体命令 + 具体断言（测试文件与用例名），不是「应测试」。
4. **风险与回滚**：最坏情况是什么、怎么撤回（改哪几行、删除哪个分支）。

## 完整参考

- `AGENTS.md`：一次性加载全文（目录职责、新增物料六步、面板与视图、MobX 排查、拖拽容器、测试与提交、已知差异）。
- `references/module-map.md`：模块目录、关键文件、扩展点、**不要改的地方**。
- `web/src/modules/form-create/README.md`：转译约定、已确认的上游怪行为（保留不修）。
- `doc/technical/form-create库移植计划.md` §7（MobX 等关键决策）、§8（批次与文件映射、交付状态）。
- `doc/technical/表单设计器移植计划.md` §4（数据契约 I1–I3）、§11（验收口径）。
- `doc/technical/动态表单填报与流程触发.md`：`conf/fields` 在填报链路里的消费方式。
