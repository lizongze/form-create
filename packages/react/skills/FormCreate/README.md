# FormCreate Skills（React + antd 移植版）

本目录是 **FormCreate / FcDesigner 的 Agent Skills**，已从官方 Vue 版适配到本仓库的 **React + antd 6 移植版**。

> 外层入口：`skills/FormCreate/SKILL.md`（技能名 **FormCreate参考助手**）。它把四类问题路由到下面 5 个子技能，并附带 `references/skill-map.md`、`references/quick-facts.md`。

目标：让 AI 在这个仓库里直接把「表单需求」落成 **可运行的 React/TSX 代码、可维护的 rule/option、可复用的设计器扩展点**，而不是产出 Vue SFC 或 npm 安装步骤。

---

## 先看事实：我们的移植版在哪、怎么用

| 项 | 值 |
|---|---|
| 源码模块 | `web/src/modules/form-create` |
| 技术栈 | React 18.3 + antd 6.x + TypeScript 5.6 + Vite 5 |
| 上游版本 | form-create `v3.3.6`、form-create-designer `v3.6.0`（只转译，不新增能力） |
| 数据契约 | `conf`（option JSON 字符串）+ `fields`（每个顶层 rule 一个 JSON 字符串），与上游一致 |
| 后端存储 | `form_designer_form / _version / _field / _data`（见 `doc/technical/动态表单填报与流程触发.md`） |

### 公开入口（都从模块 index 出）

```ts
import {
  FcDesigner,            // 设计器组件（designer 命名空间里也有）
  type FcDesignerRef,    // ref 类型：setRule/getRule/getOption/setOption/getJson…
  FormRuntime,           // 运行时渲染组件：conf + fields → 表单
  designerForm,          // 已装 antd 适配层的 form-create 工厂（designerForm.create(...)）
  decodeConf, decodeFields, encodeConf, encodeFields,
  formDesignerApi,       // 表单/数据/流程 HTTP 封装
  FormDesignerPage, FormListPage, FormFillPage, FormFillListPage, FormDataDetailPage,
} from '../modules/form-create';
```

> 本仓库没有配置 `@` 路径别名，示例统一用相对路径；按你所在文件位置调整层级。

### 设计器（React 组件 + ref）

```tsx
import { useRef } from 'react';
import { FcDesigner, type FcDesignerRef } from '../modules/form-create';

export function Demo() {
  const ref = useRef<FcDesignerRef>(null);
  return (
    <>
      <FcDesigner ref={ref} height="90vh" config={{ showSaveBtn: false }} />
      <button onClick={() => console.log(ref.current?.getJson())}>导出</button>
    </>
  );
}
```

- 没有 `app.use` / `Vue.use` / 插件安装步骤；组件即插即用（antd 适配层在模块内装配）。
- 设计器内部状态是 **MobX observable**；`setRule` 后如遇画布不刷新，用 `setRule(JSON.parse(getJson()))` 重建规则对象（详见 `FcDesigner使用助手`）。

### 运行时（两选一）

```tsx
// A. 组件方式
import { FormRuntime } from '../modules/form-create';
<FormRuntime conf={detail.conf} fields={detail.fields} onReady={(api) => (apiRef.current = api)} />

// B. 命令式挂载（Modal/预览/详情页等容易受挂载时序影响的场景）
import { designerForm } from '../modules/form-create';
const api = designerForm.create(rule, { ...option, el: host, submitBtn: false }, { modelValue: values, disabled: true });
```

`api` 常用：`formData()`、`validate()`、`setValue()`、`resetFields()`、`__unmount()`；提交见 `FormFillPage`。

---

## 我该用哪个 skill

| 你的问题 | 用哪个 skill |
|---|---|
| 在 React 页面里接入设计器/渲染器、白屏、样式、依赖 | **FormCreate安装助手** |
| 写 `rule`/`option`、联动、校验、`parseJson`/`toJson`、保存回显 | **FormCreate使用助手** |
| 设计器组件属性、ref 方法、菜单/拖拽/预览、配置项 | **FcDesigner使用助手** |
| 改 `web/src/modules/form-create` 源码、加物料/加面板/改默认规则 | **FcDesigner二开助手** |
| 设计器资源/产物/CDN 一类问题 | **FcDesigner安装助手**（已改成 React 模块接入口径） |

> 官方 Vue 文档里的 `rule` / `option` / `api` 语义仍适用；**所有 Vue 语法、Vue 侧 UI 库分支、npm/CDN 安装步骤一律不再适用**。UI 只有一种：**antd 6（React）**。

---

## 五个 skill 的定位（适配后）

| 目录 | 一句话 |
|---|---|
| `FormCreate安装助手` | React 项目里接入本模块：import 路径、antd 6 依赖、样式、Vite/TS 配置、白屏排错。 |
| `FormCreate使用助手` | 运行态：`rule`/`option`/`api`、联动校验、序列化、antd 6 差异（`suffix`/`destroyOnHidden` 等）。 |
| `FcDesigner安装助手` | 设计器组件接入：props、config、样式、首屏与 ref 时序问题。 |
| `FcDesigner使用助手` | `useRef<FcDesignerRef>`、方法、config、菜单/物料扩展、预览与导入导出。 |
| `FcDesigner二开助手` | 改移植源码：目录结构、物料注册、面板、默认规则、MobX/响应式与测试约定。 |

每个目录内通常包含：

- `SKILL.md`：简介、何时用、快速索引（优先读）
- `AGENTS.md`：完整说明（细查时看）
- `references/`、`rules/`：专题与代码片段

---

## 在本仓库里用这些 skill

- Agent 侧：技能目录就是 `skills/FormCreate/<skill>/SKILL.md`；直接调用 `/技能名` 或让 AI 按场景匹配。
- 描述需求时给出：**目标页面/入口文件、表单字段与校验、数据来源接口、是否需要设计态/运行态、是否走动态表单存储**。
- 涉及后端时，默认按现有 `formDesignerApi` 的契约（`conf/fields/schemaVersion`）描述，不要重新发明协议。

### 示例（React 版）

```text
/FcDesigner使用助手
在 web/src/pages/form/TemplateCenter.tsx 里做一个模板中心：<FcDesigner> + useRef<FcDesignerRef>，
导出模板时调用 getJson() 保存到后端（带名称/版本），导入时 setRule() 回显，并加「预览」按钮。
要求 TSX、antd 6，不要 Vue 代码。
```

```text
/FormCreate使用助手
用 FormRuntime 渲染一个「省/市/区」三级联动表单：conf/fields 从后端取，
control/computed 实现远程 options、联动清空下级、loading 禁用，提交时调 formDesignerApi。
```

```text
/FcDesigner二开助手
在 web/src/modules/form-create/designer/config/rule/input.ts 里给所有 input 默认加 maxlength=50，
并补一条 logic 测试；不要改上游源码目录。
```

---

## 维护约定

- 这些 skill 的事实来源是本仓库 `web/src/modules/form-create` 与 `doc/technical/表单设计器*.md`；两者冲突时以代码与测试为准，并回写 skill。
- 升级上游（form-create / form-create-designer）时，先更新模块，再同步 skill 中受影响的 API/差异说明。
- 禁止把 Vue 生态内容重新写回这些 skill（Vue 语法、UI 库分支、npm 安装、CDN、`app.use`）。
