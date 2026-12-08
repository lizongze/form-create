---
name: FormCreate使用助手
description: form-create 运行态（React + antd 6 移植版）使用手册：用 React/TSX 写 rule/option、用 FormRuntime 或 designerForm.create 渲染表单，处理字段联动（control/computed）、校验（validate/$required）、远程选项（effect.fetch）、事件注入（inject/formCreateInject）、conf/fields 序列化与保存回显，以及 antd 6 与上游的属性差异。触发词：React、TSX、FormRuntime、designerForm、rule/option、control、computed、validate、保存回显、conf、fields、联动、动态显隐、自定义组件。权威口径以 `AGENTS.md` 与 `references/types.md` 为准；antd 6 组件对照见 `references/ui-antd6-react.md`；设计器 ref/config 用 **FcDesigner使用助手**，模块接入与排错用 **FormCreate安装助手**。
metadata:
  version: "2.0.0"
  domain: form-create
---

# FormCreate 使用助手（React + antd 6 运行态）

面向本仓库 **运行态渲染器** 的能力手册：以 **rule / option / api** 为主线，解决「规则怎么写、怎么拿到 api、怎么做联动与校验、怎么保存回显」的问题。所有代码一律 **React 18 + TSX + antd 6**，不涉及任何其它 UI 库分支。

- 完整参考全文：`AGENTS.md`（一次性加载）
- 字段/签名核对：`references/types.md`
- antd 6 组件与 props 对照：`references/ui-antd6-react.md`

## 何时用本技能

- 在 React 页面里渲染一份**已保存的表单**（`conf` + `fields`）：`<FormRuntime>` 或 `designerForm.create()`。
- 编写/调试 **rule**：`type`、`field`、`title`、`props`、`on`、`control`、`computed`、`validate`、`effect`、`wrap`、`col`、`ignore`。
- 配置 **option**：`form`（antd 6 布局口径）、`formData`、`onSubmit`、`beforeSubmit`、`submitBtn` / `resetBtn`、`global`、`globalData`、`beforeFetch`、`language`。
- 通过 **api（fapi）** 取值/改值/显隐/禁用/校验/提交/`fetch`/事件。
- **保存与回显**：`conf` / `fields` 字符串契约、`encodeConf` / `decodeFields`、`designerForm.parseJson` / `toJson` / `parseFn`。
- 遇到 **antd 6 与上游属性不一致**（`labelAlign`、`variant`、`destroyOnHidden`、受控字段名等）时对齐写法。

## 不负责

- **FcDesigner** 组件本身的 `ref` 方法、`config` 键名、物料/菜单扩展 → **FcDesigner使用助手**。
- 模块怎么接进 Vite/TS、依赖、白屏与样式 → **FormCreate安装助手**。
- 改 `web/src/modules/form-create` 源码 → **FcDesigner二开助手**。

## 先读哪份

| 你的问题 | 先读 |
| --- | --- |
| 不知道怎么在页面里渲染、拿 api | 本文「最小示例」→ `rules/api-overview.md` |
| rule 有哪些键、怎么写 | `AGENTS.md` §9 → `rules/option-overview.md` |
| 联动、动态显隐、计算字段 | `rules/validate-computed-control.md` |
| 校验规则、必填、自定义校验 | `rules/validate-computed-control.md` §校验 |
| 保存到后端 / 回显 | `rules/data-save-parse.md` |
| antd 6 的组件名、props、差异 | `references/ui-antd6-react.md` |
| 要拼一段能跑的代码 | `rules/adv-code-snippets.md` |
| 签名/类型不确定 | `references/types.md` |

## 最小示例

### A. 组件方式：`FormRuntime`（推荐，页面级渲染）

```tsx
import { useRef } from 'react';
import { FormRuntime, formDesignerApi } from '../modules/form-create';

export function FormPreview({ conf, fields }: { conf: string; fields: string[] }) {
  const apiRef = useRef<any>(null);

  const submit = async () => {
    const api = apiRef.current;
    if (!api) return;
    await api.validate();                 // 失败 reject，错误对象由 antd 提供
    const data = api.formData();          // 收集全部字段值
    await formDesignerApi.saveFormData(1, { schemaVersion: 'v1', data });
  };

  return (
    <>
      <FormRuntime conf={conf} fields={fields} onReady={(api) => (apiRef.current = api)} />
      <button type="button" onClick={submit}>提交</button>
    </>
  );
}
```

`FormRuntime` 只透传 `conf` / `fields` / `value` / `disabled` / `onReady` / `onChange` / `onSubmit` / `onReset`；**其它 props 一律走 `extraProps`**（`preview`、`name`、`locale`、`renderers` 等）。

### B. 命令式方式：`designerForm.create`（Modal / 详情页 / 需要自己控制宿主时）

```tsx
import { useEffect, useRef } from 'react';
import { designerForm, parseFormData } from '../modules/form-create';

export function ReadonlyForm({ conf, fields, data }: any) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<any>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    host.innerHTML = '';
    const { rule, option } = parseFormData({ conf, fields });
    const api = designerForm.create(
      rule,
      { ...option, el: host, submitBtn: false, resetBtn: false },
      { modelValue: data, disabled: true },   // 第三个参数是组件 props（回显/只读）
    );
    apiRef.current = api;
    return () => {
      try { api.__unmount?.(); } catch { /* ignore */ }
      apiRef.current = null;
      host.innerHTML = '';
    };
  }, [conf, fields]);

  return <div ref={hostRef} />;
}
```

## 常见坑（先看这 8 条）

1. **`FormRuntime` 不透传任意 props**：除 `conf/fields/value/disabled/onReady/onChange/onSubmit/onReset` 外，一律放进 `extraProps`，否则静默丢弃。
2. **回显靠 `modelValue` 或 `option.formData`**：规则里已有 `value` 时不会被覆盖，需要覆盖就设 `forceCoverValue: true` 或调 `fapi.coverValue()`。
3. **日期值必须是 dayjs 对象**：`datePicker` / `rangePicker` / `timePicker` 直接受控 antd 组件；后端字符串要在读取时 `dayjs(str)`、保存时 `format()`。
4. **`adapter: true` 才走 form-create 校验引擎**：不带 `adapter` 的 `validate` 项会原样交给 antd `Form.Item.rules`，键名口径变成 antd 的。
5. **必填键是 `$required`**：写 `required: true` 无效（运行态只读 `$required` / `effect.required`）。
6. **副作用要放进 `effect`**：`effect.fetch` / `effect.loadData` / `effect.componentValidate`；把 `fetch` 写在 rule 顶层不会被读取。
7. **`option.form.labelWidth` / `hideRequiredMark` 被剥离**：antd 6 壳层会过滤这两个上游键，标签宽度改用 `labelCol`。
8. **`designerForm.create` 自己造宿主**：`option.el` 指向的节点内会新建一个 React root，卸载时必须 `api.__unmount()` 且清空宿主 `innerHTML`，否则重复挂载会叠加表单。

## 能力优先级

| 优先级 | 主题 | 要点 |
| --- | --- | --- |
| 高 | 渲染入口 | `<FormRuntime>`、`designerForm.create`、`conf`/`fields` 解码 |
| 高 | 拿 api | `onReady`、`api` ref、`create()` 返回值、`rule.inject: true` |
| 高 | 数据与序列化 | `formData()` / `setValue()` / `encodeConf` / `encodeFields` / `parseJson` / `toJson` |
| 高 | Rule 结构 | `type` / `field` / `props` / `on` / `control` / `computed` / `validate` |
| 中 | option | `form`、`formData`、`onSubmit`、`beforeSubmit`、`submitBtn`/`resetBtn`、`global` |
| 中 | antd 6 差异 | `labelAlign`、`variant`、受控字段名、`destroyOnHidden`、`mask` |
| 中 | 扩展 | `extendApi`、`designerForm.component`、`formCreateInject` |
| 低 | 片段汇编 | 最小可运行 TSX（`rules/adv-code-snippets.md`） |

## 规则类别（按文件加载）

| 优先级 | 类别 | 典型场景 | 文件 |
| --- | --- | --- | --- |
| 高 | 栈与包 | 只有 antd 6（React）；`type` ↔ antd 组件映射 | `rules/stack-ui.md` |
| 高 | option 速查 | `form`、按钮、`global`、提交忽略 | `rules/option-overview.md` |
| 高 | 保存与回显 | `conf`/`fields`、`encode*`/`decode*`、`parseJson`/`toJson`/`parseFn` | `rules/data-save-parse.md` |
| 高 | api 速查 | 获取 api、事件、方法分类、`extendApi`、全局方法 | `rules/api-overview.md` |
| 中 | 校验与联动 | `$required`、`validate`、`computed`、`control`、`hook` | `rules/validate-computed-control.md` |
| 低 | 片段汇编 | 可直接粘贴的 TSX 片段 | `rules/adv-code-snippets.md` |
| — | 类型口径 | `FormRuntimeProps`、`Fapi`、`Rule`/`Option` | `references/types.md` |
| — | antd 6 对照 | 组件映射、props 对照、受控/事件、差异清单 | `references/ui-antd6-react.md` |

## 输出模板（回答使用类问题时）

1. 明确场景：**组件（FormRuntime）** / **命令式（designerForm.create）** / 子表单 / 只读回显。
2. 给出可直接运行的 **TSX 片段**，import 路径用相对路径（本仓库无 `@` 别名）。
3. 说明 api 的拿法与时机（`onReady` 之后、`useRef` 持有）。
4. 涉及持久化时给出 `conf`/`fields` 的编解码与落库字段名（`conf`、`fields`、`schemaVersion`）。
5. 涉及 props 时按 **antd 6** 口径写，并点明与上游不同处（如 `labelAlign: 'start'`、`variant="borderless"`）。
