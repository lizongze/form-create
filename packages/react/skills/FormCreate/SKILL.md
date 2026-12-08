---
name: FormCreate参考助手
description: 本仓库 FormCreate / FcDesigner（React 18 + antd 6 移植版）的**技能索引与事实底表**。当你不确定该用哪个子技能、或需要先确认模块位置/公开出口/数据契约/技术栈时，先用本技能：它把「装、用、设计器、二开」四类问题路由到 `skills/FormCreate/` 下的 5 个子技能，并给出 `web/src/modules/form-create` 的入口与硬约束。触发词：form-create、FcDesigner、表单设计器、动态表单、React、antd 6、TSX、web/src/modules/form-create、该用哪个 skill。本技能不直接给业务实现，实现交给被路由的子技能。
metadata:
  version: "1.0.0"
  domain: form-create-reference
---

# FormCreate 参考助手（技能索引）

本仓库里的 FormCreate 不是 npm 依赖，而是**已经移植进仓库的 React 模块**：`web/src/modules/form-create`。
官方 5 个 skill 已按该模块适配，放在 `skills/FormCreate/` 下。**本技能只做两件事：路由 + 事实校准。**

## 1. 铁律（先确认，避免答错方向）

1. 技术栈是 **React 18.3 + antd 6.x + TypeScript 5.6 + Vite 5**；没有 Vue、没有 `app.use`、没有 npm 安装 `form-create`/`@form-create/*`。
2. 设计器是 React 组件 `<FcDesigner>`；运行态是 `<FormRuntime>` 或 `designerForm.create()`。
3. 数据契约与上游一致：`conf`（option 的 JSON 字符串）+ `fields`（每个顶层 rule 一个 JSON 字符串）。
4. 仓库**没有 `@` 路径别名**（`tsconfig` 无 `paths`、Vite 无 `resolve.alias`），示例用相对路径。
5. 本仓库没有 dist/CDN/Pro 包、没有移动端设计器、没有多 UI 栈分支；UI 只有 antd 6。

## 2. 路由表（按问题选子技能）

| 你的问题 | 子技能 | 入口 |
| --- | --- | --- |
| 第一次接入、import 路径、白屏、样式、Vite/TS、代理/身份头 | **FormCreate安装助手** | [`FormCreate安装助手/SKILL.md`](./FormCreate安装助手/SKILL.md) |
| 写 `rule`/`option`、联动 `control/computed`、校验、`effect.fetch`、保存回显、`FormRuntime`/`designerForm.create` | **FormCreate使用助手** | [`FormCreate使用助手/SKILL.md`](./FormCreate使用助手/SKILL.md) |
| 接入 `<FcDesigner>`、props/config、ref 时序、白屏排错 | **FcDesigner安装助手** | [`FcDesigner安装助手/SKILL.md`](./FcDesigner安装助手/SKILL.md) |
| `useRef<FcDesignerRef>`、`setRule/getJson`、config 显隐权限、菜单/物料扩展、预览、撤销重做 | **FcDesigner使用助手** | [`FcDesigner使用助手/SKILL.md`](./FcDesigner使用助手/SKILL.md) |
| 改 `web/src/modules/form-create` 源码：新增物料、改面板、改默认规则、MobX 不刷新、补测试 | **FcDesigner二开助手** | [`FcDesigner二开助手/SKILL.md`](./FcDesigner二开助手/SKILL.md) |

判断顺序建议：**先分清「页面接入 / 运行态写规则 / 设计态用组件 / 改源码」**，再进对应子技能；一个需求跨两类时，按主问题选一个子技能，另一个作为交叉引用。

## 3. 模块速查（回答前先对齐）

```ts
// 根出口（推荐）
import {
  FcDesigner, type FcDesignerProps, type FcDesignerRef,
  FormRuntime, type FormRuntimeProps,
  designerForm,
  decodeConf, decodeFields, encodeConf, encodeFields,
  formDesignerApi,
} from '<相对路径>/modules/form-create';

// 设计器子出口（等价；且不连带加载 pages/*）
import { FcDesigner, type FcDesignerRef } from '<相对路径>/modules/form-create/designer';
```

- 根出口会连带引入 5 个页面（依赖 `react-router-dom`）；只做纯表单渲染时用子出口/直连文件更轻。
- 从 `web/src/pages/Foo.tsx` 到模块是 `../modules/form-create`；从 `web/src/pages/a/Foo.tsx` 是 `../../modules/form-create`。
- 后端接口基址 `/api/v1/form-designer`，身份头 `X-Dev-User`（取值：`?user=` → `localStorage['zb.devUser']` → `zhangmin`）。

## 4. 本目录结构

```
skills/FormCreate/
├── SKILL.md                     ← 本索引（外层唯一入口）
├── README.md                    ← 人读总览（事实表、示例、维护约定）
├── references/
│   ├── skill-map.md             ← 子技能内容地图（SKILL/AGENTS/rules/references 各自有什么）
│   └── quick-facts.md           ← 模块与 antd 6 的硬事实、验证命令
├── FormCreate安装助手/
├── FormCreate使用助手/
├── FcDesigner安装助手/
├── FcDesigner使用助手/
└── FcDesigner二开助手/
```

每个子技能目录内通常有：`SKILL.md`（先读）、`AGENTS.md`（全文）、`rules/`（单主题）、`references/`（类型/FAQ/集成）、`evals/`（验收样例）。

## 5. 输出规范（给调用方）

- 只输出 **React/TSX**，不输出 SFC/模板语法、Vue 双向绑定写法、`app.use`、Vue UI 库代码；
- 涉及设计器状态时，提醒 MobX 刷新约束（`setRule(JSON.parse(getJson()))` / `refreshCanvasTree()`）；
- 涉及接口/存储时，用现有契约（`conf`/`fields`/`schemaVersion`）与 `formDesignerApi`，不要另造协议；
- 拿不准实现细节时，先读子技能的 `AGENTS.md` 或 `web/src/modules/form-create` 源码，不要凭上游 Vue 记忆作答。

## 6. 维护

- 事实来源：`web/src/modules/form-create` + `doc/technical/表单设计器*.md`；冲突时以代码/测试为准，并回写本目录。
- 升级上游或改模块导出时，同步更新本文件、`references/quick-facts.md` 与相关子技能。
- 禁止把 Vue 生态内容写回本目录（Vue 语法、UI 库分支、npm/CDN、`app.use`）；「与上游 Vue 版的差异」只允许出现在对比说明里。
