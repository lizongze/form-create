# FormCreate 使用助手（React + antd 6 运行态）

**版本** 2.0.0  
form-create / FormCreate 技能维护

> **说明：**
> 本文档供 Agent 在回答运行态（`FormRuntime` / `designerForm.create`）的 rule、option、实例 API、联动、校验、序列化与排障问题时**一次性加载**；人可读，结构优先服务于回答一致性。
> 事实来源是本仓库 `web/src/modules/form-create`（代码优先）与 `doc/technical/form-create库移植计划.md`；字段与方法签名以本文档与 `references/types.md` 为口径，antd 6 组件对照见 `references/ui-antd6-react.md`。

---

## 目录

- [1. 目标与范围](#1-目标与范围)
- [2. 本仓库路径与入口](#2-本仓库路径与入口)
- [3. 数据契约：conf 与 fields](#3-数据契约conf-与-fields)
- [4. 快速开始：两条渲染路径](#4-快速开始两条渲染路径)
- [5. 获取与使用 api（fapi）](#5-获取与使用-apifapi)
- [6. 典型 TSX 片段](#6-典型-tsx-片段)
- [7. antd 6 差异（必读）](#7-antd-6-差异必读)
- [8. option 全局配置](#8-option-全局配置)
- [9. Rule 结构与常用键](#9-rule-结构与常用键)
- [10. 联动：control / computed / update+link](#10-联动control--computed--updatelink)
- [11. 校验](#11-校验)
- [12. 远程数据与副作用 provider](#12-远程数据与副作用-provider)
- [13. 自定义组件、事件与注入](#13-自定义组件事件与注入)
- [14. 序列化与保存回显](#14-序列化与保存回显)
- [15. 与 FcDesigner 的边界](#15-与-fcdesigner-的边界)
- [16. 常见坑与排错](#16-常见坑与排错)
- [17. 参考文件](#17-参考文件)

---

## 1. 目标与范围

**覆盖**：运行态的 `rule` / `option` 结构、实例 `api`（`fapi`）的常用方法、字段联动（`control` / `computed` / `update`+`link`）、校验、远程数据（`effect.fetch` / `effect.loadData`）、事件与注入、`conf`/`fields` 序列化与保存回显、antd 6 属性差异。

**不覆盖**：`FcDesigner` 组件的 `ref` 方法与 `config` 全表（见 **FcDesigner使用助手**）；模块接入、依赖安装、白屏与样式（见 **FormCreate安装助手**）；改移植源码（见 **FcDesigner二开助手**）。

**技术前提（本仓库唯一口径）**：

| 项 | 值 |
| --- | --- |
| 前端栈 | React 18.3 + antd 6.7 + TypeScript 5.6 + Vite 5 |
| UI 库 | **只有 antd 6**；不存在第二套组件库，也没有 `el-*` / `a-*` 之外的组件体系 |
| 路径别名 | 无 `@` 别名，示例一律相对路径 |
| 上游 | form-create `v3.3.6`、form-create-designer `v3.6.0`（只转译，不新增能力） |
| 渲染入口 | `<FormRuntime>`、`designerForm.create()` |

> 规则与 option 的**语义**与上游同构（键名、默认值、`control`/`validate`/`effect` 的算法都照抄）；**语法**是 React/TSX；**属性名**按 antd 6。

---

## 2. 本仓库路径与入口

### 2.1 模块位置

| 项 | 值 |
| --- | --- |
| 源码 | `web/src/modules/form-create` |
| 唯一出口 | `web/src/modules/form-create/index.ts` |
| 数据契约实现 | `web/src/modules/form-create/antd/conf.ts` |
| 运行态解码纯函数 | `web/src/modules/form-create/runtime/props.ts`（`buildRuntimeProps`） |
| HTTP 封装 | `web/src/modules/form-create/api/http.ts`、`api/formDesigner.ts` |
| 页面参考实现 | `pages/FormFillPage.tsx`（填写+提交）、`pages/FormDataDetailPage.tsx`（只读回显） |

模块约束（回答时不要建议绕过）：不得 import `web/src/pages/*`、`web/src/components/flow/*`、`web/src/api/*`；跨模块只走 HTTP 契约。

### 2.2 从模块 index 能拿到什么

```ts
import {
  // 运行态
  FormRuntime,                                  // 组件：conf + fields → 表单
  type FormRuntimeProps,
  designerForm,                                 // 已装 antd 适配层的 form-create 工厂
  // 编解码（conf / fields 契约）
  decodeConf, decodeFields, encodeConf, encodeFields, parseFormData, buildFormData,
  // 通用工具（来自 core/utils）
  parseJson, toJson, dayjs, condition,
  // 设计器（命名空间 + 顶格导出两种路径都有），运行态一般只用 FcDesignerRef 类型
  designer,
  FcDesigner,
  type FcDesignerRef,
  // 页面与 HTTP
  FormDesignerPage, FormListPage, FormFillPage, FormFillListPage, FormDataDetailPage,
  formDesignerApi,
} from '../modules/form-create';
```

> `FcDesigner` / `FcDesignerProps` / `FcDesignerRef` 既有顶格导出，也能从 `designer` 命名空间取（`designer.FcDesigner`，同一个组件）。
> `parseFn` 只在工厂上（`designerForm.parseFn`），不要从 index 里找它。
> `buildRuntimeProps` 与 `parseFormData` 等价（前者多返回 `invalidCount` 容错计数），需要它时从 `runtime/props` 深引用。

### 2.3 两条路径怎么选

| 场景 | 用哪个 | 理由 |
| --- | --- | --- |
| 页面里渲染一份表单（填写、预览） | `<FormRuntime conf fields />` | 组件化、随 React 生命周期挂载/卸载，取 api 走 `onReady` |
| Modal / 抽屉 / 详情页（挂载时序敏感） | `designerForm.create(rule, { el, ... }, extraProps)` | 直接挂到宿主 DOM，同步返回 fapi，页面自己控制销毁 |
| 需要「同一页面多份独立表单实例」 | `<FormRuntime>` | 每次挂载都 `designerForm.$form()` 生成独立实例，销毁互不影响 |
| 需要按业务改写 option（合并默认值）后再渲染 | `designerForm.create` | 可以把 `conf` 解出的 option 与页面自己的 option 合并 |

---

## 3. 数据契约：conf 与 fields

### 3.1 存储形态（与上游一致，改动即破坏兼容）

```ts
// 后端一行表单的两列
conf:   string      // form-create option 的 JSON 字符串
fields: string[]    // 每个顶层 rule 单独序列化成一个 JSON 字符串（顺序 = 界面顺序）
```

对应函数（`antd/conf.ts`，均已从 index 导出）：

| 函数 | 签名 | 说明 |
| --- | --- | --- |
| `decodeConf` | `(conf?: string \| null) => Record<string, any>` | 空串/非法 JSON 归一为 `{}` |
| `decodeFields` | `(fields?: Array<string \| object> \| null) => any[]` | 逐项解码，保持顺序，非法项丢弃 |
| `encodeConf` | `(option: any) => string` | option → `conf` |
| `encodeFields` | `(rules: any[]) => string[]` | rule 数组 → `fields` |
| `parseFormData` | `({ conf, fields }) => { rule, option }` | 渲染入参形态 |
| `buildFormData` | `(rule, option) => { conf, fields }` | 落库形态 |

### 3.2 三条不变量（回答"能不能自己 JSON.parse"时用）

- **I1 未知键透传**：不认识的键原样保留（与其它系统交换数据时不丢字段）。
- **I2 只写已知键**：`encode` 不新增上游不会产生的键、不改键名（`$required`、`modelField` 等照抄）。
- **I3 往返等价**：`decode(encode(x))` 深比较相等，数组顺序保持。

### 3.3 运行态解码是容错的

`buildRuntimeProps(conf, fields)`：`conf` 解析失败退化为 `{}`；`fields` 中非法项**跳过并保留其余项**，同时返回 `invalidCount`。所以一条脏数据不会让整页白屏——这也是 `FormRuntime` 内部用的函数。

---

## 4. 快速开始：两条渲染路径

### 4.1 组件方式

```tsx
import { FormRuntime } from '../modules/form-create';

export function Fill() {
  return <FormRuntime conf={conf} fields={fields} />;
}
```

`FormRuntimeProps`（实际转发给内部 `FcForm` 的只有这些）：

| prop | 类型 | 说明 |
| --- | --- | --- |
| `conf` | `string \| Record<string, any>` | option 的 JSON 字符串（或已解析对象） |
| `fields` | `string[] \| any[]` | 每个顶层 rule 一个 JSON 字符串（或已解析规则对象） |
| `value` | `Record<string, any>` | 表单项值（`modelValue`），挂载后变化会 `setValue` 写回 |
| `disabled` | `boolean` | 整表禁用（优先级高于字段级 `props.disabled`） |
| `onReady` | `(api: any) => void` | 表单实例就绪，回传 fapi |
| `onChange` | `(...args) => void` | 字段值变化 |
| `onSubmit` | `(...args) => void` | 提交（点击内置按钮或 `fapi.submit()`） |
| `onReset` | `(...args) => void` | 重置 |
| `extraProps` | `Record<string, any>` | **其余所有 FcForm props 都从这里进**：`preview`、`name`、`locale`、`t`、`renderers`、`subForm`、`extendOption`、`index`、`driver` |

> `FormRuntime` 没有透传别的 props：想把 `preview` 打开必须写 `extraProps={{ preview: true }}`，直接写 `preview` 会被忽略。

### 4.2 命令式方式

```tsx
import { designerForm, parseFormData } from '../modules/form-create';

const host = document.getElementById('form-host')!;
const { rule, option } = parseFormData({ conf, fields });

const fapi = designerForm.create(
  rule,
  { ...option, el: host, submitBtn: false, resetBtn: false },
  { modelValue: initialData, disabled: true },   // 第三个参数 = FcForm props
);
```

要点：

- `option.el` **只是挂载宿主**，不会进 option（内部会 `delete el`，避免 DOM 节点被 JSON 序列化）。
- 内部在宿主里创建 `<div>` + React root，并用 `flushSync` 同步渲染编译，所以**返回值一定已就绪**（可以直接 `fapi.formData()`）。
- 返回值上额外挂了 `fapi.__unmount()`：卸载 React root。**必须调用**，否则重复挂载会叠加表单。
- 第三个参数是 React 组件 props：`modelValue` / `disabled` / `preview` / `name` / `locale` / `renderers` / `onReady` 等。

React 页面里的标准写法（照 `FormFillPage` / `FormDataDetailPage`）：

```tsx
useEffect(() => {
  const host = hostRef.current;
  if (!host) return undefined;
  host.innerHTML = '';
  const api = designerForm.create(rule, { ...option, el: host, submitBtn: false, resetBtn: false }, {});
  apiRef.current = api;
  return () => {
    try { api.__unmount?.(); } catch { /* ignore */ }
    apiRef.current = null;
    host.innerHTML = '';
  };
}, [formKey]);
```

若某个场景出现"空白/字段不渲染"，把 `create()` 放到 `setTimeout(..., 0)` 里执行（`FormFillPage` 的做法），让宿主先完成一次布局。

### 4.3 只读回显

```tsx
// 组件方式
<FormRuntime conf={version.conf} fields={version.fields} value={row.data} disabled extraProps={{ preview: true }} />

// 命令式方式
designerForm.create(rule, { ...option, el: host, submitBtn: false, resetBtn: false }, {
  modelValue: row.data,
  disabled: true,
});
```

回显有三条路，优先级如下：

1. `rule.value`（规则里的默认值）；
2. `option.formData`（初始化数据，**规则没有 `value` 时**才生效）；
3. `modelValue`（组件 props）：首帧与 `formData` 一样进 `appendData`，再由 `appendValue` 落到 `rule.value`；挂载之后 `modelValue` 变化走 `setValue`（`forceCoverValue: true` 时改用 `coverValue`）。

要强制覆盖：`option.forceCoverValue: true`，或渲染后 `fapi.coverValue(data)`。

---

## 5. 获取与使用 api（fapi）

### 5.1 四种拿法

| 方式 | 写法 | 时机 |
| --- | --- | --- |
| 组件回调 | `<FormRuntime onReady={(api) => (apiRef.current = api)} />` | 首次渲染完成时回调一次 |
| `create()` 返回值 | `const fapi = designerForm.create(rule, opt)` | 同步返回，立即可用 |
| 具名注册 | `extraProps={{ name: 'goodsForm' }}` + `designerForm.getApi('goodsForm')` | 需要跨组件拿同一实例时 |
| 规则注入 | `rule.inject: true`，回调首参 `inject` | 事件/校验/hook 内部 |

### 5.2 事件注入参数

```ts
type InjectArg = {
  $f: Fapi;              // 同 api
  api: Fapi;             // 表单实例
  rule: Rule[];          // 当前表单的规则数组（vm.props.rule）
  self: Rule;            // 触发事件的这条规则（即 __origin__）
  option: Option;        // 当前 option
  inject: any;           // inject 位置上的配置值
  args: any[];           // 组件事件原始参数
};
```

示例（在 `blur` 里改别的字段）：

```ts
const rule = {
  type: 'input',
  field: 'keyword',
  title: '关键词',
  inject: true,
  on: {
    blur(inject: any) {
      inject.api.setValue('remark', `来自 ${inject.self.field}`);
    },
  },
};
```

### 5.3 表单事件（React 侧监听）

`FcForm` 把内部事件映射成 `onXxx` props（`update:api` → `onUpdateApi`、`emit-event` → `onEmitEvent`）。React 里这样写：

```tsx
<FormRuntime
  conf={conf}
  fields={fields}
  onChange={(field: string, value: any, rule: any, api: any) => console.log(field, value)}
  onSubmit={(formData: any, api: any) => console.log('submit', formData)}
  extraProps={{
    onMounted: (api: any) => console.log('mounted'),
    onControl: (rule: any, api: any) => console.log('control', rule.field),
  }}
/>
```

常用事件与签名（与上游同名）：`change(field, value, rule, api)`、`created(api)`、`mounted(api)`、`reload(api)`、`submit(formData, api)`、`remove-field(field, rule, api)`、`remove-rule(rule, api)`、`repeat-field(rule, api)`、`emit-event(emitName, ...args)`、`validate-fail(e, api)`、`validate-field-fail(e, api)`、`control(rule, api)`。

> 注意：`FormRuntime` 只显式转发 `onChange` / `onSubmit` / `onReset`；`onMounted`、`onCreated`、`onControl` 等**必须放 `extraProps`**。

### 5.4 方法分类

**数据**

- `api.formData()` → 全部值（过滤 `ignore` 字段）；`api.formData(true)` 返回含被忽略字段的完整值。
- `api.getValue(field)` / `api.setValue(field, value)` / `api.setValue({ a, b })` / `api.coverValue(obj)`。
- `api.setValue` 对不存在的字段会写进 `appendData`（除非 `appendValue: false`）。

**校验**

- `api.validate()` → `Promise`（失败 reject，错误来自 antd `validateFields`）。
- `api.validateField(field)`、`api.validateFields(fields)`（antd 扩展，批量）。
- `api.updateValidate(id, validate, merge?)`、`api.updateValidates(map, merge?)`。
- `api.clearValidateState(fields?)`、`api.clearSubValidateState(fields?)`、`api.refreshValidate()`。

**结构**

- `api.getRule(field)`、`api.getRenderRule(field)`、`api.getRefRule(name)`、`api.getParentRule(id)`。
- `api.updateRule(id, rule)`、`api.updateRules(map)`、`api.mergeRule(id, rule)`、`api.mergeRules(map)`。
- `api.append(rule, after?, child?)`、`api.prepend(rule, after?, child?)`、`api.removeField(field)`、`api.removeRule(rule)`。
- `api.reload(rules)`、`api.refresh()`、`api.updateOptions(options)`、`api.refreshOptions()`。
- `api.fields()`、`api.model()`、`api.component()`、`api.all()`。

**状态（显隐/禁用/必填）**

- `api.hidden(state, fields?)`：不渲染 DOM。
- `api.display(state, fields?)`：渲染但不可见。
- `api.disabled(state, fields?)`、`api.required(state, fields?)`（写 `$required`）。
- `api.hiddenStatus(field)`、`api.displayStatus(field)`、`api.changeStatus()`、`api.clearChangeStatus()`、`api.hideForm(hide)`。

**提交与按钮**

- `api.submit(success?, fail?)` → `Promise`；顺序是 校验 → `beforeSubmit` → `onSubmit` → `submit` 事件。
- `api.onSubmit(fn)` 追加提交回调。
- `api.submitBtnProps(props)` / `api.resetBtnProps(props)`；`api.btn.loading/disabled/show`、`api.resetBtn.loading/disabled/show`。

**重置与同步**

- `api.resetFields()` / `api.resetFields(['a', 'b'])`、`api.sync(field)`、`api.nextTick(fn)`、`api.nextRefresh(fn?)`、`api.deferSyncValue(fn, sync?)`。

**子表单**

- `api.getSubForm(field)` → 子表单 api（或 api 数组）、`api.getChildrenFormData(id)`、`api.setChildrenFormData(id, data, cover?)`。
- `api.parent` / `api.top` / `api.children` / `api.siblings` / `api.index`（嵌套结构）。

**外部数据与远程**

- `api.fetch(opt)` → `Promise`；`api.watchFetch(opt, cb, err?)`。
- `api.setData(id, value)` / `api.getData(id, def?)` / `api.refreshData(id)` / `api.watchData(fn)`。
- `api.getGlobalData(name)`（异步）、`api.setGlobalData(name, value)`、`api.setGlobalVar(name, value)`、`api.emitGlobalEvent(name, ...args)`。

**DOM / 组件实例 / 事件**

- `api.formEl()`（antd `Form` 实例）、`api.wrapEl(id)`（`Form.Item` 节点）、`api.el(id)`（组件实例或 DOM）。
- `api.exec(id, method, ...args)`、`api.method(id, name)`、`api.trigger(id, event, ...args)`、`api.focus(id)`、`api.scrollTo(id, opts)`。
- `api.emit(name, ...args)`：触发组件 props 上对应的 `onXxx` 回调。
- `api.on/once/off(name, fn)`：走内部事件总线（`api.bus`），与 `emit` 不是同一条通道，别混用。
- `api.toJson(space?)`：导出当前规则（仍建议用 `designerForm.toJson`）。

**多语言**

- `api.t(id, params?)`、`api.getLocale()`。

---

## 6. 典型 TSX 片段

### 6.1 校验 + 提交（async）

```tsx
import { useRef, useState } from 'react';
import { App } from 'antd';
import { FormRuntime, formDesignerApi } from '../modules/form-create';

export function FormFill({ formId, version, conf, fields }: any) {
  const { message } = App.useApp();
  const apiRef = useRef<any>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const api = apiRef.current;
    if (!api) return;
    setSaving(true);
    try {
      await api.validate();
      const data = api.formData();
      const saved = await formDesignerApi.saveFormData(formId, { schemaVersion: version, data });
      message.success(`已保存 #${saved.id}`);
    } catch (e: any) {
      message.error(e?.message || '校验或保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <FormRuntime conf={conf} fields={fields} onReady={(api) => (apiRef.current = api)} />
      <button type="button" disabled={saving} onClick={submit}>提交</button>
    </>
  );
}
```

### 6.2 改值 / 读规则

```ts
apiRef.current?.setValue('amount', 100);
apiRef.current?.setValue({ amount: 100, currency: 'CNY' });

const rule = apiRef.current?.getRule('amount');
console.log(rule?.title, rule?.props);
```

### 6.3 动态显隐

```ts
// 方式一：命令式
apiRef.current?.hidden(true, 'remark');     // 不渲染
apiRef.current?.display(false, 'remark');   // 渲染但不可见
apiRef.current?.disabled(true, ['amount']); // 禁用

// 方式二：规则里的 computed（声明式，随其它字段自动重算）
const rules = [
  { type: 'radio', field: 'kind', title: '类型', options: [{ label: '个人', value: 1 }, { label: '企业', value: 2 }] },
  { type: 'input', field: 'company', title: '企业名称', computed: { hidden: (form: any) => form.kind !== 2 } },
];
```

### 6.4 后端加载规则（conf/fields）

```tsx
import { useEffect, useState } from 'react';
import { FormRuntime, formDesignerApi } from '../modules/form-create';

export function Detail({ formId }: { formId: number }) {
  const [form, setForm] = useState<any>(null);
  useEffect(() => { formDesignerApi.getForm(formId).then(setForm); }, [formId]);
  if (!form) return null;
  return <FormRuntime conf={form.conf} fields={form.fields} />;
}
```

> 不要自己写 `JSON.parse(form.fields[i])`：规则里可能有函数（`on` / `control` / `computed` / `update`），必须走 `decodeFields` / `designerForm.parseJson` 才能恢复。

### 6.5 统一扩展 api

```ts
designerForm.extendApi((api: any) => {
  api.notify = (msg: string) => console.log('[form]', msg);
  api.currentUser = () => 'zhangmin';
});
```

---

## 7. antd 6 差异（必读）

这一节是「上游 antd 侧适配包（Vue 版）」与本仓库移植版之间的**行为差异清单**，直接决定 rule/props 写法。

### 7.1 option.form 的键（渲染到 antd `Form`）

| 上游键 | 本仓库行为 | 正确写法 |
| --- | --- | --- |
| `layout` | 生效（`horizontal` / `vertical` / `inline`） | 保持 |
| `labelAlign` | 生效；antd 6 推荐 `start` / `end`（旧值 `left` / `right` 仍可用但会告警），移植层会把 `left → start`、`right → end` | 写 `'left'` / `'right'`（推荐）或直接 `'start'` / `'end'` |
| `labelCol` / `wrapperCol` | 生效 | `labelCol: { style: { width: 120 } }` 或 `{ span: 6 }` |
| `size` | 生效 | `'small' \| 'middle'（等价 `'medium'`） \| 'large'`（**没有 `default`**） |
| `colon` / `labelWrap` / `scrollToFirstError` / `requiredMark` | 生效（透传 antd） | 保持 |
| `labelWidth` | **被剥离，不生效** | 用 `labelCol.style.width` |
| `hideRequiredMark` | **被剥离，不生效** | 用 `requiredMark: false` |
| `validateOnRuleChange` | 被剥离（antd 自己管校验时机） | 不要依赖 |
| `onSubmit` / `onReset` / `submitBtn` / `resetBtn` | 被剥离（它们属于 option 顶层，不是 Form 的属性） | 写在 option 顶层 |

### 7.2 组件 props

| 上游写法 | antd 6 写法 | 说明 |
| --- | --- | --- |
| `bordered: true/false`（Input/Select 等） | `variant: 'outlined' \| 'borderless' \| 'filled'` | `bordered` 已弃用，仍会告警 |
| 输入框前后缀用 `addonAfter` 做"图标/按钮" | `suffix` / `prefix`（`ReactNode`）、`addonAfter` / `addonBefore`（文本区） | 图标类内容放 `suffix`，纯文本附加区才用 `addonAfter` |
| `destroyOnClose`（Modal/Drawer） | `destroyOnHidden` | 关闭即卸载内容 |
| `visible`（Modal/Drawer/Popover） | `open` | antd 6 统一受控名 |
| `maskClosable={false}` | `mask={{ closable: false }}` | `Modal` / `Drawer` |
| `dropdownClassName` / `popupClassName` | `classNames={{ popup: { root: '...' } }}` | 旧键已弃用 |
| `dropdownMatchSelectWidth` | `popupMatchSelectWidth` | Select / TreeSelect / Cascader |
| `showSearch` + 顶层 `optionFilterProp` / `filterOption` / `onSearch` | `showSearch={{ optionFilterProp, filterOption, onSearch, searchValue }}` | antd 6 把这些收进了 `showSearch` 对象；顶层写法仍可用但已弃用 |
| 值类型 | 日期/时间类 = **dayjs 对象**；`Switch` = `checked`；`Transfer` = `targetKeys` | 见 7.4 |

### 7.3 受控字段（`modelField`）

运行态里每个字段的"受控 prop"由组件类型决定（`antd/modelFields.ts`）：

| type | 受控 prop |
| --- | --- |
| `input` / `inputNumber` / `textarea` / `inputPassword` / `select` / `checkbox` / `radio` / `datePicker` / `rangePicker` / `timePicker` / `treeSelect` / `cascader` / `rate` / `slider` / `mentions` / `autoComplete` / `upload` | `value` |
| `switch` | `checked` |
| `transfer` | `targetKeys` |

自定义组件默认 `value`；组件用的是别的 prop 名时在规则上写 `modelField: 'activeKey'`，或全局 `designerForm.setModelField('MyTabs', 'activeKey')`。

### 7.4 值类型（最容易踩）

- **日期/时间**：`datePicker` / `rangePicker` / `timePicker` / `timeRangePicker` 的值必须是 **dayjs 对象**（antd 6 直接受控）。后端字符串回显要 `dayjs(str)`，提交前 `format('YYYY-MM-DD')`。模块已导出 `dayjs`：

  ```ts
  import { dayjs } from '../modules/form-create';
  const formData = { ...fapi.formData(), birthday: fapi.formData().birthday?.format('YYYY-MM-DD') };
  ```

- **上传**：`type: 'upload'` 走 `fcUpload`，值 = URL 字符串数组；`props.limit === 1` 时是单个字符串。
- **多选**：`select` 的 `props.mode: 'multiple' | 'tags'` → 值为数组。
- **`datePicker` 的 `props.valueFormat`** 是上游适配包写入的键，只影响"设计器导出的 JSON 长什么样"，运行态的组件行为仍以 dayjs 值为准。

### 7.5 校验项的两种形态

- `validate: [{ adapter: true, ... }]`：走移植过来的校验引擎（键名见 §11）。
- `validate: [{ required: true, message: '...' }]`（**不带 `adapter`**）：原样交给 antd `Form.Item.rules`，键名口径变成 antd 的（`type: 'email'`、`min`/`max`、`pattern` 等）。

设计器产出的规则一律带 `adapter: true`，所以"设计器里配的校验"与"手写 antd rules"不要混在同一个字段上。

### 7.6 样式与类名

- 表单根节点类名：`form-create`；表单项：`fc-form-item`；列：`fc-form-col`；行：`fc-form-row`；底部按钮区：`fc-form-footer`。
- `rule.style` 直接作为行内样式；`rule.class` / `rule.className` 会合并成 `className`（数组按空格拼接）。
- antd 6 的 `prefixCls` 与主题 token 走 `ConfigProvider`；表单内部不额外注入样式表，只有 `option.globalClass` / `option.style` 会生成 `<style>` 节点。

---

## 8. option 全局配置

通过 `conf`（JSON 字符串）→ `decodeConf` → option 对象，或直接传给 `designerForm.create(rule, option)`。

### 8.1 常用项

| 属性 | 作用 |
| --- | --- |
| `form` | 根 antd `Form` 的属性（`layout`、`labelCol`、`wrapperCol`、`labelAlign`、`size`、`requiredMark`…），见 §7.1 |
| `formData` | 初始化数据（规则里没有 `value` 时生效） |
| `onSubmit` | `(formData, api) => void` 提交回调 |
| `beforeSubmit` | 提交前钩子；返回 `false` 或 reject 的 Promise 可拦截 |
| `mounted` | `(api) => void` 渲染完成 |
| `reload` | `(api) => void` 调用 `api.reload()` 后 |
| `onValidateFail` | 校验失败（也可监听 `validate-fail` 事件） |
| `global` | 按组件类型设置默认 props / `col` |
| `injectEvent` | 全局开启或定制事件注入 |
| `preview` | 预览/只读模式 |
| `validateOnSubmit` | 提交前是否自动校验，默认 `true` |
| `ignoreHiddenFields` | 提交是否忽略 `hidden` 字段 |
| `appendValue` / `forceCoverValue` | 与 `modelValue` / `formData` 的合并策略 |
| `submitBtn` / `resetBtn` | 内置按钮配置，`show: false` 隐藏；默认 `submitBtn.show = true`、`resetBtn.show = false` |
| `row` | 外层 antd `Row` 的属性（`gutter` 等），`row.show === false` 时不包 Row |
| `beforeFetch` | 统一改 `fetch` 请求配置（加 header、token） |
| `language` | 多语言文案映射（`{{$t.key}}`） |
| `globalData` / `globalVariable` / `globalEvent` | 全局数据源 / 变量 / 事件（设计器"全局配置"面板写入） |

### 8.2 提交时忽略字段

- `ignoreHiddenFields: true`：提交时忽略所有 `hidden` 字段。
- `rule.ignore: true`：无论显隐，提交都忽略该字段。
- `rule.ignore: 'hidden'`：仅隐藏时忽略。

```ts
const rule = { type: 'input', field: 'temporaryField', hidden: true, ignore: 'hidden' };
```

`api.formData()` 会按这些规则过滤；需要完整数据用 `api.formData(true)`。

### 8.3 `option.global`（统一默认 props / 布局）

```ts
const option = {
  global: {
    // '*' 对所有组件生效
    '*': { props: { disabled: false }, col: { span: 12 } },
    // 只对某一类组件生效
    input: { props: { allowClear: true } },
    upload: {
      props: {
        onError: () => alert('上传失败'),
        onSuccess: (file: any) => { file.url = file.response?.url; },
      },
    },
  },
};
```

优先级：`rule.props` > `option.global[type]` > `option.global['*']`。

### 8.4 内置按钮：`submitBtn` / `resetBtn`

```ts
const option = {
  submitBtn: { show: true, innerText: '保存草稿', type: 'primary', click: (api: any) => api.submit() },
  resetBtn: { show: true, innerText: '清空', type: 'default', click: (api: any) => api.resetFields() },
};
```

- 除 `innerText` / `click` / `show` / `col` 外的键会**透传给 antd `Button`**（`type`、`danger`、`size`、`disabled`、`loading`、`ghost`…）。
- 自定义 `click` 时**不会**自动提交/重置，需要自己调 `api.submit()` / `api.resetFields()`。
- 页面上通常直接关掉内置按钮（`submitBtn: false, resetBtn: false`），用 antd `Button` 自己控制交互与 loading。

### 8.5 `language` 多语言

```ts
const option = {
  language: {
    'zh-cn': { A1: '商品名称' },
    en: { A1: 'Goods name' },
  },
};
const rules = [{ type: 'input', field: 'name', title: '{{$t.A1}}', $required: '{{$t.A1}}' }];
```

`title` / `info` / `validate.message` / `$required` 支持 `{{$t.key}}`；语言包也可用 `defaultLanguage`，切换语言通过 `extraProps` 的 `locale` 或 `t` 函数。

---

## 9. Rule 结构与常用键

单条规则描述一个表单项或容器；多条组成 `Rule[]`（也就是 `fields` 解码后的数组）。

```ts
type Rule = {
  type: string;                 // 物料名：input / select / datePicker / row / group / upload …
  field?: string;               // 数据字段名（提交的 key）
  name?: string;                // 具名引用（getRefRule / getApi）
  title?: string | object;      // 标签文案或渲染型标题
  info?: string | object;       // 标签旁的帮助/提示（默认 Popover）
  value?: any;                  // 默认值
  props?: Record<string, any>;  // 透传给 antd 组件
  on?: Record<string, Function | Function[]>;
  hook?: Record<string, Function | Function[]>;
  validate?: object[];
  $required?: boolean | string | object;  // 必填（不是 required）
  options?: any[];              // select/radio/checkbox 的选项
  optionsTo?: string;           // 选项写入的目标属性，默认 'props.options'
  hidden?: boolean;             // 不渲染
  display?: boolean;            // 渲染但不可见
  ignore?: boolean | 'hidden';  // 提交忽略策略
  native?: boolean;             // 不包 Form.Item
  modelField?: string;          // 自定义受控 prop 名
  wrap?: object;                // antd Form.Item 属性
  col?: object;                 // antd Col 属性（span/offset）
  prefix?: string | Rule;       // 组件前缀（独立规则）
  suffix?: string | Rule;       // 组件后缀（独立规则）
  renderSlots?: Record<string, Function>;  // 渲染型插槽，返回 React 节点
  children?: Rule[];            // 容器子规则
  control?: any[];              // 联动
  computed?: object;            // 计算属性
  effect?: object;              // 副作用（fetch / loadData / componentValidate / required）
  link?: string[];              // 依赖哪些字段变化触发 update
  update?: (value, originRule, api, meta) => boolean | void;
  emit?: string[];              // 监听自定义组件 emit 的事件名
  emitPrefix?: string;          // 事件前缀，默认是 field
  inject?: boolean | object;    // 事件注入
  [key: string]: any;           // 未知键透传
};
```

### 9.1 `title` / `info`

```ts
{ type: 'input', field: 'a', title: '名称', info: '填写全称' }
{ type: 'input', field: 'b', title: '金额', info: { info: '含税', align: 'left' } }
```

`info` 默认渲染成标签旁的问号图标 + `Popover`（`option.info.type` 可改 `tooltip`，`option.info.render` 可改 `text`/`html`）。`title.show === false` 隐藏标签；`option.form.title === false` 全局隐藏标签。

### 9.2 `wrap`（antd `Form.Item` 属性）

```ts
{ type: 'input', field: 'name', title: '名称', wrap: { labelCol: { span: 6 }, extra: '提示文案' } }
```

`wrap` 里的键**原样透传 antd `Form.Item`**：`labelCol`、`wrapperCol`、`colon`、`extra`、`validateStatus`、`help`、`className`、`style`、`labelAlign`…

- 隐藏标签：`wrap: { label: false }`？不支持——用 `title.show: false`。
- 隐藏整个表单项外壳（不包 `Form.Item`）：`rule.native: true`。
- 上游的 `wrap.labelWidth` 在本仓库**不生效**（antd 6 的 `Form.Item` 没有该属性），标签宽度统一用 `labelCol` / `form.labelCol`。

### 9.3 `col` / `row` 网格

```ts
{ type: 'input', field: 'a', title: 'A', col: { span: 12 } }
{ type: 'input', field: 'b', title: 'B', col: { span: 8, offset: 8 } }
```

- 默认 `col: { span: 24 }`（`option.col` 可改全局）。
- `option.form.layout === 'inline'` 或 `col: false` 时不包 `Col`。
- `option.row.show === false` 时不包外层 `Row`。

### 9.4 `style` / `class`

```ts
{ type: 'input', field: 'a', style: { width: 300 }, class: 'my-field' }
```

`style` 走行内样式；`class`/`className` 合并进组件 `className`。

### 9.5 `type: 'row'` / `'col'`（容器布局）

```ts
{
  type: 'row',
  children: [
    { type: 'col', props: { span: 12 }, children: [{ type: 'input', field: 'a', title: 'A' }] },
    { type: 'col', props: { span: 12 }, children: [{ type: 'input', field: 'b', title: 'B' }] },
  ],
}
```

### 9.6 `type: 'group'` / `'subForm'`（子表单）

- `group`（别名 `array`）→ `fcGroup`：可增删的多行同构子表单。
- `subForm`（别名 `object`）→ `fcSubForm`：单个嵌套表单对象。

```ts
{
  type: 'group',
  field: 'items',
  title: '明细',
  props: {
    rule: [
      { type: 'input', field: 'goods', title: '品名' },
      { type: 'inputNumber', field: 'qty', title: '数量' },
    ],
  },
}
```

取值：`api.formData().items` 是数组；子表单有自己的 api，用 `api.getSubForm('items')` 拿到后单独校验/取值。

### 9.7 其它常用

| 键 | 用途 |
| --- | --- |
| `optionsTo` | 选项写入目标，默认 `props.options`（`select`/`radio`/`checkbox`） |
| `hidden` / `display` | 不渲染 / 渲染但不可见 |
| `native` | 不包 `Form.Item`（配合 `type: 'button'`、`'span'`、`'div'` 等） |
| `cache` | 只渲染一次（缓存渲染结果） |
| `key` | 强制重挂载时换 key |

---

## 10. 联动：control / computed / update+link

三套机制各有分工，**优先顺序：`computed`（声明式）> `control`（条件触发）> `update`+`link`（命令式兜底）**。

### 10.1 `control`（控制显示/禁用/必填/追加规则）

字段：

- `handle(val) => boolean`：自定义命中判断；或 `value` + `condition` 内置比较。
- `method: 'display' | 'disabled' | 'required' | 'hidden' | 'if'`：`rule` 是 `string[]` 时，对这些字段批量施加状态。
- `rule`：
  - `string[]` → 被控制的目标字段列表；
  - `Rule[]` → 命中时插入的新规则（配合 `child` / `append` / `prepend`）。

```ts
// 命中时把 input2 设为必填
const rules = [
  {
    type: 'input',
    field: 'input1',
    title: 'input1',
    value: 'require',
    control: [{ value: 'required', condition: '==', method: 'required', rule: ['input2'] }],
  },
  { type: 'input', field: 'input2', title: 'input2', value: '' },
];
```

```ts
// 命中时追加一条规则（插到当前规则后面）
const rules = [
  {
    type: 'input',
    field: 'slot',
    title: '插槽',
    value: 'child',
    control: [
      {
        value: 'child',
        child: true,
        rule: [{ type: 'input', field: 'childField', title: '新增字段' }],
      },
    ],
  },
];
```

支持的 `condition`（`core/frame/util.ts` 的 `condition` 表）：`==`、`!=`、`>`、`>=`、`<`、`<=`、`on`、`notOn`、`in`、`notIn`、`between`、`notBetween`、`empty`、`notEmpty`、`pattern`（正则字符串，不写 `/.../`）、`beforeDay` / `afterDay` / `beforeWeek` / `afterWeek` / `beforeMonth` / `afterMonth` / `beforeYear` / `afterYear` / `beforeDate` / `afterDate`。

### 10.2 `computed`（依赖变化自动重算）

键的形式：

- `value(formData, api)`：算显示值；
- `$required(formData)`：算必填；
- `'props.xxx'(formData)`：算组件属性；
- `hidden(formData, api)`：算隐藏。

```ts
const rules = [
  { type: 'radio', field: 'radio', title: '是否必填', options: [{ label: '必填', value: '1' }, { label: '非必填', value: '2' }] },
  { type: 'input', field: 'input', title: '输入框', computed: { $required: (form: any) => form.radio === '1' } },
  {
    type: 'input',
    field: 'summary',
    title: '摘要',
    computed: {
      value: (form: any, api: any) =>
        api.getRule('radio')?.options?.find((o: any) => o.value === form.radio)?.label || '未选择',
      'props.disabled': (form: any) => !!form.radio,
    },
  },
];
```

子表单里访问父表单值：`api.top.formData()` 或 `api.top.form`。

### 10.3 `update` + `link`（命令式联动）

```ts
const rules = [
  {
    type: 'input',
    field: 'input1',
    title: '输入框1',
    update(val: string, origin: any, api: any) {
      const target = api.getRule('input2');
      target.hidden = !val;
    },
  },
  { type: 'input', field: 'input2', title: '输入框2', hidden: true },
];
```

- `update` 由引擎在初始化（`origin: 'init'`）、值变化（`'change'`）、被 `link` 字段触发（`'link'`）时调用；第 2 参是"触发源规则"，第 4 参是 `{ origin, linkField }`。
- 返回值约定：返回 `true` 会把**当前规则**设为 `hidden`，返回 `undefined` 不动。
- `link: ['a', 'b']` 让该规则在 a/b 变化时也执行一次 `update`。
- `link` + `update` 只在规则对象上有效；`fields` 从后端解码后仍然是函数（`designerForm.parseJson` 会还原 `$FN:` / `$EXEC:` / `[[FORM-CREATE-PREFIX-…]]`）。

### 10.4 三者对比

| 需求 | 首选 |
| --- | --- |
| 一个字段的显隐/禁用/必填依赖别的字段 | `computed` |
| 命中条件后控制一批字段的状态，或动态插入新字段 | `control` |
| 需要在回调里直接读写多个规则对象、调用 api | `update` + `link` |

---

## 11. 校验

### 11.1 必填：`$required`

```ts
{ type: 'input', field: 'name', title: '名称', $required: true }
{ type: 'input', field: 'name', title: '名称', $required: '请输入名称' }   // 字符串 = 自定义文案
```

**只认 `$required` 与 `effect.required`**：顶层写 `required: true` 不生效。`$required` 被转换成一条 `validate` 项（文案支持 `{{$t.key}}`），运行时也可 `api.required(true, 'name')` 动态改。

### 11.2 `validate`（`adapter: true`，form-create 引擎）

```ts
{ type: 'inputNumber', field: 'age', title: '年龄',
  validate: [{ adapter: true, required: true, min: 10, message: '年龄不能小于 10', trigger: 'blur' }] }
```

支持的判定键：`required`、`min` / `max`、`positive` / `negative` / `integer` / `number`、`len` / `minLen` / `maxLen`、`pattern`（字符串或 `RegExp`）、`email` / `url` / `ip` / `phone` / `uppercase` / `lowercase`、`equal` / `enum` / `hasKeys`、`computed`（条件组）、`validator`（自定义）、`beforeValidate`（返回 `false` 跳过）、`message` / `error`（文案，支持 `{{$t.x}}`）、`trigger`。

自定义校验：

```ts
{
  type: 'input',
  field: 'code',
  title: '编码',
  validate: [
    {
      adapter: true,
      required: true,
      validator(value: any, callback: (msg?: string) => void) {
        if (value === 'form-create') callback();
        else callback('请输入 form-create');
      },
    },
  ],
}
```

`validator` 里可用 `this.api`（引擎会把 `{ api, rule, field, id }` 绑到 `this`），所以要跨字段校验时可直接 `this.api.getValue('other')`；**必须调用 `callback()` 结束**。

### 11.3 `validate`（不带 `adapter`，antd 原生 rules）

```ts
{ type: 'input', field: 'email', title: '邮箱', validate: [{ required: true, message: '必填' }, { type: 'email', message: '格式不对' }] }
```

这类项原样进 `Form.Item.rules`，键名按 antd（`type`、`min`、`max`、`pattern`、`validator`、`transform`…）。与 `adapter` 项混写时行为不好预测，选一种。

### 11.4 自定义组件内部校验

```ts
{ type: 'MyEditor', field: 'content', title: '正文', effect: { componentValidate: true } }
```

组件需暴露 `formCreateValidate(rule, value, callback)`（可通过 `forwardRef` + `useImperativeHandle` 或实例方法）；`effect.componentValidate` 也可写成 `{ method: 'myValidate' }` 指定方法名。

### 11.5 校验时机与状态

- `option.validateOnSubmit`（默认 `true`）：`api.submit()` 前自动校验。
- `trigger`：`blur` / `change` / `submit`（在带 `adapter` 的校验项上生效）。
- 手动控制：`api.validate()`、`api.validateField()`、`api.clearValidateState()`、`api.refreshValidate()`。
- 失败会触发 `validate-fail` / `validate-field-fail` 事件与 `option.onValidateFail`。

---

## 12. 远程数据与副作用 provider

### 12.1 `effect.fetch`

```ts
{
  type: 'select',
  field: 'product',
  title: '产品',
  effect: {
    fetch: {
      action: '/api/products',
      method: 'POST',
      to: 'options',                     // 默认 'options'，也可写 'props.options'
      data: { q: '{{$form.keyword}}' },  // 支持模板变量
      headers: { Authorization: 'Bearer {{$cookie.token}}' },
      parse: (res: any) => res.data.map((p: any) => ({ label: p.name, value: p.id })),
      onError: (e: any) => console.error(e),
    },
  },
}
```

- **必须写在 `effect` 里**（或 `$fetch`）；rule 顶层的 `fetch` 不会被读取。
- `to` 支持深路径：`'props.options'`、`'options'`、`'value'`。
- 模板变量 `{{$form.xxx}}` / `{{$cookie.token}}` / `{{$var.x}}` 会先替换，再交给 `beforeFetch`。
- 请求结果变了才回填；`watch: false` 表示只加载一次。

### 12.2 `option.beforeFetch`

```ts
const option = {
  beforeFetch(config: any) {
    config.headers = { ...(config.headers || {}), 'X-Token': 'abc' };
  },
};
```

全局统一加 header / 参数；支持返回 Promise。

### 12.3 `effect.loadData`

把外部数据（`setData` / `setDataDriver` / 内置变量）注入到规则某处：

```ts
designerForm.setData('labelOptions', [{ label: '好用', value: 0 }, { label: '快速', value: 1 }]);

const rules = [
  {
    type: 'select',
    field: 'label',
    title: '标签',
    effect: { loadData: { attr: 'labelOptions', to: 'props.options' } },
  },
];
```

内置变量：`$topForm`、`$form`、`$scopeForm`、`$options`、`$cookie`、`$localStorage`、`$sessionStorage`、`$preview`、`$var.*`、`$globalData.*`。

### 12.4 自定义 effect（`designerForm.register`）

```ts
const optionEffect = {
  load({ value }: any, rule: any) {
    rule.options = [{ label: String(value), value }];
  },
};
designerForm.register('option', optionEffect);
// 规则侧：effect: { option: 'admin' }
```

内置 provider：`required`、`fetch`、`loadData`、`componentValidate`、`t`。

### 12.5 上传

`type: 'upload'` 走 `fcUpload`，常用 props：`limit`、`listType`（`picture-card` / `text` / `picture`）、`uploadText`、`modalTitle`、`previewMask`、`customRequest`。

```ts
{
  type: 'upload',
  field: 'attachment',
  title: '附件',
  value: ['https://example.com/a.pdf'],
  props: {
    limit: 3,
    listType: 'text',
    customRequest: (opt: any) => {
      // opt: { file, action, onSuccess, onError, onProgress }
      uploadToOss(opt.file).then((url) => opt.onSuccess({ url }));
    },
  },
}
```

不传 `customRequest` 时上传请求走核心 `api.fetch`（可用 `option.beforeFetch` 统一加鉴权）；成功后组件把 URL 数组写回字段值。

---

## 13. 自定义组件、事件与注入

### 13.1 注册自定义组件

```tsx
// MyTabs.tsx
import { forwardRef } from 'react';

export const MyTabs = forwardRef(function MyTabs(props: any, ref: any) {
  const { value, onChange, options = [], formCreateInject } = props;
  return (
    <div ref={ref}>
      {options.map((o: any) => (
        <button key={o.value} type="button" onClick={() => onChange?.(o.value)}
          data-active={value === o.value}>{o.label}</button>
      ))}
      {formCreateInject?.preview ? <span>预览模式</span> : null}
    </div>
  );
});
```

```ts
import { designerForm } from '../modules/form-create';
import { MyTabs } from './MyTabs';

designerForm.component('MyTabs', MyTabs);

const rules = [
  { type: 'MyTabs', field: 'tab', title: '页签', options: [{ label: 'A', value: 'a' }], modelField: 'value' },
];
```

- 组件约定：受控 prop 默认是 `value`，回调是 `onChange`（或 `onUpdateValue`）；也可用规则上的 `modelField` 换成别的 prop。
- `formCreateInject` 会作为 prop 注入：`{ api, form, rule, field, options, children, preview, input, id, t, slots(), subForm(), getSubForm(), getWrap(), updateValue(data) }`。
  - `api` 是表单实例，`form` 是工厂的 `create`（可在组件里再挂子表单），`updateValue(data)` 用于把值写回字段（组件不走 `onChange` 时用它）。
- 建议用 `forwardRef`：`api.el(id)` / `api.exec(id, ...)` 依赖实例句柄。
- **不要注册 `React.lazy` 组件**（渲染层没有 Suspense 包裹会抛错）；需要按需加载就把异步逻辑放进组件内部。

### 13.2 `on` 事件 + `inject`

```ts
{
  type: 'select',
  field: 'category',
  title: '分类',
  inject: true,
  on: {
    change(inject: any, val: any) {
      const target = inject.api.getRule('products');
      target.options = inject.api.getData('categoryOptions')?.[val] || [];
      inject.api.sync('products');
    },
  },
  options: [],
}
```

- `inject: true` → 回调首参是 `InjectArg`（见 §5.2）。
- 不写 `inject` 时按普通事件签名调用（参数就是组件原始事件参数）。
- `option.injectEvent: true` 可给整表统一开启注入。

### 13.3 `emit` / `emitPrefix`

```ts
{ type: 'MyTabs', field: 'tab', title: '页签', emit: ['change'], emitPrefix: 'custom' }
```

组件内部 `emit('change', v)` → 外部事件名是 `custom-change`（kebab-case）。React 侧监听：

```tsx
<FormRuntime conf={conf} fields={fields} extraProps={{ onCustomChange: (v: any) => console.log(v) }} />
```

> 事件名里的 `-` / `:` 会转成驼峰并加上 `on` 前缀：`custom-change` → `onCustomChange`、`biz:invalid` → `onBizInvalid`。自定义事件名不要用 `submit`、`change` 这类内置名。

### 13.4 `renderSlots`（渲染型插槽）

```tsx
{
  type: 'input',
  field: 'price',
  title: '价格',
  renderSlots: {
    suffix: () => <span>元</span>,
    default: (scope: any) => <span>{String(scope.model?.value)}</span>,
  },
}
```

- 值是函数，**返回 React 节点**（不再是 vnode / `h(...)`）。
- 键名对应组件支持的插槽区域；不是所有 antd 组件都有插槽，能用 `props.prefix` / `props.suffix` 时优先用 props。

### 13.5 `renderers`（整块替换某类型/字段的渲染）

```tsx
<FormRuntime
  conf={conf}
  fields={fields}
  extraProps={{
    renderers: {
      'type-rate': (inject: any) => <span>{inject.model?.value} 星</span>,
      'field-priority': (inject: any) => <b>{inject.model?.value}</b>,
    },
  }}
/>
```

键名规则：`type-<type>` / `field-<field>`（下划线分隔的字段名用 kebab-case 也认）。

### 13.6 `prefix` / `suffix`（规则级前后缀）

```ts
{ type: 'input', field: 'price', title: '价格', prefix: '¥', suffix: { type: 'span', children: ['元'] } }
```

`prefix` / `suffix` 可以是字符串或**一条规则**，渲染在组件两侧（与 antd 的 `props.prefix` 不是同一套东西，二者可以并用）。

### 13.7 `hook`（规则生命周期）

```ts
const rule = {
  type: 'input',
  field: 'username',
  hook: {
    value(evt: any) { console.log('value 变化', evt.value); },
    mounted(evt: any) { console.log('已挂载', evt.rule.field); },
    deleted(evt: any) { console.log('已移除', evt.rule.field); },
  },
};
```

---

## 14. 序列化与保存回显

### 14.1 为什么不能直接 `JSON.parse`

规则/option 里可能有**函数**（`on` / `validate.validator` / `control.handle` / `computed.*` / `update` / `beforeSubmit`），直接 `JSON.parse` 会得到字符串，运行期静默失效。核心的 `toJson` / `parseJson` 会做函数编解码（`[[FORM-CREATE-PREFIX-…]]`、`$FN:`、`$FNX:`、`$EXEC:`、`$GLOBAL:`）。

### 14.2 推荐用法

```ts
import { designerForm, encodeConf, encodeFields, decodeConf, decodeFields, buildFormData, parseFormData } from '../modules/form-create';

// 落库（设计器导出或运行时导出）
const conf = encodeConf(option);            // string
const fields = encodeFields(rule);          // string[]
const payload = buildFormData(rule, option); // { conf, fields }

// 回显
const option2 = decodeConf(payload.conf);
const rule2 = decodeFields(payload.fields);

// 内存里的规则/option（需要保留函数语义时）
const rules = designerForm.parseJson(fieldsJson);   // 单个 JSON 字符串
const fn = designerForm.parseFn('$FN:(a,b)=>a+b');  // 函数字符串 → Function
const json = designerForm.toJson(rules);
```

> `parseFn` **不是** index 的顶格导出，用 `designerForm.parseFn`；`parseJson` / `toJson` 既可以 `import { parseJson, toJson }`，也可以走 `designerForm`。

### 14.3 与「直接 JSON」的区别

| 方式 | 说明 |
| --- | --- |
| `JSON.parse` / `JSON.stringify` | 丢失函数与 `$FN:` 等约定，回显后联动/校验失效 |
| `decodeConf` / `decodeFields` | 契约口径（`conf` + 每个 rule 一个字符串），内置函数恢复 |
| `designerForm.parseJson` / `toJson` | 单一 JSON 值的通用编解码（规则数组、option 都能用） |
| `designerForm.parseFn` | 只把"函数字符串"还原成函数 |

### 14.4 保存与回显的完整闭环

```tsx
// 保存
const data = api.formData();
await formDesignerApi.saveFormData(formId, { schemaVersion: version, data });

// 回显（版本快照不可变，历史单据永远按当时的字段定义展示）
const version = await formDesignerApi.getVersion(formId, row.schemaVersion);
const form = await formDesignerApi.getForm(formId);
<FormRuntime conf={form.conf} fields={form.fields} value={row.data} disabled />
```

后端契约：`conf: string`、`fields: string[]`、数据行带 `schemaVersion`；表单接口前缀 `/api/v1/form-designer`（模块内 `formDesignerApi` 已封装，含 `listForms` / `getForm` / `createForm` / `updateForm` / `deleteForm` / `publishForm` / `listVersions` / `getVersion` / `saveFormData` / `getFormData` / `listFlowDefs` / `startFlowInstance`）。

### 14.5 弹窗里复用规则

- 复用前先 `designerForm.copyRules(rules)`（深拷贝），避免多个表单实例共享同一规则对象导致互相污染。
- 同一页面多次打开弹窗：卸载时 `fapi.__unmount()`，或给 `FormRuntime` 换 `key` 强制重建。

---

## 15. 与 FcDesigner 的边界

| 场景 | 使用技能 |
| --- | --- |
| `<FormRuntime>` / `designerForm.create` 的渲染、rule、option、api | **FormCreate使用助手**（本文档） |
| `FcDesigner` / `FcDesignerRef`（`setRule` / `getJson` / `openPreview` / `addComponent`） | **FcDesigner使用助手** |
| 把模块接进工程（依赖、样式、白屏、构建） | **FormCreate安装助手** |
| 改 `web/src/modules/form-create` 源码 | **FcDesigner二开助手** |

设计器导出的 `conf` / `fields` 就是本文档 §3 的契约，两边共用 `antd/conf.ts` 的编解码函数。

---

## 16. 常见坑与排错

### 16.1 「渲染出来是空白」

1. `conf` / `fields` 是不是**字符串**？对象也能传，但混用（`fields` 里既有对象又有字符串）时逐项容错、非法项被跳过——用 `buildRuntimeProps` 的 `invalidCount` 自查。
2. 命令式渲染时 `option.el` 是否指向**已经在 DOM 里**的节点（`ref.current` 为 `null` 时挂到 `document.body`，表现为"表单跑到页面底部"）。
3. 是否需要延后一帧：`setTimeout(() => create(...), 0)`。
4. 上次的 root 没卸载（宿主 `innerHTML` 没清空）→ 表现为重复表单或残留字段。

### 16.2 「字段没渲染」

- `hidden: true`（不渲染）；`display: false`（渲染但不可见）——两者别混。
- 父级规则 `hidden` 会传染给子规则。
- `type` 拼错时组件未注册，控制台会报未知组件；可用 `designerForm.component('name')` 自查是否注册。

### 16.3 「值改了界面不动」

- 直接改 `api.getRule('x').props.xxx` 后，要 `api.sync('x')` 或 `api.refresh()` 才会重渲染。
- 改 `rule.value` 用 `api.setValue('x', v)`，别直接赋值。
- 列表类（`options` / `children`）被改成 `null` / 非数组会抛 `Invalid attempt to spread non-iterable instance`——保证是数组。

### 16.4 「校验不生效」

- 必填写成 `required: true` → 无效，改 `$required: true`。
- `validate` 项没有 `adapter: true` → 走了 antd 原生 rules，`minLen` / `len` / `phone` 这些键 antd 不认识。
- 自定义 `validator` 没调 `callback()` → 表单永远 pending。
- 字段在 `hidden` 状态时可能被跳过校验：需要"隐藏字段也校验"时用 `display: false` 或 `ignore` 之外的手段。

### 16.5 「日期/上传取值不对」

- 日期：值是 dayjs 对象；提交前自己 `format`。
- 上传：值是 URL 数组（`limit: 1` 时是单值）；后端返回 `{ name, url }` 结构时需要 `parse`/`onSuccess` 映射。
- `Switch`：值是布尔；`Transfer`：值是 key 数组（`targetKeys`）。

### 16.6 「FormRuntime 的 props 不生效」

`preview` / `name` / `locale` / `t` / `renderers` / `index` / `driver` / `subForm` / `extendOption` / 各类 `onXxx` 事件**都必须放进 `extraProps`**。

### 16.7 「卸载后报错或内存泄漏」

- 命令式渲染必须调 `fapi.__unmount()`（否则 React root 常驻）。
- `api.on(...)` / `api.bus.$on(...)` 注册的监听在卸载前 `off` 掉。
- `effect.fetch` 的请求会随表单卸载清理（`watchLoadData` 的 unwatch），自己写的 `fetch` 要带 `AbortSignal`。

### 16.8 控制台告警对照

| 告警 | 原因 | 处理 |
| --- | --- | --- |
| 未知 DOM 属性（`labelWidth`、`onUpdateValue`、`show`、`class`…） | 把上游（Vue 版）风格的键透传给了 antd/DOM | 移植层已清洗大部分；自定义组件里自己过滤 |
| `destroyOnClose is deprecated` | 用了旧属性名 | 改 `destroyOnHidden` |
| `bordered is deprecated` | Input/Select 旧属性 | 改 `variant` |
| `labelAlign` 取值告警 | 传了 `left`/`right` 给原生 antd `Form`（不走移植层） | 用 `start`/`end`，或通过 `option.form.labelAlign` |
| `findDOMNode is deprecated` / ref 告警 | 给非 `forwardRef` 组件传了 `ref` | 自定义组件用 `forwardRef` 包裹 |

---

## 17. 参考文件

| 文件 | 内容 |
| --- | --- |
| `references/types.md` | `FormRuntimeProps`、`Fapi`、`Rule`、`Option` 的 TypeScript 口径 |
| `references/ui-antd6-react.md` | antd 6 组件映射、props 对照、受控/事件、差异清单、样式注意点 |
| `rules/stack-ui.md` | 只有 antd 6（React）的栈口径与 `type` 映射 |
| `rules/option-overview.md` | option 速查、`global`、按钮、提交忽略 |
| `rules/data-save-parse.md` | `conf`/`fields`、编解码、`parseJson`/`toJson`/`parseFn` |
| `rules/api-overview.md` | 拿 api、事件、方法分类、`extendApi`、全局方法 |
| `rules/validate-computed-control.md` | 校验、`computed`、`control`、`hook` |
| `rules/adv-code-snippets.md` | 可直接粘贴的 TSX 片段汇编 |

> 事实来源：`web/src/modules/form-create`（`index.ts`、`runtime/`、`antd/`、`core/`、`pages/`）与 `doc/technical/form-create库移植计划.md`。两者冲突时以代码与测试为准，并回写本文档。
