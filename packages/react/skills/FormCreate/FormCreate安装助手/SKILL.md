---
name: FormCreate安装助手
description: 把本仓库的 FormCreate 移植版（React 18 + antd 6 + TypeScript 5.6 + Vite 5，源码在 `web/src/modules/form-create`）接进 React/TSX 页面：import 路径与公开出口、antd 6 与同仓依赖、Vite/TS 配置、样式归属、身份头与代理，以及 `Cannot find module`、白屏、ref 时序、antd 版本不匹配、`Converting circular structure` 的处置。应在用户要在 React 页面接入 `<FormRuntime>` 运行态渲染、接入 `FcDesigner` 设计器、确认接入口径，或遇到页面白屏/模块找不到/表单渲染不出来时启用。触发词：React、antd 6、TSX、web/src/modules/form-create、白屏、Vite、FormRuntime、designerForm。
metadata:
  version: "2.0.0"
  domain: form-create
---

# FormCreate 安装助手（React + antd 6 移植版）

本仓**没有「装包」这一步**：form-create 与设计器已经被移植成模块 `web/src/modules/form-create`，本技能负责把**这个已存在的模块接进 React 页面**——选入口、写 import、拿 `conf/fields`、出数据、排白屏。`AGENTS.md` 是完整参考全文；细节与报错对照见 `references/react-module-integration.md`。

## 1. 何时用 / 不负责

**用**：

- 在 React/TSX 页面里第一次接 `<FormRuntime>`（运行态渲染已保存的表单）。
- 在页面/弹窗里接 `FcDesigner`（拖拽设计器），或把设计器产物落到 `conf/fields`。
- 排查「页面一片空白」「模块找不到」「表单渲染不出来」「设计器画布看不到」这类接入期问题。
- 新工程/新分支要复制这套接入口径（依赖、Vite/TS 配置、代理与身份头）。

**不负责**：

- `rule`/`option` 字段含义、联动 `control`、`computed`、校验、`parseJson`：**FormCreate使用助手**。
- 设计器 `config` 全量键、`ref` 方法细节、菜单/物料扩展：**FcDesigner使用助手**。
- 改 `web/src/modules/form-create` 源码（加物料、改面板、改默认规则）：**FcDesigner二开助手**。
- 路由/菜单/权限接线（`web/src/App.tsx` 属共享文件，按仓库约定由主智能体单点改）。

## 2. 事实底表（先认这些，不要凭记忆）

| 项 | 值 |
|---|---|
| 源码模块 | `web/src/modules/form-create` |
| 栈 | React 18.3、antd 6.7、TypeScript 5.6、Vite 5.4（`web/package.json`） |
| 根出口 | `web/src/modules/form-create/index.ts`：`FormRuntime`、`FormRuntimeProps`、`designerForm`、`FcDesigner`、`FcDesignerProps`、`FcDesignerRef`、`designer`（设计器命名空间）、`formDesignerApi` 命名空间、5 个页面、`decodeConf/decodeFields/encodeConf/encodeFields` |
| 设计器出口 | `web/src/modules/form-create/designer/index.ts`：`FcDesigner`、`FcDesignerRef` |
| 数据契约 | `conf` = option 的 **JSON 字符串**；`fields` = **每个顶层 rule 一个 JSON 字符串**（`string[]`） |
| HTTP | `formDesignerApi` → 基址 `/api/v1/form-designer`；流程 `/api/v1/flow`；身份头 `X-Dev-User` |
| 样式 | antd reset 由宿主 `web/src/main.tsx` 引入；设计器 CSS 由 `FcDesigner` 自己 import；运行态不需要额外 CSS |
| 路径别名 | **没有** `@` 别名（`web/tsconfig.json` 无 `paths`、`web/vite.config.ts` 无 `resolve.alias`），示例一律相对路径 |

> 与上游 Vue 版的差异：这里是模块内的 React 组件，没有插件安装、全局注册、CDN 产物与多 UI 栈分支——那些步骤在本仓库里不存在。

设计器有**两个等价入口**：根出口具名 `FcDesigner` / `FcDesignerProps` / `FcDesignerRef`，或 `designer` 命名空间（`designer.FcDesigner`）与 `../modules/form-create/designer` 子出口——同一个组件。示例统一用根出口；接入期白屏的真实成因通常是**相对路径层级算错**或**导出名拼错/大小写不符**（`FcDesigner` ≠ `Fcdesigner`），不是「根出口没有这个导出」。

## 3. 先决检查（写代码前逐条确认）

- [ ] 目标文件在 `web/src/**` 内，且能按层级拼出到模块的相对路径：`web/src/pages/x.tsx` → `../modules/form-create`；`web/src/App.tsx` → `./modules/form-create`。
- [ ] 要接的是**运行态**还是**设计器**（决定 import 与调用方式，见 §4）。
- [ ] 根节点已有 antd `ConfigProvider` + `App`（`web/src/main.tsx` 两者都有）；页面里的 `message` 从 antd 的 `App` 上下文取（`const { message } = App.useApp()`），缺 `<App>` 会退化成静态调用并告警。
- [ ] 依赖齐全（同仓已装齐）：`antd ^6.7`、`react ^18.3`、`react-dom`、`mobx ^7`、`mobx-react-lite ^5`、`@ant-design/icons ^6`、`@dnd-kit/{core,sortable,utilities}`、`dayjs`；从**根出口**引入时还会连带引入 5 个页面 → 需要 `react-router-dom ^6`。
- [ ] 后端可达：dev 下 Vite 把 `/api` 代理到 `http://localhost:8080`（`web/vite.config.ts`）。
- [ ] 数据形状对：`conf` 是字符串、`fields` 是字符串数组；不要拿 `fieldsJson`（整数组一个字符串）或 `getJson()`（rule 数组一个字符串）当 `fields`。

## 4. 标准接入步骤

1. **选入口**：
   - 普通页面首屏渲染 → `<FormRuntime conf fields … />`（声明式，跟着 React 卸载）。
   - 弹窗/抽屉/详情页等**挂载时序敏感**、或需要同步拿到 `api` 再做事的场景 → `designerForm.create(rule, option, extraProps)`（`option.el` 指向宿主 div）。
   - 需要拖拽设计 → `<FcDesigner ref height config />`。
2. **拿数据**：`formDesignerApi.getForm(id)` → `{ conf, fields, currentVersion, … }`；数据行详情用 `formDesignerApi.getFormData(dataId)` + `getVersion(formId, schemaVersion)`。
3. **渲染**：运行态把 `conf/fields` 直接给 `<FormRuntime>`；命令式先 `decodeConf/decodeFields` 再用 `create`；设计器回显用 `setOption(decodeConf(conf))` + `setRule(decodeFields(fields))`。
4. **出数据**：设计器 → `encodeConf(designer.getOption())` + `encodeFields(designer.getRule())`；运行态 → `api.validate()` 后 `api.formData()`。
5. **落库/发起流程**：`formDesignerApi.saveFormData(formId, { schemaVersion, data })`；绑定流程的表单再 `startFlowInstance({ bizCode, title, businessKey: 'form_data:<id>', formData: data, assignToMe: true })`（参考 `FormFillPage`）。
6. **跑验证清单**（§6），不过就查 §7。

## 5. 最小可运行示例（TSX）

### 5.1 运行态：`FormRuntime`（推荐默认）

```tsx
// web/src/pages/FormRuntimeDemo.tsx
import { App, Button, Space, Spin } from 'antd';
import { useEffect, useRef, useState } from 'react';

import { FormRuntime, formDesignerApi } from '../modules/form-create';

const FORM_ID = 4; // 换成 form_designer_form.id；4 是仓库里已发布的 test-v2

export function FormRuntimeDemo() {
  const { message } = App.useApp();
  const [detail, setDetail] = useState<{
    name: string;
    currentVersion?: string;
    conf: string;
    fields: string[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const apiRef = useRef<any>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    formDesignerApi
      .getForm(FORM_ID)
      .then((row) => {
        if (alive) setDetail(row);
      })
      .catch((e: any) => alive && message.error(e?.message || '表单加载失败'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const submit = async () => {
    const api = apiRef.current;
    if (!api || !detail?.currentVersion) {
      message.warning('表单还没发布版本，请先在设计器里发布');
      return;
    }
    setSubmitting(true);
    try {
      await api.validate();
      const data = (api.formData ? api.formData() : {}) as Record<string, unknown>;
      const saved = await formDesignerApi.saveFormData(FORM_ID, {
        schemaVersion: detail.currentVersion,
        data,
      });
      message.success(`已保存数据 #${saved.id}`);
    } catch (e: any) {
      message.error(e?.message || '提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ padding: 16, background: '#fff' }}>
      <Spin spinning={loading}>
        {detail ? (
          <FormRuntime
            conf={detail.conf}
            fields={detail.fields}
            onReady={(api) => {
              apiRef.current = api;
            }}
          />
        ) : null}
      </Spin>
      <Space style={{ marginTop: 16 }}>
        <Button type="primary" loading={submitting} onClick={submit}>
          提交
        </Button>
        <Button onClick={() => apiRef.current?.resetFields?.()}>重置</Button>
      </Space>
    </div>
  );
}
```

`FormRuntime` 的 props（`runtime/FormRuntime.tsx`）：`conf`、`fields`、`value`（即 `modelValue`，受控值）、`disabled`、`onReady`、`onChange`、`onSubmit`、`onReset`、`extraProps`。**除 `extraProps` 外的其它自定义键不会被透传**给表单。

### 5.2 命令式：`designerForm.create`（弹窗/详情/回填只读）

```tsx
// web/src/pages/FormModalDemo.tsx
import { App, Button, Modal } from 'antd';
import { useEffect, useRef, useState } from 'react';

import { decodeConf, decodeFields, designerForm, formDesignerApi } from '../modules/form-create';

export function FormModalDemo() {
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<{ conf: string; fields: string[] } | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<any>(null);

  // 弹窗打开 + 数据就绪后才挂：宿主 div 必须在 DOM 里，否则表单会落到 document.body
  useEffect(() => {
    if (!open || !detail) return undefined;
    const rule = decodeFields(detail.fields);
    const option = decodeConf(detail.conf);
    let disposed = false;
    const timer = setTimeout(() => {
      const host = hostRef.current;
      if (disposed || !host) return;
      apiRef.current = designerForm.create(
        rule,
        { ...option, el: host, submitBtn: false, resetBtn: false },
        {},
      );
    }, 0);
    return () => {
      disposed = true;
      clearTimeout(timer);
      apiRef.current?.__unmount?.();
      apiRef.current = null;
    };
  }, [open, detail]);

  const openModal = async () => {
    try {
      setDetail(await formDesignerApi.getForm(4));
      setOpen(true);
    } catch (e: any) {
      message.error(e?.message || '表单加载失败');
    }
  };

  const submit = async () => {
    const api = apiRef.current;
    if (!api) return;
    try {
      await api.validate();
      message.success('校验通过：' + JSON.stringify(api.formData ? api.formData() : {}));
    } catch (e: any) {
      message.error(e?.message || '校验未通过');
    }
  };

  return (
    <>
      <Button type="primary" onClick={openModal}>
        打开表单
      </Button>
      <Modal open={open} title="填写" onCancel={() => setOpen(false)} onOk={submit} destroyOnHidden>
        <div ref={hostRef} />
      </Modal>
    </>
  );
}
```

要点（都来自真实代码）：`option.el` 只用来指定宿主节点，`create()` 会把它从 option 里删掉再渲染；**没给 `el` 时回退 `document.body`**；`create()` 用 `flushSync` 同步返回 `api`，并在 `api.__unmount` 上挂了 `root.unmount()`；`api` 常用 `validate()`、`formData()`、`setValue()`、`resetFields()`。只读回填再加第三个参数：`{ modelValue: row.data, disabled: true }`（见 `FormDataDetailPage`）。

### 5.3 设计器：`FcDesigner` + `useRef<FcDesignerRef>`

```tsx
// web/src/pages/FormDesignerDemo.tsx
import { App, Button } from 'antd';
import { useRef } from 'react';

import { encodeConf, encodeFields, formDesignerApi, FcDesigner } from '../modules/form-create';
import type { FcDesignerRef } from '../modules/form-create';

export function FormDesignerDemo() {
  const { message } = App.useApp();
  const designerRef = useRef<FcDesignerRef>(null);

  const save = async () => {
    const designer = designerRef.current;
    if (!designer) {
      message.warning('设计器还没挂载完成');
      return;
    }
    try {
      const created = await formDesignerApi.createForm({
        name: '演示表单',
        conf: encodeConf(designer.getOption()),
        fields: encodeFields(designer.getRule()),
      });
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

编辑已存表单时**回显**（设计器必须常驻渲染，不能在 `loading ? null : <FcDesigner/>` 之间切换，否则异步回来 `ref` 是 `null`，回显静默丢失）：

```tsx
const designerRef = useRef<FcDesignerRef>(null);

useEffect(() => {
  if (!formId) return undefined;
  let alive = true;
  formDesignerApi.getForm(formId).then((row) => {
    if (!alive) return;
    const designer = designerRef.current;
    if (!designer) return; // 常驻渲染时不会走到这里
    designer.setOption(decodeConf(row.conf));
    designer.setRule(decodeFields(row.fields));
  });
  return () => {
    alive = false;
  };
}, [formId]);
```

设计器**当前真正接线**的 props 只有 `height`、`config`、`locale`、`handle`、`footerHandle` 与几个事件回调（`onSave`/`onCreate`/`onCopy`/`onDelete`/`onClear`/`onDrag`/`onActive`/`onChangeDevice` 等）；`header`、`previewSlots`、`menu`、`mask`、`onChangeField` 在类型里有、实际未渲染或未触发，别写进方案（逐项对照见 `FcDesigner安装助手` §5）。`ref` 方法：`getOption/setOption/getRule/setRule/getJson/getHtml/getSQL/getFormData/setFormData/addComponent/openPreview/undo/redo/save…`（全表见 `FcDesigner使用助手`）。

> `getJson()` 返回的是**整个 rule 数组**的 JSON 字符串，不等于落库的 `fields`；落库一律用 `encodeFields(getRule())`。

## 6. 验证清单

- [ ] `cd web && pnpm typecheck`（即 `tsc --noEmit`）无 TS2307（模块找不到）、TS2724/TS2305（没有这个导出）、TS2322（props 类型不符）。
- [ ] `cd web && node node_modules/vitest/vitest.mjs run --project=logic src/modules/form-create` 绿；改动触及组件时补 `--project=dom`。
- [ ] `cd web && pnpm dev` 打开页面：运行态出现表单名与各字段；设计器出现「左物料 / 中画布 / 右配置」三栏。
- [ ] DevTools → Network：`/api/v1/form-designer/forms/{id}` 返回 200，请求头带 `X-Dev-User`。
- [ ] 控制台无 React/antd 警告，尤其没有 `does not provide an export named`、`Invalid hook call`、`useApp` 相关告警。
- [ ] 交互闭环：运行态提交走 `validate() → formData() → saveFormData`；设计器保存后 `conf` 是字符串、`fields` 是字符串数组（`length === 顶层 rule 数`）。
- [ ] 关闭弹窗/切走路由不报 unmount 相关错误（命令式接入在 cleanup 里调了 `__unmount()`）。

## 7. 排错表

| 现象 | 根因 | 处理 |
|---|---|---|
| 编译/加载即报 `Failed to resolve import` 或 TS2307 `Cannot find module` | 相对层级算错，或写了 `@/modules/form-create`（本仓无 `@` 别名） | 按文件位置重算相对路径；`@/` 只出现在设计器「生成代码」产物里，粘回仓库必须改成相对路径 |
| 整页空白 + 控制台 `does not provide an export named 'Xxx'` | 导出名拼错或大小写不符（`FcDesigner` 不是 `Fcdesigner`、`FormRuntime` 不是 `FormRunTime`）；tsc 报 TS2724「Did you mean …」 | 按根出口清单核对拼写；或改从 `../modules/form-create/designer` 取同名导出 |
| 页面能开，但表单区域空白、无报错 | `fields` 形状不对（传了 `fieldsJson` 整串、或把 `getJson()` 当 `fields`），解码容错后 `rule = []` | `fields` 必须是「每个顶层 rule 一个 JSON 字符串」的数组；落库用 `encodeFields(getRule())` |
| 设计器挂上了但看不到画布 / 高度塌陷 | 父容器无高度，或首次渲染时被隐藏（未打开的 Tabs、Modal）；`._fc-designer` 的 CSS 是 `height:100%;min-height:500px` | 显式传 `height="90vh"`（或数值像素），或给父容器固定高度；不要在未打开的弹窗里预渲染设计器 |
| `designerRef.current` 为 `null`，`setRule/setOption` 没生效 | 设计器被条件渲染、或还没挂载就调用 | 设计器常驻渲染，异步数据回来后再 `set`；必要时等 `ref.current`（`FormDesignerPage` 的演示分支用 40×50ms 轮询兜底） |
| 表单渲染到页面最底部、自己的容器仍空 | 命令式 `create()` 没拿到 `el`（`ref` 为 `null`）→ 回退 `document.body` | `option.el` 指向已挂载的 `useRef<HTMLDivElement>`；用 effect + `setTimeout(0)` 并在 cleanup 调 `__unmount()` |
| `Converting circular structure to JSON` | `conf` 不是纯 JSON：混进了 DOM 节点（如缓存的 `{ ...option, el: host }`）、`api` 引用或 MobX 节点；`FormRuntime` 用 `JSON.stringify(conf)` 做 memo 依赖 | `conf` 只传 JSON 字符串或纯对象；不要把手改过的 option 对象一直带着 `el` 传下去 |
| `Invalid hook call` / `Cannot read properties of null (reading 'useContext')` | 装了两份 React，或 antd 5 与 6 混存 | `pnpm ls antd react` 应各只有一份 6.x / 18.x；对照 `references/react-module-integration.md` 的 peer 表 |
| 页面里的 `message` 变成静态调用、控制台有告警 | 根节点没有 antd `<App>` 包裹 | 按 `web/src/main.tsx` 补 `ConfigProvider` + `App` |
| 接口 403 / `FormDesignerApiError`（`code: FORBIDDEN`） | `X-Dev-User` 身份不对或后端权限不足 | 地址栏加 `?user=<身份>`，或改 `localStorage['zb.devUser']`；默认身份是 `zhangmin` |

## 8. 参考与跨技能

| 文件 | 说明 |
|---|---|
| `AGENTS.md` | 完整参考：先决检查 → 两条单一路径（运行态 / 设计器）→ 验证与排错 |
| `references/react-module-integration.md` | 模块 import 与出口清单、peer 依赖、Vite/TS 配置、样式、身份头与代理、报错对照 |

| 需求 | 技能 |
|---|---|
| `rule`/`option`/`api`、联动、校验、序列化 | **FormCreate使用助手** |
| 设计器 `config`/`ref`/菜单/物料扩展 | **FcDesigner使用助手** |
| 改移植源码（加物料/改面板/默认规则） | **FcDesigner二开助手** |
| 五个技能的分工与总览 | `skills/FormCreate/README.md` |

**回答接入类问题的输出模板**：① 确认目标页面与入口（运行态 / 设计器）；② 给**单一路径**的 import 与最小片段；③ 给 `conf/fields` 的来源与落库方式；④ 验证清单；⑤ 命中 §7 的报错就给对应处置。
