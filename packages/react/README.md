# @form-create/react（React + antd 移植版）

本包是 [form-create](https://github.com/xaboy/form-create) 与 [form-create-designer](https://github.com/xaboy/form-create-designer) 的 **React 18 + antd 6** 移植版，用于渲染与设计低代码表单（`conf` + `fields` 契约）。

- 上游运行时：`form-create` `next` 分支 `d388af4cb211ea262d050a6ae2624a471578fb43`（v3.3.6，2026-11-03）
- 上游设计器：`form-create-designer` `next` 分支 `d5ef39661ee516d2e82400ecc8f679bffe1fa6a9`（v3.6.0，2026-11-05）
- 许可：上游均为 **MIT**，本包保留其版权声明与来源记录
- 本包版本号与上游运行时对齐（`3.3.6`），移植批次与对照见使用工程 `jf-hetong` 的 `doc/technical/form-create库移植计划.md`

## 不做什么

- 不引入 `vue` / `@vue/*`（渲染层按 React 重写，响应式由 MobX 适配）
- 不做 AI 面板（上游 `components/ai/*`）
- 不做图表物料（上游本就没有）
- 不移植其它 7 个 UI 适配包（element/naive/arco/tdesign/vant/tiny-vue/antdv-next）
- 不含业务页面与 HTTP 客户端（`pages/`、`api/` 留在使用方工程）

## 目录

```
packages/react/
├── src/
│   ├── index.ts            # 唯一出口
│   ├── utils/              # ← @form-create/utils
│   ├── core/               # ← @form-create/core（渲染层与组件壳按 React 重写）
│   ├── antd/               # ← @form-create/ant-design-vue + components/ant-design-vue
│   ├── designer/           # ← form-create-designer/packages/ant-design-vue
│   └── runtime/            # conf + fields → 运行时表单（本项目补充的通用入口）
├── examples/               # 开发示例（运行时 + 设计器两页）
├── docs/值通道对照表.md     # Vue v-model → React 值通道的对照表 / 准入清单 / 用例矩阵
├── tsconfig.json           # 类型检查（noEmit）
├── tsconfig.build.json     # 声明文件产出
├── vite.build.config.mts   # 库构建（ESM + CJS，CSS 内联）
├── vite.dev.config.mts     # dev 服务（root=examples，直连 src 热更）
└── vitest.config.ts        # 单测（默认 node + SSR 冒烟；交互用例单文件覆盖 jsdom）
```

## 使用

```ts
import { antdFormCreate, FcDesigner, FormRuntime } from '@form-create/react';

// 样式（设计器 index.css / 图标字体 / 面板、frame、group）随 JS 自动注入，无需单独引 CSS。

// 1) 运行时：直接渲染 conf + fields
<FormRuntime conf={conf} fields={fields} value={value} onChange={setValue} />;

// 2) 命令式
const formCreate = antdFormCreate();
const FcForm = formCreate.$form();
<FcForm rule={rule} option={option} modelValue={data} onUpdateModelValue={setData} />;

// 3) 设计器
const ref = useRef<FcDesignerRef>(null);
<FcDesigner ref={ref} height="90vh" />;
```

## 值通道（React 适配的关键差异）

Vue 版 form-create 靠 `props: {[modelField]: value}` + `on: {['update:'+modelField]: cb}` 与组件库的
`emit('update:xxx')` 对接；React 的 antd 没有这个约定，所以适配层要显式翻译：

- 组件事件（`onChange` / `onCheck`）→ `antdCompat`（按 `src/antd/bindings.ts` 登记取值/转换）
  → `onUpdate<ModelField>` → `handle.setValue`：写模型并触发 form-create 的 change 链路；
- 模型写入（`fapi.setValue` / `coverValue` / `resetFields`）→ `syncView` → `manager.fieldChange`
  → `form.setFieldsValue`：把值回流到 antd Form store（同值跳过）；
- `Form.Item` 的 `valuePropName` / `trigger` 按同一张表配置（tree=`checkedKeys`/`onCheck`、
  switch=`checked`、transfer=`targetKeys`），日期在绑定层做 `valueFormat` ↔ dayjs 双向转换；
- 不再使用 antd `onValuesChange` 回写模型（会与组件事件通道双写并绕过 change 链路）。

细节、准入清单与回归矩阵见 [`docs/值通道对照表.md`](./docs/值通道对照表.md)。

## 文件映射（R1）

上游 `packages/utils/lib/` → 本包 `src/utils/`（文件名由小写改为本仓习惯的驼峰，导出名不变）：

| 上游 | 本地 |
| --- | --- |
| `console.js` | `console.ts` |
| `debounce.js` | `debounce.ts` |
| `deepextend.js` | `deepExtend.ts` |
| `deepset.js` | `deepSet.ts` |
| `extend.js` | `extend.ts` |
| `index.js` | `index.ts`（导出面与上游一致，另补类型导出） |
| `json.js` | `json.ts` |
| `mergeprops.js` | `mergeProps.ts` |
| `mitt.js` | `mitt.ts` |
| `modify.js` | `modify.ts` |
| `slot.js` | `getSlot.ts`（导出名仍是 `getSlot`） |
| `toarray.js` | `toArray.ts` |
| `tocase.js` | `toCase.ts` |
| `todate.js` | `toDate.ts` |
| `toline.js` | `toLine.ts` |
| `topromise.js` | `toPromise.ts` |
| `tostring.js` | `toString.ts` |
| `type.js` | `type.ts` |
| `unique.js` | `uniqueId.ts`（导出名仍是 `uniqueId`） |

## 转译约定

1. **行为等价优先**：逻辑顺序、边界判断、默认值一律照抄；上游的"怪行为"（如 `deepSet` 空路径、`toDate` 非法值原样返回）也保留，并在注释里写明原因。
2. **只补类型，不改语义**：`any` 优先于"顺手收紧"；收紧类型会改变运行时行为的地方一律不动。
3. **保留上游标记**：`__json` / `__origin` / `__emit` / `__inject` / `_clone` / `__ctrl` 等内部约定不改名，`conf`/`fields` 的落库格式依赖它们。
4. **注释写"为什么"**：每处与上游不同（命名、类型、ES 版本）都在文件头注明。

## L1 对照中已确认的上游怪行为（保留，不修）

移植原则是"先照抄再谈修"，下面几处已用单测固定，避免后续被"顺手优化"改掉契约：

| 位置 | 上游行为 | 现状 |
| --- | --- | --- |
| `handler/page.js` | 用数组当 bus 事件键（`bus.$on(EVENT, fn)`），且全仓库没有任何地方 emit `hook:updated`/`hook:mounted` → **分页自动翻页实际是死路径**（只加载首批） | 保留；`handler.test.ts` 固定"emit 后 first 不变" |
| `frame/util.toProps` | 带横线的事件名（`item-click`）在 `k = toCase(k)` 后仍用新键 `rule.on[k]` 取值 → 得到 `undefined` | 保留；`core.test.ts` 固定 |
| `handler/inject.parseEmit` | `emit: [['change']]` 这类嵌套数组会走到 `toCase(array)` 抛错 | 保留；`handler.test.ts` 断言 `toThrow` |

## 命令

```bash
pnpm --filter @form-create/react run dev         # 开发示例，http://localhost:8090
pnpm --filter @form-create/react run typecheck   # 类型检查
pnpm --filter @form-create/react run test        # 单测
pnpm --filter @form-create/react run build       # 产出 dist（ESM + CJS + d.ts）
```

dev 示例（`examples/`）分两页：

- **运行时渲染**：`FormRuntime` 读 `conf` + `fields`，右侧实时显示 `api.formData()`；
- **表单设计器**：`FcDesigner` + `ref`，可载入示例规则、读取 `getJson()`/`getOption()`、预览、撤销重做。

示例直接 `import '../src'`，改源码即热更，不需要先构建；端口默认 `8090`（避开 Vue 版 antdv 示例的 `8080`）。

单测覆盖：`deepSet` / `deepExtend`（含 `_clone` 与 `__ctrl`）/ `deepCopy` / `extend` / `copy` / `toJson` / `parseJson`（含 `$FN:`、`$FNX:`、`$GLOBAL:`）/ `toCase` / `toLine` / `toArray` / `toString` / `toPromise` / `toDate` / `is` / `hasProperty` / `uniqueId` / `Mitt` / `mergeProps` / `getSlot` / `debounce` / `$set` / `$del` / `format`；以及 core / handler / render / antd / designer 各层的 golden 与集成用例。

## 与使用工程的差异

- 设计器的样式（`designer/style/index.css`、`icon.css`、`panels.css`）随 JS 内联，字体 `fonts/fc-icons.woff` 随包发布；
- 设计器导出模板（`designer/utils/template.ts`）中的 import 已对齐包名 `@form-create/react`；HTML 模板的 importmap 使用 `./node_modules/@form-create/react/dist/index.mjs`，按实际部署路径替换即可；
- 业务页面（列表/设计器页/填报页）与 `/forms` HTTP 接口不在本包内。

> AI生成
