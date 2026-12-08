# FcDesigner（React + antd 6 移植版）接入参考

本文件与 `AGENTS.md` 配套：`AGENTS.md` 保留 props / config / ref 语义与排障口径，这里给**可直接照抄的接入细节**（模块导入、依赖、Vite/TS、代理与身份头、路由、样式、常见报错）。

所有路径相对 **FcDesigner安装助手** 目录；仓库内的相对路径以 `web/src` 为根推算。

---

## 一、模块导入

### 1.1 四条可用写法（都在本仓库里成立）

```tsx
// A. 根出口（web/src/modules/form-create/index.ts）——推荐：组件、类型、编解码、API 一处拿全
import { FcDesigner, type FcDesignerRef } from '../modules/form-create';

// B. designer 子出口（designer/index.ts）——只接设计器时更聚焦，不会一并加载 pages/*
import { FcDesigner, type FcDesignerRef } from '../modules/form-create/designer';

// C. 直连组件文件（仓库内真实页面用的就是这条；本文件另有 default 导出）
import { FcDesigner } from '../modules/form-create/designer/FcDesigner';
import type { FcDesignerRef } from '../modules/form-create/designer/FcDesigner';

// D. designer 命名空间（历史写法，仍可用）
import { designer } from '../modules/form-create';
const { FcDesigner } = designer;
```

根出口与子出口的导出语句（都是**具名导出**）：

```ts
// web/src/modules/form-create/index.ts
export { FcDesigner } from './designer/FcDesigner';
export type { FcDesignerProps, FcDesignerRef } from './designer/FcDesigner';

// designer/index.ts
export { FcDesigner } from './FcDesigner';
export type { FcDesignerProps, FcDesignerRef } from './FcDesigner';
```

实际差别只有一个：**A 的根出口会连带加载 `pages/*`**（`FormListPage` 等 import `react-router-dom`）。因此「只渲染设计器、宿主没有路由依赖」时用 B/C；用 A 则宿主需要已装 `react-router-dom`。

### 1.2 三种真实会报错的导入写法

根出口与子出口都能拿到 `FcDesigner`，报错只发生在这三类：

```tsx
// ✗ 1) 相对层级错（文件在 web/src/pages/Foo.tsx 时）
import { FcDesigner } from '../form-create';
// Vite: Failed to resolve import "../form-create"；TS: Cannot find module

// ✗ 2) 导出名拼错
import { Fcdesigner } from '../modules/form-create';
// does not provide an export named 'Fcdesigner'

// ✗ 3) 用默认导入取组件（两个出口都没有 default）
import FcDesigner from '../modules/form-create';
// does not provide an export named 'default'
```

只有 `designer/FcDesigner.tsx` 单文件带 `export default`，`import FcDesigner from '../modules/form-create/designer/FcDesigner'` 才合法。

### 1.3 模块其他公开能力（按需）

```tsx
// 根出口一次拿全
import {
  encodeConf, encodeFields,      // option/rule → 存储用的 JSON 字符串
  decodeConf, decodeFields,      // 存储字符串 → option/rule
  formDesignerApi,               // listForms/getForm/createForm/updateForm/publishForm/deleteForm/saveFormData
  FormRuntime,                   // 只渲染不设计
  designerForm,                  // 命令式工厂：designerForm.create(rule, option, extraProps)
  FormDesignerPage, FormListPage, FormFillPage, FormFillListPage, FormDataDetailPage,
} from '../modules/form-create';

// 也可按真实文件路径精确引入（不拉入 pages/*）
import { designerForm } from '../modules/form-create/designer/utils/form';
import { FormRuntime } from '../modules/form-create/runtime/FormRuntime';
```

### 1.4 无路径别名

仓库**没有**配置 `@` 别名（`web/tsconfig.json` 无 `paths`，`web/vite.config.ts` 无 `resolve.alias`）。示例统一写相对路径，按你所在文件位置调整层级：

| 你的文件位置 | 根出口 | designer 子出口 |
| --- | --- | --- |
| `web/src/pages/Foo.tsx` | `../modules/form-create` | `../modules/form-create/designer` |
| `web/src/pages/sub/Foo.tsx` | `../../modules/form-create` | `../../modules/form-create/designer` |
| `web/src/modules/form-create/pages/Foo.tsx` | `..` | `../designer` |

---

## 二、antd 6 peer 依赖

### 2.1 宿主必须具备的依赖

设计器不是独立 npm 包，它直接 `import` 宿主的依赖。缺任何一个都会在打包/运行时炸：

| 依赖 | 版本（本仓库） | 用途 | 缺失症状 |
| --- | --- | --- | --- |
| `antd` | `^6.7.2` | 全部 UI（Layout/Button/Modal/Form/Switch/Table…） | 组件缺失、样式错乱、`destroyOnHidden` 等 6.x 属性告警 |
| `react` / `react-dom` | `^18.3.1` | 组件与 `createRoot` / `flushSync` | 直接编译失败 |
| `mobx` / `mobx-react-lite` | `^7.1.8` / `^5.1.4` | 设计器状态（observable + `observer`） | 画布不随状态刷新 |
| `@dnd-kit/core`、`@dnd-kit/sortable`、`@dnd-kit/utilities` | `^6.3.1` / `^10.0.0` / `^3.2.2` | 拖拽与排序 | 拖拽报错、物料面板不可用 |
| `@ant-design/icons` | `^6.3.4` | 上传/框架组件的图标 | 上传类物料渲染失败 |
| `dayjs` | `^1.11.13` | core `frame/util` 的日期处理 | 渲染即报错 |
| `react-router-dom` | `^6.28.0` | 模块自带 `pages/*` | 从**根出口**导入会被连带要求（见下） |

只渲染 `<FcDesigner>` 时：

- 从 **designer 子出口**（`../modules/form-create/designer`）或直连文件导入 → `react-router-dom` 不是必需的（`designer/` 目录内没有 router import）；
- 从**根出口**（`../modules/form-create`）导入 → 会连带加载 `pages/*`，而它们 import `react-router-dom`，所以宿主必须已装，否则 dev 报 `Failed to resolve import "react-router-dom"`。

### 2.2 安装命令（新宿主项目）

```bash
pnpm add antd@^6.7.2 react@^18.3.1 react-dom@^18.3.1 \
  mobx@^7 mobx-react-lite@^5 \
  @dnd-kit/core@^6 @dnd-kit/sortable@^10 @dnd-kit/utilities@^3 \
  @ant-design/icons@^6 dayjs@^1
```

本仓库 `web/package.json` 已全部就位，**不要再装** `@form-create/*`、`form-create`、`form-create-designer`——那些是上游包，本移植版不依赖它们。

### 2.3 入口必须引 antd 样式

设计器自带的是它自己的 CSS（见 §六），**不含** antd 的样式。宿主入口要像 `web/src/main.tsx` 一样：

```tsx
// web/src/main.tsx（现有写法，照抄即可）
import 'antd/dist/reset.css';
```

并且通常把应用包在 `ConfigProvider` + `App` 里（设计器内部组件用 `message`、`Modal`、`Form` 等上下文）：

```tsx
<ConfigProvider locale={zhCN}>
  <AntApp>
    <YourApp />
  </AntApp>
</ConfigProvider>
```

---

## 三、Vite 与 TS

### 3.1 Vite（`web/vite.config.ts`）

```ts
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8080' } },
  preview: { port: 4173, proxy: { '/api': 'http://localhost:8080' } },
});
```

- 设计器所需的 CSS / 图标字体（`designer/style/fonts/fc-icons.woff`）由 Vite 按相对 `url()` 自动处理，**不需要**额外配置 `assetsInclude` 或 `css.preprocessorOptions`。
- 只有走后端接口（保存/发布）时 `proxy` 才是必需的；纯前端试渲染不需要后端。

### 3.2 TypeScript（`web/tsconfig.json`）

```jsonc
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,          // strict 下 ref 必须显式给类型
    "noEmit": true
  },
  "include": ["src"]
}
```

- `strict: true`：`useRef<FcDesignerRef>(null)` 必须带类型参数，否则 `ref.current?.getRule()` 报 `never`/`null` 相关错误。
- 无 `paths`：不要写 `@/modules/...`。
- 导入不要带 `.tsx` 后缀（`allowImportingTsExtensions: false`）。

```tsx
const designerRef = useRef<FcDesignerRef>(null);
// designerRef.current 的类型是 FcDesignerRef | null → 一律用可选链或显式判空
```

---

## 四、代理与身份头（`X-Dev-User`）

保存/发布走模块自带的 HTTP 封装 `web/src/modules/form-create/api/http.ts`，与 `flow-designer` 同口径：

| 项 | 值 | 出处 |
| --- | --- | --- |
| 基址 | `VITE_API_BASE`（默认空 = 同源，走 Vite proxy） | `http.ts` `endpointAt()` |
| 模块路径前缀 | `/api/v1/form-designer` | `FORM_DESIGNER_API_PATH` |
| 身份头 | `X-Dev-User: <当前身份>` | `identityHeaders()` |
| 身份取值顺序 | `?user=` 查询参数 → `localStorage['zb.devUser']` → 默认 `zhangmin` | `currentIdentity()` |
| 可选令牌 | `VITE_API_TOKEN` → `Authorization: Bearer <token>` | `identityHeaders()` |
| 错误形态 | 非 2xx 抛 `FormDesignerApiError`（含 `status`/`code`/`message`/`requestId`） | `requestJsonAt()` |

排查要点：

- 接口 401/403：先看请求头里有没有 `X-Dev-User`，再看该身份有没有 `menu:form-designer` / `op:form-designer:*` 权限。
- 前端 5173 直连后端 8080 时，`/api` 默认走 proxy；若你把 `VITE_API_BASE` 指到别的地址，注意跨域需要后端放行 `X-Dev-User`。
- 身份切换不必重登：改 `?user=` 或 `localStorage['zb.devUser']` 后刷新即可（`web/src/App.tsx` 的身份下拉就是改这个 key）。

---

## 五、路由接入

### 5.1 真实路由（`web/src/App.tsx`）

```tsx
// 1) 导入（模块唯一出口）
import { FormDesignerPage } from './modules/form-create';

// 2) 路由（HashRouter 下，地址是 #/form-designer/12）
<Route path="/form-designer" element={<FormListPage />} />
<Route path="/form-designer/:id" element={<FormDesignerPage />} />
```

### 5.2 只接自己的页面（不用模块自带 pages）

```tsx
import { Route } from 'react-router-dom';
import { FormDesignerDemo } from './pages/FormDesignerDemo';

<Route path="/form-designer/demo" element={<FormDesignerDemo />} />
```

设计器本身不依赖路由；只要别在 `FcDesigner` 外层套 `Suspense` 的 loading 占位导致挂载推迟后仍用旧 ref 调方法即可（见 `AGENTS.md` §时序）。

### 5.3 菜单与前端权限

`web/src/App.tsx` 里三处要一起改（共享文件由主智能体单点改）：

1. `menuGroups` 增加菜单项（例：`{ path: '/form-designer', label: '表单设计器' }`）；
2. `ROUTE_PERMISSIONS` 增加路由 → 权限映射（`{ path: '/form-designer', permission: 'form-designer' }`）；
3. `permissionCatalog.ts` 的菜单/操作项与角色种子。

注意现有约定：`/form-designer` 与 `/form-designer/demo` 都**不挂** `menu:form-designer`，真正的写操作由后端 `op:form-designer:*` 鉴权（见 `App.tsx` 注释）。

---

## 六、样式

### 6.1 设计器样式是自动引入的

`designer/FcDesigner.tsx` 末尾有 `import './styles';`，而 `designer/styles.ts` 汇总了：

```ts
import './style/index.css';            // 上游 style/index.css 原样搬运（含 ._fc-designer 布局）
import './style/icon.css';             // @font-face + 图标码点（url(fonts/fc-icons.woff)）
import './components/panels.css';      // 面板与 D4 组件样式
import '../antd/styles/frame.css';     // antd 适配层：frame
import '../antd/styles/group.css';     // antd 适配层：group
```

结论：

- **不需要**在页面里再 `import '.../style/index.css'`；
- **不要去**找上游发行包里的 `dist/style.css` / `index.css`，本移植版没有那个文件；
- 只要是通过 `FcDesigner.tsx`（或其桶导出）引入组件，CSS 一定随模块加载。

### 6.2 宿主该引什么、不该引什么

| 要引 | 不要引 |
| --- | --- |
| `antd/dist/reset.css`（入口一次） | 上游设计器发行包的 CSS |
| 业务自己的全局样式 | 重复 import 设计器的 `style/index.css`（会重复注入，顺序也可能被打乱） |

### 6.3 高度与容器

`._fc-designer` 的 CSS 是 `height: 100%; min-height: 500px`。因此：

- 传了 `height`（数字 → `Npx`；字符串原样）→ 用这个高度；
- 没传 → 高度取父容器的 `100%`，父容器高度为 `auto` 时只剩 `min-height: 500px`。

```tsx
// 常见写法：占满视口
<div style={{ height: '90vh' }}>
  <FcDesigner height="100%" />
</div>
```

### 6.4 覆盖设计器样式

设计器类名沿用上游（`._fc-designer`、`._fc-l`、`._fc-m`、`._fc-r`），需要在宿主里覆盖时使用同名前缀提高优先级，不要改模块内的 CSS 文件：

```css
/* web/src/styles/overrides.css */
.app-content ._fc-designer ._fc-r { width: 340px; }
```

---

## 七、常见报错对照

| 报错 / 现象 | 原因 | 处理 |
| --- | --- | --- |
| `Failed to resolve import "../form-create"` / `Cannot find module` | 相对路径层级错 | 按 §1.4 对照所在文件的层级 |
| `does not provide an export named 'Fcdesigner'` | 导出名拼错（大小写） | 用 `FcDesigner` / `FcDesignerRef`（§1.1） |
| `does not provide an export named 'default'` | 用默认导入取组件 | 两个出口都只有具名导出；`import { FcDesigner } from '../modules/form-create'` |
| `Cannot find module '@ant-design/icons'`（或 mobx / dnd-kit） | 宿主缺 peer 依赖 | 按 §2.1 补齐 |
| `Cannot read properties of null (reading 'getRule')` | `ref.current` 还是 `null` | `ref.current?.getRule()`；时序见 `AGENTS.md` |
| `flushSync was called from inside a lifecycle method` | 在 effect/render 里同步调 `designerForm.create()` | 用 `setTimeout(0)`，卸载时 `api.__unmount()` |
| `Converting circular structure to JSON` | `setOption`/`setRule` 里带了 DOM 节点、React 元素或循环引用 | 只传可 JSON 化的数据；`el` 由 `create()` 的 option 承担，不要塞进 rule |
| 图表/物料里出现 `$FN:` 源码字符串 | 函数被 `toJson` 序列化成 `[[FORM-CREATE-PREFIX-…]]` / `$FN:` | 正常行为；反序列化由 `parseJson` 还原，闭包变量不会保留 |
| `Warning: [antd: Modal] 'destroyOnClose' is deprecated` | 宿主 antd 版本与 6.x 不一致 | 统一到 `antd@^6.7.2`；本模块统一用 `destroyOnHidden` |
| 设计器区域高度只有 500px | 没传 `height` 且父容器无高度 | 见 §6.3 |
| 图标全是方块 | `fc-icons.woff` 未被打包（例如把 CSS 拷到别处、用静态 HTML 直开） | 走 Vite 从模块路径引组件；不要手工搬 CSS |
| 保存后接口 401/403 | 缺 `X-Dev-User` 或身份无 `op:form-designer:*` | 见 §4 |

---

## 八、最小可验证流程

```bash
# 1) 只验证渲染
cd web && pnpm dev            # 打开 #/form-designer/demo

# 2) 类型检查（改完 TSX 必跑）
cd web && pnpm typecheck

# 3) 需要后端时（保存/发布）
pwsh ./scripts/check-db.ps1   # 先过环境自检，再启动后端
```

前端单元测试命令见 `web/AGENTS.md`（`node node_modules/vitest/vitest.mjs run --project=dom` 覆盖组件/DOM 类用例）。
