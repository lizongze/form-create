# React 模块接入参考（FormCreate 移植版）

> 面向「把 `web/src/modules/form-create` 接进 React 页面」的细节参考。口径以代码为准：
> `web/src/modules/form-create/**`、`web/package.json`、`web/tsconfig.json`、`web/vite.config.ts`、`web/src/main.tsx`。
> 本文只讲**接入**（import 路径、依赖、构建配置、样式、身份头、报错）；`rule`/`option` 语义见 `FormCreate使用助手`，
> 设计器 `ref`/`config` 全表见 `FcDesigner使用助手`。

---

## 目录

- [1. 模块与公开出口](#1-模块与公开出口)
- [2. import 路径矩阵](#2-import-路径矩阵)
- [3. 依赖与版本（antd 6 为准）](#3-依赖与版本antd-6-为准)
- [4. Vite / TypeScript 配置](#4-vite--typescript-配置)
- [5. 样式归属](#5-样式归属)
- [6. 身份头与代理](#6-身份头与代理)
- [7. 数据契约的形状陷阱](#7-数据契约的形状陷阱)
- [8. 常见报错对照](#8-常见报错对照)
- [9. 自检命令](#9-自检命令)

---

## 1. 模块与公开出口

根出口 `web/src/modules/form-create/index.ts`（唯一稳定入口）：

| 导出 | 类型 | 源码位置 | 用途 |
|---|---|---|---|
| `FormRuntime` | 组件 | `runtime/FormRuntime.tsx`（index.ts:38） | `conf` + `fields` → 表单 |
| `FormRuntimeProps` | 类型 | 同上（index.ts:39） | 运行态 props |
| `designerForm` | 工厂实例（`any`） | `designer/utils/form.ts`（index.ts:40） | `designerForm.create(rule, option, extraProps)`、`designerForm.$form()` |
| `FcDesigner` | 组件 | `designer/FcDesigner.tsx`（index.ts:42） | 设计器主壳（`forwardRef` + `observer`） |
| `FcDesignerProps` / `FcDesignerRef` | 类型 | 同上（index.ts:43） | props 与 `useRef<FcDesignerRef>` |
| `designer` | 命名空间 | `designer/index.ts`（index.ts:29） | 设计器与设计器工具的全部导出（`designer.FcDesigner`、`designer.designerForm`、`designer.t`…，与上面顶格导出是同一个组件） |
| `formDesignerApi` | 命名空间 | `api/formDesigner.ts`（index.ts:36） | 表单/数据/流程 HTTP |
| 页面 | 组件 ×5 | `pages/*`（index.ts:31-35） | `FormListPage`、`FormDesignerPage`、`FormFillListPage`、`FormFillPage`、`FormDataDetailPage` |
| 编解码 | 函数 | `antd/conf.ts`（index.ts:21-28） | `decodeConf`、`decodeFields`、`encodeConf`、`encodeFields`、`parseFormData`、`buildFormData` |
| 底层工厂 | 函数 | `antd/index.ts`（index.ts:19-20） | `antdFormCreate`、`antdInstall`（一般不用） |

设计器子出口 `web/src/modules/form-create/designer/index.ts`：

| 导出 | 源码位置 | 说明 |
|---|---|---|
| `FcDesigner` | designer/index.ts:32 | 设计器组件（`forwardRef`，`observer` 包裹） |
| `FcDesignerRef` / `FcDesignerProps` | designer/index.ts:33 | `useRef<FcDesignerRef>` 与 props 类型 |
| `designerForm` / `viewForm` | designer/index.ts:18 | 画布实例 / 预览实例 |
| `designerMenus`、`designerRuleList`、`baseField/baseForm/baseStyle/baseValidate` | designer/index.ts:22-26 | 物料与面板配置（扩展时才用） |

注意两点：

1. 设计器有**两条等价入口**：根出口具名 `FcDesigner` / `FcDesignerProps` / `FcDesignerRef`（`index.ts:42-43`），以及 `designer` 命名空间与 `designer/index.ts` 子出口——同一个组件、同一份类型。差别只在**依赖面**：根出口会连带引入 5 个页面，因此宿主需要 `react-router-dom`；只接设计器时用 `../modules/form-create/designer` 更聚焦。
   > 真正会报 `does not provide an export named 'Xxx'` 的是**导出名拼错 / 大小写不符 / 对根出口或子出口用默认导入**这三类（见 §2），不是「根出口没有这个导出」。
2. 根出口会静态引入 5 个页面与设计器，因此**从根出口引入 = 连带引入 `react-router-dom` 与设计器 CSS**。只想要渲染器时，可深引 `../modules/form-create/runtime/FormRuntime`（这是依赖隔离用法，不是本仓推荐写法；本仓内部一律走根出口）。

`FormRuntime` 真实 props（`runtime/FormRuntime.tsx:14-26`）：

```ts
interface FormRuntimeProps {
  conf?: string | Record<string, any>;   // option 的 JSON 字符串（或对象）
  fields?: string[] | any[];             // 每个顶层 rule 一个 JSON 字符串
  value?: Record<string, any>;           // 即 modelValue（受控值）
  disabled?: boolean;
  onReady?: (api: any) => void;
  onChange?: (...args: any[]) => void;
  onSubmit?: (...args: any[]) => void;
  onReset?: (...args: any[]) => void;
  extraProps?: Record<string, any>;      // 唯一会透传给内部表单的扩展口
  [key: string]: any;
}
```

> 除 `extraProps` 里的键，其它自定义键**不会**透传给内部 `<Form>`；需要给表单传 `name`、`index`、`subForm` 之类，请放进 `extraProps`。

---

## 2. import 路径矩阵

本仓**没有**路径别名（`tsconfig.json` 无 `paths`、`vite.config.ts` 无 `resolve.alias`），全部用相对路径：

| 目标文件 | 到模块根 | 到设计器子出口 | 到 HTTP 错误工具 |
|---|---|---|---|
| `web/src/App.tsx` | `./modules/form-create` | `./modules/form-create/designer` | `./modules/form-create/api/http` |
| `web/src/pages/X.tsx` | `../modules/form-create` | `../modules/form-create/designer` | `../modules/form-create/api/http` |
| `web/src/components/flow/X.tsx` | `../../modules/form-create` | `../../modules/form-create/designer` | `../../modules/form-create/api/http` |
| 模块内部 | `../` | `./designer` | `../api/http` |

正反样例（正面来自真实页面，反面都来自真实踩坑）：

```ts
// ✓ 根出口：组件、类型、编解码、API 一次拿全（推荐）
import { FcDesigner, FormRuntime, designerForm, encodeConf, encodeFields, formDesignerApi } from '../modules/form-create';
import type { FcDesignerRef } from '../modules/form-create';

// ✓ designer 子出口：只接设计器，不连带加载 pages/*（宿主没装路由依赖时更稳）
import { FcDesigner } from '../modules/form-create/designer';
import type { FcDesignerRef } from '../modules/form-create/designer';

// ✗ 相对层级写错（文件在 web/src/pages/ 时少写了一层 ../modules）
import { FcDesigner } from '../form-create';
// Vite: Failed to resolve import "../form-create"；TS2307: Cannot find module

// ✗ 导出名拼错/大小写不符
import { Fcdesigner } from '../modules/form-create';
// does not provide an export named 'Fcdesigner'；TS2724 会提示 Did you mean 'FcDesigner'?

// ✗ 对根出口或子出口用默认导入（两处都只有具名导出）
import FcDesigner from '../modules/form-create';
// does not provide an export named 'default'
//（只有单文件 designer/FcDesigner.tsx 自带 export default，可 import FcDesigner from '.../designer/FcDesigner'）

// ✗ 本仓没有这个别名（TS2307 + Vite resolve 失败）
import { FormRuntime } from '@/modules/form-create';
```

> 设计器「生成代码」面板输出的 demo 片段里带 `@/modules/form-create`（`designer/utils/template.ts:12-17`、`:85`）。那是导出产物，粘回本仓必须换成相对路径。

---

## 3. 依赖与版本（antd 6 为准）

`web/package.json`（app 名 `bidding-web`）里与本模块直接相关的依赖：

| 包 | 版本 | 说明 |
|---|---|---|
| `react` / `react-dom` | `^18.3.1` | `create()` 内部用 `createRoot` + `flushSync` 同步挂载 |
| `antd` | `^6.7.2` | **唯一 UI 来源**；模块直接 `import { … } from 'antd'` |
| `@ant-design/icons` | `^6.3.4` | 设计器与页面图标 |
| `mobx` / `mobx-react-lite` | `^7.1.8` / `^5.1.4` | 模块内部响应式（设计器状态是 MobX observable） |
| `@dnd-kit/core` / `sortable` / `utilities` | `^6.3.1` / `^10.0.0` / `^3.2.2` | 设计器拖拽 |
| `dayjs` | `^1.11.13` | 日期字段与格式化 |
| `react-router-dom` | `^6.28.0` | 根出口的 5 个页面依赖它 |

新工程要复用这套接入口径时，按上面的版本区间安装即可（包管理器用仓库既有的 pnpm）：

```bash
pnpm add react@^18.3.1 react-dom@^18.3.1 antd@^6.7.2 @ant-design/icons@^6.3.4 \
  mobx@^7.1.8 mobx-react-lite@^5.1.4 dayjs@^1.11.13 react-router-dom@^6.28.0 \
  @dnd-kit/core@^6.3.1 @dnd-kit/sortable@^10.0.0 @dnd-kit/utilities@^3.2.2
```

**版本不匹配的判定口径**：

- `pnpm ls antd` 必须只有一份 6.x；出现 5.x 或两处副本时，模块内 `Layout`/`Modal`/`App` 的行为与类型都对不上（典型症状：`Invalid hook call`、`Cannot read properties of null (reading 'useContext')`、`destroyOnHidden` 之类新属性不生效）。
- `pnpm ls react` 同理只能有一份 18.x。antd 6 与 react-dom 的版本错位会直接让组件树挂不起来（页面白屏 + 控制台 hook 报错）。
- 升级 antd 主版本属工程级改动，需单独验证设计器面板与运行态控件，不在「接入」范围内顺手做。

---

## 4. Vite / TypeScript 配置

`web/vite.config.ts`（现状，8 行）：

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8080' } },
  preview: { port: 4173, proxy: { '/api': 'http://localhost:8080' } },
});
```

接入本模块**不需要**额外加：

- 不需要 CSS 预处理器或 `css.modules` 配置（设计器 CSS 是普通 `.css`，由组件 `import`）。
- 不需要字体/资源 loader（`designer/style/fonts/fc-icons.woff` 由 Vite 默认按静态资源处理）。
- 不需要 `optimizeDeps` 特例、`resolve.alias` 或 `define`。
- 不需要为 `mobx`/`antd` 配 CDN externals。

`web/tsconfig.json` 的关键项：

| 项 | 值 | 影响 |
|---|---|---|
| `jsx` | `react-jsx` | 示例写成 `.tsx` 即可，不必 `import React` |
| `moduleResolution` | `bundler` | 可以不带扩展名导入 |
| `strict` | `true` | `api` 是 `any`；自写状态要给明确类型，禁止隐式 `any` 报错 |
| `include` | `["src"]` | 放在 `src` 外的新文件不参与类型检查 |
| `paths` | **无** | 所以没有 `@` 别名 |

构建命令（`web/package.json`）：`pnpm build` = `tsc --noEmit && vite build`，`pnpm typecheck` = `tsc --noEmit`。接入期自查用后者即可。

---

## 5. 样式归属

| 层 | 谁提供 | 依据 |
|---|---|---|
| antd 基础样式与主题 | 宿主应用：`web/src/main.tsx` 引 `antd/dist/reset.css`，并用 `ConfigProvider` + `App` 包裹 | `web/src/main.tsx` |
| 设计器样式（左中右三栏、图标字体、面板） | 模块自己：`FcDesigner` 顶部 `import './styles'` → `designer/styles.ts` 汇总 `style/index.css`、`style/icon.css`、`components/panels.css` | `designer/FcDesigner.tsx:49`、`designer/styles.ts:9-13` |
| `frame` / `group` 组件样式 | 各自组件文件内 `import '../styles/frame.css'` / `group.css` | `antd/components/Frame.tsx:26`、`antd/components/Group.tsx:25` |
| 运行态表单 | **无需额外 CSS** | `runtime/FormRuntime.tsx` 不引样式 |

结论：**接入方一个 CSS 语句都不用写**。若页面样式异常，先查宿主是否引了 `antd/dist/reset.css`、是否被全局样式覆盖（设计器用 `._fc-*` 类名，理论上不会互相污染）。

设计器画布可见性还有一个结构前提：`._fc-designer { height: 100%; min-height: 500px; }`（`designer/style/index.css:40-51`）。父容器没有高度、或首次渲染时处于 `display:none`（未打开的 Modal、非激活 Tabs），画布就看不到；显式传 `height`（`"90vh"` 或数字像素）最稳。

---

## 6. 身份头与代理

`api/http.ts` 的固定口径：

| 项 | 值 |
|---|---|
| 表单接口基址 | `FORM_DESIGNER_API_PATH = '/api/v1/form-designer'` |
| 流程接口基址 | `FLOW_API_PATH = '/api/v1/flow'` |
| 前缀 | `VITE_API_BASE`（默认空 = 同源），末尾斜杠会被去掉 |
| 身份头 | `X-Dev-User: <当前身份>` |
| 可选鉴权 | `VITE_API_TOKEN` 非空时加 `Authorization: Bearer <token>` |
| 身份解析顺序 | `?user=` 查询参数 → `localStorage['zb.devUser']` → 默认 `zhangmin` |
| 错误类型 | `FormDesignerApiError { status, code, message, requestId }`；`errorMessageOf(e, fallback)` 取文案 |
| 204/空响应 | 返回 `undefined` |

dev 下 `web/vite.config.ts` 把 `/api` 代理到 `http://localhost:8080`，所以**默认不需要配 CORS**。后端不在 8080 时二选一：

1. 改 `server.proxy` 目标（只影响本地 dev）；
2. 设 `VITE_API_BASE=http://<host>:<port>`（跨源，需要后端允许 `X-Dev-User` 与 `Authorization` 头）。

页面里的身份切换：地址栏加 `?user=郑楠` 之类的值，或写 `localStorage.setItem('zb.devUser', 'zhangmin')`。403 时优先怀疑身份，而不是表单数据。

---

## 7. 数据契约的形状陷阱

| 你手上的值 | 能否直接当 `conf` / `fields` | 说明 |
|---|---|---|
| `getForm(id)` 返回的 `conf`（string） | ✓ `conf` | option JSON 字符串 |
| `getForm(id)` 返回的 `fields`（string[]） | ✓ `fields` | 每项一个 rule |
| `getVersion(...)` 返回的 `conf` / `fields` | ✓ | 与 `getForm` 同构，历史版本渲染用这条 |
| `fieldsJson`（整数组一个字符串） | ✗ | 会渲染出空表单（`Array.isArray(fields)` 为假） |
| 设计器 `getJson()` | ✗ | 它是**整个 rule 数组**的 JSON；落库要 `encodeFields(getRule())` |
| 设计器 `getOptionsJson()` | ✓ `conf` 等价物 | `toJson([option]).slice(1,-1)` 的产物 |
| 设计器 `getOption()`（对象） | ✓ 但应先 `encodeConf` | 直接存对象会让后端列类型不匹配 |

解码分两层，别混：

- `decodeConf` / `decodeFields`（`antd/conf.ts`）只做「空值归一 + 逐项 `parseJson`」，**不吞异常**：非法 JSON 会直接抛（`parseJson` 就是 `JSON.parse` 加 reviver）。自己调来回显时包 `try/catch`。
- `buildRuntimeProps`（`runtime/props.ts`）才逐项容错：`conf` 非法 → `{}`；`fields` 里非法项跳过并计 `invalidCount`。**它不会抛错**，所以经 `<FormRuntime>` 接入时，形状错了只表现为「表单为空 / 少字段」，排错第一步永远是打印实际的 `typeof conf` 与 `Array.isArray(fields)`。

`FormRuntime` 与 `create()` 的 `conf` 都只该是纯 JSON：

- `create()` 内部会 `delete formOption.el` 后再渲染（`core/frame/index.ts:155-160`），所以你传 `{...option, el: host}` 是安全的；
- 但**不要把这份带 `el` 的对象缓存下来再传给 `FormRuntime`**：`FormRuntime` 用 `JSON.stringify(conf)` 做 memo 依赖（`runtime/FormRuntime.tsx:31-34`），DOM 节点会直接抛 `Converting circular structure to JSON`。

---

## 8. 常见报错对照

### 8.1 `Cannot find module` / `Failed to resolve import`

- **TS2307**：相对层级算错，或写了 `@/modules/form-create`。本仓无别名。
- **Vite 侧**：`Failed to resolve import "../modules/form-create" from "src/pages/X.tsx"` — 同样是层级问题，注意 `pages` vs `components/flow` 差一层。
- 大小写敏感：`modules/form-create`（全小写）不是 `FormCreate`。

### 8.2 antd 版本不匹配

- 症状：`Invalid hook call`、`Cannot read properties of null (reading 'useContext')`、`Warning: [antd: App] ...`、设计器右栏控件样式错乱、`destroyOnHidden` 等新属性无效。
- 处理：`pnpm ls antd react`；用 `pnpm why antd` 找第二份来源；确认只有 6.x 与 react 18.x 各一份。

### 8.3 白屏

按概率排序的四个成因（都能在本文档对应到代码）：

1. **导入写错**：相对层级少一层（`Failed to resolve import`）、导出名拼错或大小写不符（`Fcdesigner` / `FormRunTime`），或对根出口与子出口用了默认导入 → 模块加载失败、整页空白。按 `index.ts` 的导出清单核对拼写（§1），路径层级按 §2 的表重算。
2. **`fields` 形状不对**：`fieldsJson` / `getJson()` 当 `fields` → 表单区空白、无报错。
3. **宿主节点没挂上**：命令式 `create()` 时 `ref.current` 为 `null` → 表单被挂到 `document.body`，容器空白且页面底部多出一张表单。
4. **设计器容器无高度/被隐藏**：`._fc-designer` 依赖父高度；未打开的 Modal/Tabs 里首渲染，画布不可见。

### 8.4 ref 时序

- `useRef<FcDesignerRef>(null)` 在第一帧渲染时是 `null`；只有组件**已挂载**后才有值。
- 设计器**必须常驻渲染**：`{loading ? null : <FcDesigner/>}` 会让异步数据回来时 `ref.current === null`，`setOption/setRule` 静默失效（回显丢失）。
- `FormDesignerPage` 的演示分支用 `40 × 50ms` 轮询等 `ref.current`（`pages/FormDesignerPage.tsx:68-85`），是兜底写法，不是首选。
- 运行态 `onReady` 是唯一可靠的「api 可用」时机；不要在组件函数体里读 `apiRef.current`。

### 8.5 `Converting circular structure to JSON`

- 触发点：把含 DOM 节点、`api` 引用或 MobX 节点的对象当 `conf` 传（见 §7）。
- 处理：`conf` 只传 `encodeConf(option)` 的字符串或纯对象；不要持久化 `el`；不要把 `api` 塞进 `option.formData`。

### 8.6 接口错误

- `FormDesignerApiError(code: 'NETWORK_ERROR')`：代理没起、后端没开，或 `VITE_API_BASE` 指错。
- `403 / FORBIDDEN`：`X-Dev-User` 身份不对（默认 `zhangmin`），后端 `op:form-designer:*` 闸门只放行特定角色。
- `404 FORM_DESIGNER_NOT_FOUND`：表单 id 不存在（`form_designer_form`）。
- 页面侧一律用 `errorMessageOf(e)` 展示，不要 `e.toString()`（会把 `Error:` 前缀带进 UI）。

---

## 9. 自检命令

```bash
cd web

# 类型检查（接入期最有用：抓 2307/2305/2322）
pnpm typecheck

# 模块单测（logic 档，纯逻辑与编解码）
node node_modules/vitest/vitest.mjs run --project=logic src/modules/form-create

# 改到组件/页面时：DOM 档（SSR 冒烟）
node node_modules/vitest/vitest.mjs run --project=dom src/modules/form-create

# 本地起服务（5173，/api 代理到 8080）
pnpm dev
```

页面级手工验收：运行态检查「字段齐全、必填能拦、提交后 Network 里 `POST /forms/{id}/data` 200」；设计器检查「左物料能拖入、右栏能改属性、保存后 `conf` 是字符串且 `fields` 长度等于顶层规则数」。
