# api 获取、事件与方法速查（api）

运行态实例叫 `fapi`（文档里也写作 `api`）。它由 form-create 工厂给出，挂了 60+ 个方法，覆盖取值/改值/显隐/校验/结构/远程/事件。

---

## 1. 四种拿法

| 方式 | 写法 | 时机 |
| --- | --- | --- |
| 组件回调 | `<FormRuntime onReady={(api) => (apiRef.current = api)} />` | 首次渲染完成，回调一次 |
| 工厂返回值 | `const fapi = designerForm.create(rule, option)` | 同步返回，立即可用 |
| 具名注册 | `extraProps={{ name: 'goodsForm' }}` 后 `designerForm.getApi('goodsForm')` | 跨组件共享同一实例 |
| 事件注入 | 规则上 `inject: true`，回调首参 `inject` | 事件 / 校验 / hook 内部 |

```tsx
import { useRef } from 'react';
import { FormRuntime } from '../modules/form-create';

export function Demo({ conf, fields }: any) {
  const apiRef = useRef<any>(null);
  return (
    <>
      <FormRuntime conf={conf} fields={fields} onReady={(api) => { apiRef.current = api; }} />
      <button type="button" onClick={() => console.log(apiRef.current?.formData())}>取值</button>
    </>
  );
}
```

---

## 2. 注入参数（`inject: true`）

```ts
type InjectArg = {
  $f: Fapi;        // 与 api 相同
  api: Fapi;
  rule: Rule[];    // 当前表单的规则数组
  self: Rule;      // 触发事件的这条规则
  option: Option;
  inject: any;     // inject 位置上的配置值
  args: any[];     // 组件事件原始参数
};
```

```ts
const rule = {
  type: 'input',
  field: 'kw',
  title: '关键词',
  inject: true,
  on: {
    pressEnter(inject: any) {
      inject.api.setValue('remark', `搜索：${inject.api.getValue('kw')}`);
    },
  },
};
```

自定义组件里用 `props.formCreateInject`：`{ api, form, rule, field, options, children, preview, input, id, t, slots(), subForm(), getSubForm(), getWrap(), updateValue(data) }`。

---

## 3. 事件

### 3.1 表单级事件（React props）

内部事件 → props 回调名（`update:api` → `onUpdateApi`、`emit-event` → `onEmitEvent`）：

```tsx
<FormRuntime
  conf={conf}
  fields={fields}
  onChange={(field: string, value: any, rule: any, api: any) => {}}
  onSubmit={(formData: any, api: any) => {}}
  onReset={(api: any) => {}}
  extraProps={{
    onMounted: (api: any) => {},
    onCreated: (api: any) => {},
    onReload: (api: any) => {},
    onControl: (rule: any, api: any) => {},
    onValidateFail: (e: any, api: any) => {},
  }}
/>
```

| 事件 | 签名 |
| --- | --- |
| `change` | `(field, value, rule, api)` |
| `created` / `mounted` | `(api)` |
| `reload` | `(api)` |
| `submit` | `(formData, api)` |
| `remove-field` | `(field, rule, api)` |
| `remove-rule` | `(rule, api)` |
| `repeat-field` | `(rule, api)` |
| `emit-event` | `(emitName, ...args)` |
| `validate-fail` | `(e, api)` |
| `validate-field-fail` | `(e, api)` |
| `control` | `(rule, api)` |

> `FormRuntime` 只显式转发 `onChange` / `onSubmit` / `onReset`；其它事件放 `extraProps`。

### 3.2 字段级事件

规则上的 `on`（见 `rules/stack-ui.md` §4）；自定义组件抛的事件用 `emit` + `emitPrefix` 声明（`AGENTS.md` §13.3）。

### 3.3 表单自定义事件

```ts
// 规则里抛
{ type: 'button', field: 'btn', native: true, on: { click: (inject: any) => inject.api.emit('biz:invalid') } }

// 页面里监听（走组件 props；`:` / `-` 转驼峰并加 on 前缀）
<FormRuntime ... extraProps={{ onBizInvalid: () => setErr(true) }} />
```

`api.on/once/off(name, fn)` 走的是**内部事件总线**（`api.bus`），和 `api.emit` 触发的组件回调不是同一条通道；两者别混用。

---

## 4. 方法分类

### 取值 / 改值

| 方法 | 说明 |
| --- | --- |
| `api.formData()` | 全部值（过滤 `ignore` 字段） |
| `api.formData(true)` | 含被忽略字段的完整值 |
| `api.getValue(field)` | 单字段值（拷贝） |
| `api.setValue(field, value)` / `api.setValue(obj)` | 写值并同步到组件 |
| `api.coverValue(obj)` | 用新对象覆盖（多余字段进 `appendData`） |

### 校验

| 方法 | 说明 |
| --- | --- |
| `api.validate()` | `Promise`；失败 reject |
| `api.validateField(field)` | 单字段 |
| `api.validateFields(fields)` | 批量（antd 扩展） |
| `api.updateValidate(id, validate, merge?)` | 改校验规则 |
| `api.updateValidates(map, merge?)` | 批量改 |
| `api.clearValidateState(fields?)` | 清校验态 |
| `api.clearSubValidateState(fields?)` | 清子表单校验态 |
| `api.refreshValidate()` | 重新校验 |

### 结构

| 方法 | 说明 |
| --- | --- |
| `api.getRule(field)` / `api.getRenderRule(field)` | 取规则（原始 / 渲染态） |
| `api.getRefRule(name)` | 按 `name` 取 |
| `api.getParentRule(id)` | 取父级规则 |
| `api.updateRule(id, rule)` / `api.updateRules(map)` | 整体替换 |
| `api.mergeRule(id, rule)` / `api.mergeRules(map)` | 深合并 |
| `api.append(rule, after?, child?)` / `api.prepend(...)` | 插入 |
| `api.removeField(field)` / `api.removeRule(rule)` | 删除 |
| `api.reload(rules)` | 整表重载 |
| `api.refresh()` / `api.refreshOptions()` / `api.updateOptions(opt)` | 刷新 |
| `api.fields()` / `api.model()` / `api.component()` / `api.all()` | 元信息 |

### 显隐 / 禁用 / 必填

| 方法 | 说明 |
| --- | --- |
| `api.hidden(state, fields?)` | 不渲染 DOM |
| `api.display(state, fields?)` | 渲染但不可见 |
| `api.disabled(state, fields?)` | 禁用 |
| `api.required(state, fields?)` | 改 `$required` |
| `api.hiddenStatus(f)` / `api.displayStatus(f)` | 查询状态 |
| `api.changeStatus()` / `api.clearChangeStatus()` | 修改标记 |
| `api.hideForm(hide)` | 整表隐藏 |

### 提交 / 按钮

| 方法 | 说明 |
| --- | --- |
| `api.submit(success?, fail?)` | `Promise`；校验 → `beforeSubmit` → `onSubmit` → `submit` 事件 |
| `api.onSubmit(fn)` | 追加提交回调 |
| `api.submitBtnProps(props)` / `api.resetBtnProps(props)` | 改按钮配置 |
| `api.btn.loading/disabled/show` | 提交按钮状态 |
| `api.resetBtn.loading/disabled/show` | 重置按钮状态 |

### 重置 / 同步

`api.resetFields()`、`api.resetFields(['a','b'])`、`api.sync(field)`、`api.nextTick(fn)`、`api.nextRefresh(fn?)`、`api.deferSyncValue(fn, sync?)`。

### 子表单

`api.getSubForm(field)`、`api.getChildrenFormData(id)`、`api.setChildrenFormData(id, data, cover?)`；父子关系用 `api.parent` / `api.top` / `api.children` / `api.siblings` / `api.index`。

### 外部数据 / 远程

| 方法 | 说明 |
| --- | --- |
| `api.fetch(opt)` | 发请求（`action` / `method` / `data` / `headers` / `parse` / `onSuccess` / `onError` / `beforeFetch`） |
| `api.watchFetch(opt, cb, err?)` | 监听数据源变化后请求 |
| `api.setData(id, value)` / `api.getData(id, def?)` | 表单内共享数据 |
| `api.refreshData(id)` / `api.watchData(fn)` | 刷新 / 监听 |
| `api.getGlobalData(name)` | 全局数据源（异步） |
| `api.setGlobalData(name, v)` / `api.setGlobalVar(name, v)` | 写全局数据 / 变量 |
| `api.emitGlobalEvent(name, ...args)` | 触发全局事件 |

### DOM / 实例 / 事件

| 方法 | 说明 |
| --- | --- |
| `api.formEl()` | antd `Form` 实例 |
| `api.wrapEl(id)` | `Form.Item` 节点 |
| `api.el(id)` | 组件实例或 DOM |
| `api.exec(id, method, ...args)` / `api.method(id, name)` | 调组件方法 |
| `api.trigger(id, event, ...args)` | 触发组件事件 |
| `api.focus(id)` / `api.scrollTo(id, opts)` | 聚焦 / 滚动 |
| `api.emit(name, ...args)` | 触发组件 props 上的 `onXxx` |
| `api.on/once/off(name, fn)` | 内部总线监听 |
| `api.toJson(space?)` | 导出规则 |

### 多语言

`api.t(id, params?)`、`api.getLocale()`。

---

## 5. `extendApi` 扩展

```ts
import { designerForm } from '../modules/form-create';

designerForm.extendApi((api: any) => {
  api.request = (url: string, init?: RequestInit) => fetch(url, init).then((r) => r.json());
  api.notify = (msg: string) => console.log('[form]', msg);
});
```

适合统一注入请求、消息、权限判断等跨表单能力。扩展的方法是**实例方法**，在 `inject.api` / `formCreateInject.api` / `onReady(api)` 里都能用。

> 扩展注册要在创建表单**之前**执行（页面入口或模块初始化时）。

---

## 6. 工厂（`designerForm`）上的全局方法

`designerForm` 是一个已装配 antd 适配层的 form-create 工厂（既是组件类，也带静态方法）：

| 方法 | 说明 |
| --- | --- |
| `designerForm.create(rules, option?, extraProps?)` | 命令式挂载，返回 fapi |
| `designerForm.$form()` | 取渲染组件类，用于 JSX 或 `create` 内部 |
| `designerForm.factory()` | 派生一个独立工厂（设计器/预览各一份） |
| `designerForm.component(name, comp?)` | 注册/查询组件（自定义物料） |
| `designerForm.componentAlias(map)` | 批量别名 |
| `designerForm.setModelField(name, prop)` | 全局受控字段名 |
| `designerForm.register(name, provider)` | 注册副作用 provider |
| `designerForm.setFormula(name, fn)` | 注册公式 |
| `designerForm.setData(id, v)` / `getData(id, def?)` / `removeData(id)` / `refreshData(id)` / `setDataDriver(id, fn)` | 共享数据 |
| `designerForm.toJson(v)` / `parseJson(s)` / `parseFn(s)` | 序列化 |
| `designerForm.copyRule(rule)` / `copyRules(rules)` | 深拷贝 |
| `designerForm.extendApi(fn)` | 扩展实例 api |
| `designerForm.install(option)` | 合并全局默认 option（影响之后创建的表单） |
| `designerForm.getApi(name)` | 按 `name` 取实例 api |
| `designerForm.fetch(opt)` | 底层 XHR 实现 |
| `designerForm.maker` | 链式规则构造器（新表单建议直接写规则对象，更可控） |

> 页面级默认值也可以直接用 `designerForm.install({ submitBtn: { show: false } })`；它只影响**之后**创建的表单。

---

## 7. 共享数据（替代"引第三方数据集"）

本仓库不引入外部数据集包。省市/字典这类数据自己准备，用共享数据或 `effect.loadData` 注入：

```ts
import { designerForm } from '../modules/form-create';

designerForm.setData('cityOptions', {
  bj: [{ label: '东城', value: 'dc' }],
  sh: [{ label: '浦东', value: 'pd' }],
});

const rules = [
  {
    type: 'select',
    field: 'city',
    title: '城市',
    options: [{ label: '北京', value: 'bj' }, { label: '上海', value: 'sh' }],
  },
  {
    type: 'select',
    field: 'district',
    title: '区县',
    computed: {
      'props.options': (form: any, api: any) => api.getData('cityOptions')?.[form.city] || [],
    },
  },
];
```

也可以用 `designerForm.setDataDriver('$user', (key: string) => userMap[key] || [])` 注册一个按 key 返回数据的函数。

---

## 8. 排错

| 现象 | 原因 |
| --- | --- |
| `apiRef.current` 一直是 `null` | `onReady` 只在首次渲染回调；确认 `FormRuntime` 已挂载且没被条件渲染挡住 |
| `fapi.xxx is not a function` | 调了不存在的扩展方法（`extendApi` 未在创建前注册），或把 `designerForm` 当成 fapi 用 |
| `getApi('name')` 返回 `undefined` | `name` 没通过 `extraProps` 传，或表单还没挂载 |
| `inject.self` 不是当前规则 | `self` 是触发源规则；整个规则数组在 `inject.rule` |
| 事件没触发 | 事件名写成了短横线（`press-enter`）；`on` 的键用 camelCase（`pressEnter`） |
