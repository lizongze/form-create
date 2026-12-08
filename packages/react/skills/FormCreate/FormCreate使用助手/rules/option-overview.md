# option 全局配置速查（option）

`option` 是表单级配置：怎么传给运行态、有哪些键、提交时怎么忽略字段、内置按钮怎么定制。

有两种落地形态，**内容同构**：

```ts
// A. 存储形态：conf 是 option 的 JSON 字符串
const form = await formDesignerApi.getForm(1);   // form.conf: string

// B. 内存形态：直接给 designerForm.create 传对象
const { rule, option } = parseFormData({ conf, fields });
designerForm.create(rule, { ...option, el: host, submitBtn: false });
```

> `<FormRuntime conf={...} fields={...}>` 的 option 完全来自 `conf`，页面无法再覆盖；要合并自己的默认值就改用 `designerForm.create`。

---

## 常用项

| 属性 | 作用 |
| --- | --- |
| `form` | 根 antd `Form` 的属性：`layout`、`labelCol`、`wrapperCol`、`labelAlign`、`size`、`colon`、`requiredMark`、`scrollToFirstError` |
| `formData` | 初始化数据（规则里没有 `value` 时生效） |
| `onSubmit` | `(formData, api) => void` 提交回调 |
| `beforeSubmit` | 提交前钩子；返回 `false` 或 reject 的 Promise 拦截提交 |
| `mounted` | `(api) => void` 渲染完成 |
| `reload` | `(api) => void` 调用 `api.reload()` 之后 |
| `onValidateFail` | 校验失败回调 |
| `global` | 按组件类型设置默认 props / `col` |
| `row` | 外层 antd `Row` 的属性（`gutter` 等） |
| `col` | 默认列宽（默认 `{ span: 24 }`） |
| `injectEvent` | 全局开启或定制事件注入 |
| `preview` | 预览/只读模式 |
| `validateOnSubmit` | 提交前是否自动校验，默认 `true` |
| `ignoreHiddenFields` | 提交是否忽略 `hidden` 字段 |
| `appendValue` / `forceCoverValue` | 与 `modelValue` / `formData` 的合并策略 |
| `submitBtn` / `resetBtn` | 内置按钮配置；默认 `submitBtn.show = true`、`resetBtn.show = false` |
| `beforeFetch` | 统一修改 `fetch` 请求配置（加 header、token） |
| `language` | 多语言文案映射（`{{$t.key}}`） |
| `globalData` / `globalVariable` / `globalEvent` | 全局数据源 / 变量 / 事件 |
| `globalClass` / `style` | 表单级样式（注入 `<style>` 节点） |
| `title` / `info` / `wrap` | 全局的标题、提示、表单项包裹默认值 |

**不生效的键**（antd 6 壳层会剥离）：`form.labelWidth`、`form.hideRequiredMark`、`form.validateOnRuleChange`；标签宽度用 `form.labelCol.style.width`，隐藏必填标记用 `form.requiredMark: false`。

---

## 提交时忽略字段

- `ignoreHiddenFields: true`：提交时忽略所有 `hidden: true` 的字段。
- `rule.ignore: true`：无论显隐，提交都忽略该字段。
- `rule.ignore: 'hidden'`：仅当字段处于隐藏状态时忽略。

```ts
const rule = {
  type: 'input',
  field: 'temporaryField',
  hidden: true,      // 可动态改
  ignore: 'hidden',  // 或 ignore: true
};
```

`api.formData()` 会按这些规则过滤；需要完整数据（含被忽略字段）用 `api.formData(true)`。

合并/注入行为要点：

- `injectEvent`：`true` 或对象（自定义注入的事件名与处理逻辑）。
- `appendValue`：`false` 表示"未在规则里定义的字段值"不再参与取值/回填。
- `forceCoverValue`：`true` 时规则里已有的 `value` 也会被 `formData` / `modelValue` 覆盖。
- `beforeFetch`：可返回 Promise（异步取 token 等场景）。

---

## `option.global`（统一默认 props / 布局）

```ts
const option = {
  global: {
    // '*' 对所有组件生效
    '*': {
      props: { disabled: false },
      col: { span: 12 },
    },
    // 只对某一类组件生效
    input: { props: { allowClear: true } },
    upload: {
      props: {
        onError: () => alert('上传失败'),
        onSuccess: (file: any) => {
          // 把后端返回的地址写回，保证提交/回显拿到可用 url
          file.url = file.response?.url;
          file.name = file.response?.name;
        },
      },
    },
  },
};
```

优先级：`rule.props` > `option.global[type]` > `option.global['*']`。

---

## 最小示例

```ts
const option = {
  form: {
    layout: 'horizontal',
    labelCol: { style: { width: 120 } },
    wrapperCol: { span: 24 },
    size: 'middle',
    requiredMark: true,
  },
  onSubmit(formData: any, api: any) {
    console.log(formData, api);
  },
  submitBtn: { show: true, innerText: '提交' },
  resetBtn: { show: true, innerText: '重置' },
};
```

---

## `submitBtn` / `resetBtn`（`click(api)` 回调）

```ts
const option = {
  submitBtn: {
    show: true,
    innerText: '自定义按钮',
    type: 'primary',
    click(api: any) {
      api.submit();
    },
  },
  resetBtn: {
    show: true,
    innerText: '自定义重置',
    type: 'default',
    click(api: any) {
      api.resetFields();
    },
  },
};
```

- 除 `show` / `innerText` / `click` / `col` / `width` 外的键透传给 antd `Button`（`type`、`danger`、`size`、`disabled`、`loading`、`ghost`…）。
- 自定义 `click` 后**不会**自动提交/重置，要自己调 `api.submit()` / `api.resetFields()`。
- 按钮文案缺省取 `api.t('submit')` / `api.t('reset')`（即"提交" / "重置"）。
- 页面自己控制交互时直接关掉：`submitBtn: false, resetBtn: false`，再用 antd `Button` + `apiRef.current.validate()`。

---

## 只读 / 预览

```ts
// 整表禁用（字段全 disabled）
designerForm.create(rule, option, { disabled: true });

// 预览模式（隐藏按钮、info 以文本呈现等）
designerForm.create(rule, { ...option, preview: true }, {});
```

`<FormRuntime>` 对应的写法是 `disabled` 属性与 `extraProps={{ preview: true }}`。
