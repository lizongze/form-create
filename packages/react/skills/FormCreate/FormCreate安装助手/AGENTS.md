# FormCreate安装助手

**版本** 2.0.0

form-create / FormCreate 技能维护（React + antd 6 移植版）

> **说明：**
> 本文档供 Agent 在回答「怎么把 FormCreate 接进本仓 React 页面」时一次性加载；人可读，结构优先服务于回答一致性。事实来源只有三处：`web/src/modules/form-create`（代码）、`web/package.json` / `web/vite.config.ts` / `web/tsconfig.json`（工程配置）、`doc/technical/表单设计器移植计划.md` 与 `doc/technical/动态表单填报与流程触发.md`（契约与页面链路）。代码与文档冲突时以代码为准，并回写本技能。

---

## 目录

- [1. 目标与范围](#1-目标与范围)
- [2. 先决检查](#2-先决检查)
- [3. 选一条路径（禁止混写）](#3-选一条路径禁止混写)
  - [3.1 场景 A：只要运行态（FormRuntime）](#31-场景-a只要运行态formruntime)
  - [3.2 场景 B：要设计器（FcDesigner）](#32-场景-b要设计器fcdesigner)
- [4. 数据契约与 HTTP](#4-数据契约与-http)
- [5. 依赖、构建与样式](#5-依赖构建与样式)
- [6. 验证清单](#6-验证清单)
- [7. 排错](#7-排错)
- [8. 跨技能索引](#8-跨技能索引)

---

## 1. 目标与范围

**覆盖**

- 把模块 `web/src/modules/form-create` 接进页面的全部接入口径：import 路径、公开出口、依赖、Vite/TS 配置、样式归属、代理与身份头。
- 两条落地路径：`<FormRuntime>`（运行态渲染）、`<FcDesigner>`（拖拽设计器），以及运行态的命令式写法 `designerForm.create`。
- 接入期故障：模块找不到、白屏、ref 时序、antd 版本不匹配、`Converting circular structure`。

**不覆盖**

- 规则与配置的写法（`rule`/`option`/`control`/`computed`/校验）：**FormCreate使用助手**。
- 设计器 `config` 全量键、`ref` 方法细节、菜单与物料扩展：**FcDesigner使用助手**。
- 改模块源码（新增物料、改面板、改默认规则、加 parser）：**FcDesigner二开助手**。
- 路由、菜单、权限种子这些共享文件的改动：按仓库约定由主智能体单点改（`web/src/App.tsx:228-232` 是现有 5 条表单路由）。

**一句话结论**：本仓不存在「安装 form-create / 选 UI 栈 / 引 CDN / 改 `main` 注册」这类动作；只有「在页面里 import 已有模块，并给出 `conf/fields`」。

---

## 2. 先决检查

写任何代码之前逐条确认，答不上来就先问、别猜：

1. **目标文件在哪** — 必须在 `web/src/**` 内，才能用相对路径进入模块：
   - `web/src/pages/X.tsx` → `../modules/form-create`
   - `web/src/App.tsx` → `./modules/form-create`
   - 模块内部文件 → `../` 相对模块根
2. **要运行态还是设计器**（决定 §3 走 A 还是 B），以及是否需要**命令式**挂载（弹窗/详情/挂载时序敏感）。
3. **数据从哪来** — 已发布的表单版本（`getForm` / `getVersion`）、还是页面里现写的 rule 数组。
4. **工程基线是否匹配**：`web/package.json` 里 `react ^18.3`、`antd ^6.7`、`mobx ^7`、`mobx-react-lite ^5`、`@dnd-kit/*`、`dayjs`、`react-router-dom ^6`；`web/tsconfig.json` 里 `jsx: react-jsx`、`moduleResolution: bundler`、**没有 `paths`**；`web/vite.config.ts` 只有 `react()` 插件 + `/api` 代理。
5. **根节点有 antd `ConfigProvider` + `App`**（`web/src/main.tsx` 两者都有）——页面里的 `message` 从 antd 的 `App` 上下文取（`const { message } = App.useApp()`），缺 `<App>` 会退化为静态调用并告警。
6. **不需要**引任何设计器样式表或 antd 样式表：antd reset 由 `web/src/main.tsx` 统一引入，设计器 CSS 由 `FcDesigner` 自己 `import './styles'`。

---

## 3. 选一条路径（禁止混写）

| 需求 | 路径 | 入口 | 拿 `api` 的方式 |
|---|---|---|---|
| 页面首屏渲染已保存的表单 | **A1 声明式** | `<FormRuntime conf fields />` | `onReady={(api) => …}` |
| 弹窗/抽屉/详情页、需要挂载后同步拿 `api`、需要只读回填 | **A2 命令式** | `designerForm.create(rule, option, extraProps)` | 返回值即 `api`（`flushSync` 同步返回） |
| 拖拽设计、编辑规则、导入导出 | **B 设计器** | `<FcDesigner ref height config />` | `useRef<FcDesignerRef>` |

规则：**一次只给一条路径的完整片段**，不要把 A1/A2/B 混在同一段代码里。

### 3.1 场景 A：只要运行态（FormRuntime）

**步骤**

1. 取数据：`formDesignerApi.getForm(formId)` → `{ conf, fields, currentVersion, name, … }`。
2. 渲染：`<FormRuntime conf={row.conf} fields={row.fields} onReady={…} />`（`conf` 是字符串、`fields` 是字符串数组，直接用，不要自己 `JSON.parse`）。
3. 取/校验：`api.validate()` → `api.formData()`。
4. 落库：`formDesignerApi.saveFormData(formId, { schemaVersion: row.currentVersion, data })`；绑定流程的表单再 `startFlowInstance({ bizCode, title, businessKey: 'form_data:<dataId>', formData: data, assignToMe: true })`。
5. 按 §6 验证。

**最小片段**

```tsx
import { App, Button, Space } from 'antd';
import { useEffect, useRef, useState } from 'react';

import { FormRuntime, formDesignerApi } from '../modules/form-create';

export function FormRuntimeDemo() {
  const { message } = App.useApp();
  const [detail, setDetail] = useState<{
    currentVersion?: string;
    conf: string;
    fields: string[];
  } | null>(null);
  const apiRef = useRef<any>(null);

  useEffect(() => {
    let alive = true;
    formDesignerApi
      .getForm(4)
      .then((row) => alive && setDetail(row))
      .catch((e: any) => alive && message.error(e?.message || '加载失败'));
    return () => {
      alive = false;
    };
  }, []);

  const submit = async () => {
    const api = apiRef.current;
    if (!api || !detail?.currentVersion) return;
    await api.validate();
    const data = (api.formData ? api.formData() : {}) as Record<string, unknown>;
    const saved = await formDesignerApi.saveFormData(4, {
      schemaVersion: detail.currentVersion,
      data,
    });
    message.success(`已保存 #${saved.id}`);
  };

  return (
    <>
      {detail ? (
        <FormRuntime
          conf={detail.conf}
          fields={detail.fields}
          onReady={(api) => {
            apiRef.current = api;
          }}
        />
      ) : null}
      <Space style={{ marginTop: 16 }}>
        <Button type="primary" onClick={submit}>
          提交
        </Button>
        <Button onClick={() => apiRef.current?.resetFields?.()}>重置</Button>
      </Space>
    </>
  );
}
```

**命令式补充（A2）**：`option.el` 指向宿主 div，`create()` 会先把 `el` 从 option 里删掉再渲染；**没给 `el` 时表单挂到 `document.body`**（表现：页面底部冒出一张表单、你的容器空白）。返回的 `api` 上带 `__unmount()`，务必在 effect cleanup 里调用。可参考现成实现：`web/src/modules/form-create/pages/FormFillPage.tsx:51-77`（填报页）、`FormDataDetailPage.tsx:40-75`（只读回填：`formData` + `{ modelValue: data, disabled: true }`）。

### 3.2 场景 B：要设计器（FcDesigner）

**步骤**

1. import 组件与 ref 类型：根出口 `from '../modules/form-create'`（`FcDesigner`、`FcDesignerRef` 已顶格导出），或设计器子出口 `from '../modules/form-create/designer'`；两处同名、同一个组件，`designer` 命名空间（`designer.FcDesigner`）也仍然可用。
2. 渲染：`<FcDesigner ref={designerRef} height="90vh" config={…} footerHandle={…} />`，**常驻渲染**（不要 `loading ? null : <FcDesigner/>`）。
3. 回显：`designer.setOption(decodeConf(row.conf))` + `designer.setRule(decodeFields(row.fields))`。
4. 出数据：`encodeConf(designer.getOption())` + `encodeFields(designer.getRule())`，再 `createForm` / `updateForm`（需要版本快照再 `publishForm`）。
5. 按 §6 验证。

**最小片段**

```tsx
import { App, Button } from 'antd';
import { useEffect, useRef } from 'react';

import { decodeConf, decodeFields, encodeConf, encodeFields, formDesignerApi, FcDesigner } from '../modules/form-create';
import type { FcDesignerRef } from '../modules/form-create';

export function FormDesignerDemo({ formId }: { formId?: number }) {
  const { message } = App.useApp();
  const designerRef = useRef<FcDesignerRef>(null);

  useEffect(() => {
    if (!formId) return undefined;
    let alive = true;
    formDesignerApi.getForm(formId).then((row) => {
      if (!alive) return;
      const designer = designerRef.current;
      if (!designer) return;
      designer.setOption(decodeConf(row.conf));
      designer.setRule(decodeFields(row.fields));
    });
    return () => {
      alive = false;
    };
  }, [formId]);

  const save = async () => {
    const designer = designerRef.current;
    if (!designer) {
      message.warning('设计器还没挂载完成');
      return;
    }
    try {
      const payload = {
        name: '演示表单',
        conf: encodeConf(designer.getOption()),
        fields: encodeFields(designer.getRule()),
      };
      const created = await formDesignerApi.createForm(payload);
      message.success(`已创建 #${created.id}`);
    } catch (e: any) {
      message.error(e?.message || '保存失败');
    }
  };

  return (
    <div style={{ padding: 12, background: '#fff' }}>
      <Button type="primary" size="small" onClick={save}>
        保存
      </Button>
      <FcDesigner
        ref={designerRef}
        height="90vh"
        config={{ showSaveBtn: false, autoActive: true }}
        footerHandle={
          <Button size="small" onClick={save}>
            保存
          </Button>
        }
      />
    </div>
  );
}
```

**要点**

- `FcDesigner` 的高度来自 `height` prop 或它自己的 CSS（`._fc-designer { height:100%; min-height:500px }`）；父容器没高度、或首次渲染时被隐藏（未打开的 Modal/Tabs），画布就看不到。
- `getJson()` 是**整个 rule 数组**的 JSON 字符串，**不是**落库的 `fields`；落库用 `encodeFields`。
- `setRule` 传入的规则对象若被 MobX 观察过、改完不刷新，可用 `setRule(JSON.parse(getJson()))` 重建对象（细节见 `FcDesigner使用助手`）。
- 设计器 `config` 类型 `DesignerConfig` 全字段可选（`designer/state.ts:41-75`），可以只传要改的项。

---

## 4. 数据契约与 HTTP

### 4.1 `conf` / `fields`

| 名称 | 类型 | 含义 |
|---|---|---|
| `conf` | `string` | form-create **option** 的 JSON 字符串 |
| `fields` | `string[]` | **每个顶层 rule 一个 JSON 字符串**（顺序即界面顺序） |

- 编码：`encodeConf(option)` / `encodeFields(rules)`；解码：`decodeConf(conf)` / `decodeFields(fields)`；成对封装：`parseFormData({conf, fields})` → `{ rule, option }`、`buildFormData(rule, option)` → `{ conf, fields }`（`antd/conf.ts`，内部走 `toJson/parseJson`，能保留函数等特殊值）。
- 两个层次要分清：
  - `decodeConf` / `decodeFields` 本身**不做 try/catch**（内部是 `parseJson` → `JSON.parse`）：只对「空值 / 已解析对象」做归一，遇到非法 JSON 会**直接抛错**；自己调它们回显时要包 `try/catch`（`FormDesignerPage` 是放在 `.then` 里靠 Promise 捕获）。
  - 运行态 `buildRuntimeProps`（`runtime/props.ts`）才**逐项容错**：`conf` 解码失败退化成 `{}`，`fields` 里非法项跳过并计入 `invalidCount`。所以经 `<FormRuntime>` 接入时，「形状不对」往往表现为**空表单而不抛错**——排错要先看形状。
- 常见错：把后端返回的 `fieldsJson`（整数组一个字符串）或设计器 `getJson()`（也是整数组一个字符串）当 `fields` 传 → 空表单 / 白屏。

### 4.2 HTTP 与身份

- `formDesignerApi`（`api/formDesigner.ts`）基址 `/api/v1/form-designer`；流程相关 `listFlowDefs` / `startFlowInstance` 走 `/api/v1/flow`。
- 基址前缀来自 `VITE_API_BASE`（默认空 = 同源，走 Vite 代理）；可选 `VITE_API_TOKEN` → `Authorization: Bearer <token>`。
- 身份头 `X-Dev-User`：取值顺序 `?user=` 查询参数 → `localStorage['zb.devUser']` → 默认 `zhangmin`（`api/http.ts:52-71`）。
- 非 2xx 统一抛 `FormDesignerApiError`（带 `status`/`code`/`requestId`）；页面用 `errorMessageOf(e)` 取可展示文案。
- dev 代理：`web/vite.config.ts` → `server.proxy['/api'] = 'http://localhost:8080'`（preview 同样）。后端不在 8080 时改代理目标，或设 `VITE_API_BASE`（跨源需后端允许 CORS 与该身份头）。

---

## 5. 依赖、构建与样式

### 5.1 依赖（`web/package.json` 现状，新工程照抄）

| 包 | 版本 | 为什么需要 |
|---|---|---|
| `react` / `react-dom` | `^18.3.1` | 组件与被 `create()` 用 `createRoot` 挂载的运行时 |
| `antd` | `^6.7.2` | 全部控件、`Layout`、`Modal`、`App` |
| `@ant-design/icons` | `^6.3.4` | 图标 |
| `mobx` / `mobx-react-lite` | `^7.1.8` / `^5.1.4` | 模块内部响应式（替代上游的响应式系统） |
| `@dnd-kit/core` `sortable` `utilities` | `^6.3.1` / `^10` / `^3.2.2` | 设计器拖拽 |
| `dayjs` | `^1.11.13` | 日期类字段与格式化 |
| `react-router-dom` | `^6.28.0` | **根出口会连带引入 5 个页面**，页面用 `useParams`/`useNavigate`；只深引 `runtime/FormRuntime` 时可不装 |

### 5.2 Vite / TS

- `web/vite.config.ts`：只需 `@vitejs/plugin-react`；CSS/字体（设计器 `style/fonts/fc-icons.woff`）由 Vite 默认处理，**没有**额外 loader、`optimizeDeps.exclude` 或 `resolve.alias`。
- `web/tsconfig.json`：`jsx: react-jsx`、`moduleResolution: bundler`、`strict: true`、`include: ["src"]`、**无 `paths`**。
- 因此**不要写 `@/modules/form-create`**。设计器「生成代码」面板输出的 demo 里带这个别名（`designer/utils/template.ts:12-17`），粘回仓库必须改成相对路径。

### 5.3 样式归属

| 样式 | 谁负责 |
|---|---|
| antd reset（`antd/dist/reset.css`）与主题 | 宿主应用，`web/src/main.tsx` 统一引入 + `ConfigProvider` |
| 设计器样式（`designer/style/index.css`、`icon.css`、面板样式、`antd/styles/{frame,group}.css`） | `FcDesigner` 自己 `import './styles'`；`frame`/`group` 组件也各自 import 自己的 css |
| 运行态表单 | **不需要额外 CSS**；`FormRuntime` 依赖设计器样式时不需手动引 |

---

## 6. 验证清单

- [ ] `cd web && pnpm typecheck` 通过（重点看 TS2307 找不到模块、TS2724/TS2305 没有该导出、TS2322 props 不匹配）。
- [ ] `cd web && node node_modules/vitest/vitest.mjs run --project=logic src/modules/form-create` 绿；改到组件再加 `--project=dom`。
- [ ] `cd web && pnpm dev`：运行态页面渲染出表单名 + 各字段；设计器出现左物料 / 中画布 / 右配置三栏。
- [ ] Network：`/api/v1/form-designer/...` 200，请求头里有 `X-Dev-User`。
- [ ] 控制台：无 `does not provide an export named`、`Invalid hook call`、`useApp` 告警。
- [ ] 数据闭环：运行态 `validate() → formData()` 有值；设计器保存后 `conf` 是字符串、`fields` 是字符串数组且长度等于顶层规则数。
- [ ] 卸载：关闭弹窗/切路由无 unmount 报错（命令式接入调用了 `__unmount()`）。

---

## 7. 排错

| 现象 | 根因 | 处理 |
|---|---|---|
| `Failed to resolve import` / TS2307 `Cannot find module` | 相对层级算错；或用了本仓不存在的 `@/` 别名 | 按文件位置重算相对路径（`pages/x.tsx` → `../modules/form-create`） |
| 整页空白 + `does not provide an export named 'Xxx'` | 导出名拼错/大小写不符（`FcDesigner` 不是 `Fcdesigner`、`FormRuntime` 不是 `FormRunTime`），或对根出口/子出口用了默认导入 | 按根出口清单核对拼写；`../modules/form-create` 与 `.../designer` 都只有具名导出（仅 `designer/FcDesigner.tsx` 单文件有 default） |
| 表单区空白、无报错 | `fields` 不是「每 rule 一个 JSON 字符串」的数组 | 用 `encodeFields(getRule())` 的产物，或后端 `fields` 原样传 |
| 设计器画布看不到 / 高度塌陷 | 父容器无高度，或首渲染时被隐藏 | 传 `height`，父容器给高度，不要在未打开的弹窗里预渲染 |
| `designerRef.current === null`，回显丢失 | 设计器被条件渲染 / 未挂载就调用 | 常驻渲染；异步数据回来后再 `setOption`/`setRule` |
| 表单出现在 `document.body` 底部 | 命令式 `create()` 的 `el` 为 `null` | `el` 指向已挂载的宿主 div；effect + `setTimeout(0)` + cleanup `__unmount()` |
| `Converting circular structure to JSON` | `conf` 混进了 DOM 节点 / `api` / MobX 节点 | 只传 JSON 字符串或纯对象；不要把带 `el` 的 option 继续传下去 |
| `Invalid hook call` / `Cannot read properties of null (reading 'useContext')` | 双份 React，或 antd 5/6 混存 | `pnpm ls antd react` 各只剩一份 6.x / 18.x |
| 403 / `FormDesignerApiError` | `X-Dev-User` 身份或后端权限 | `?user=` 切身份，或改 `localStorage['zb.devUser']` |

---

## 8. 跨技能索引

| 需求 | 技能 |
|---|---|
| `rule` / `option` / `api` / 联动 / 校验 / 序列化 | **FormCreate使用助手** |
| 设计器 `config`、`ref` 方法、菜单与物料扩展 | **FcDesigner使用助手** |
| 改 `web/src/modules/form-create` 源码 | **FcDesigner二开助手** |
| 五个技能的定位与维护约定 | `skills/FormCreate/README.md` |

维护约定：本文件只写「怎么接进来」。模块新增导出、依赖升版、代理或身份头变化时，同步改本文件与 `references/react-module-integration.md`；`rule`/`option` 语义变化归 `FormCreate使用助手`。
