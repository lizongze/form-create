# 校验、computed 与 control（rule）

三类高频「规则级能力」：校验（`$required` / `validate` / `effect.componentValidate`）、计算（`computed`）、联动（`control`）。另有 `hook` 做生命周期副作用。

---

## 一、校验

### 1. 必填：`$required`

```ts
const rules = [
  { type: 'input', field: 'name', title: '名称', $required: true },
  { type: 'input', field: 'phone', title: '手机号', $required: '请输入手机号' },  // 字符串 = 自定义文案
];
```

- 运行态**只读 `$required` 与 `effect.required`**；顶层写 `required: true` 不生效（这是表单设计器写入的键，也是落库契约的一部分）。
- `$required` 会被转换成一条 `validate` 项，文案支持 `{{$t.key}}`。
- 运行时动态改：`api.required(true, 'phone')`；查询状态用 `api.hiddenStatus` 之外没专门的接口，直接 `api.getRule('phone').$required`。

### 2. `validate`（`adapter: true`，走移植过来的校验引擎）

```ts
const rules = [
  {
    type: 'inputNumber',
    field: 'age',
    title: '年龄',
    validate: [{ adapter: true, required: true, min: 10, message: '年龄不能小于 10', trigger: 'blur' }],
  },
];
```

支持的判定键：

| 键 | 含义 |
| --- | --- |
| `required` | 必填 |
| `min` / `max` | 数值范围 |
| `positive` / `negative` / `integer` / `number` | 数值形态 |
| `len` / `minLen` / `maxLen` | 长度（数组按元素个数） |
| `pattern` | 正则（字符串或 `RegExp`，字符串不要带 `/.../`） |
| `email` / `url` / `ip` / `phone` | 常见格式 |
| `uppercase` / `lowercase` | 大小写 |
| `equal` / `enum` / `hasKeys` | 相等 / 枚举 / 必含键 |
| `computed` | 条件组（`{ group: [...], mode: 'AND' \| 'OR' }`） |
| `validator` | 自定义函数 |
| `beforeValidate` | 校验前钩子，返回 `false` 跳过 |
| `message` / `error` | 文案（字符串或按 key 的对象，支持 `{{$t.x}}`） |
| `trigger` | `blur` / `change` / `submit` |

### 3. 自定义校验（要跨字段就读 api）

```ts
const rules = [
  { type: 'input', field: 'password', title: '密码' },
  {
    type: 'input',
    field: 'confirm',
    title: '确认密码',
    validate: [
      {
        adapter: true,
        required: true,
        validator(this: any, value: any, callback: (msg?: string) => void) {
          if (!value) return callback('请再次输入密码');
          if (value !== this.api.getValue('password')) return callback('两次输入不一致');
          callback();
        },
      },
    ],
  },
];
```

- `validator` 的 `this` 上有 `{ api, rule, field, id }`，可以直接读别的字段。
- **必须调用 `callback()`**（成功也要调），否则表单一直 pending。
- 校验失败会触发 `validate-fail` 事件与 `option.onValidateFail`。

### 4. 不带 `adapter` 的写法（交给 antd 原生 rules）

```ts
const rules = [
  {
    type: 'input',
    field: 'email',
    title: '邮箱',
    validate: [
      { required: true, message: '请输入邮箱' },
      { type: 'email', message: '邮箱格式不正确' },
    ],
  },
];
```

这类项原样进 `Form.Item.rules`，键名按 antd（`type` / `min` / `max` / `pattern` / `transform` / `validator`）。**同一个字段别混用两种口径**。

### 5. 自定义组件内部校验

```ts
const rules = [
  { type: 'MyEditor', field: 'content', title: '正文', effect: { componentValidate: true } },
];
```

组件需暴露 `formCreateValidate(rule, value, callback)`；也可写成 `effect: { componentValidate: { method: 'myValidate' } }` 指定方法名。

### 6. 页面侧：校验 + 提交（TSX）

```tsx
const submit = async () => {
  const api = apiRef.current;
  if (!api) return;
  try {
    await api.validate();                        // 失败 reject（错误对象来自 antd）
    const data = api.formData();
    await formDesignerApi.saveFormData(formId, { schemaVersion, data });
  } catch (e: any) {
    // antd 的校验错误在 e.errorFields；业务错误在 e.message
    message.error(e?.message || '请检查表单');
  }
};
```

单字段校验：`await api.validateField('phone')`；清校验态：`api.clearValidateState(['phone'])`。

### 7. 时机控制

- `option.validateOnSubmit`（默认 `true`）：`api.submit()` 前自动校验。
- 关掉自动校验后自己控制：`option.validateOnSubmit: false` + 手动 `api.validate()`。
- 提交前钩子：`option.beforeSubmit(formData, { api })`，返回 `false` 或 reject 拦截。

---

## 二、`computed`（依赖变化自动重算）

键的形式与落点（`deepSet(rule, key, value)`）：

| 键 | 写到哪里 |
| --- | --- |
| `value` | 字段值（走输入链路，会触发联动/校验） |
| `$required` | 规则上的 `$required`（等价 effect） |
| `'props.xxx'` | `rule.props.xxx` |
| `'props.options'` | `rule.props.options`（下拉选项动态算） |
| `hidden` / `display` | 规则显隐 |

### 1. 算 `props.disabled`

```ts
const rules = [
  {
    type: 'radio',
    field: 'mode',
    title: '模式',
    options: [{ label: '只读', value: 'ro' }, { label: '可编辑', value: 'rw' }],
  },
  {
    type: 'input',
    field: 'remark',
    title: '备注',
    computed: { 'props.disabled': (form: any) => form.mode === 'ro' },
  },
];
```

### 2. 算 `$required`

```ts
const rules = [
  {
    type: 'radio',
    field: 'needInvoice',
    title: '是否开票',
    options: [{ label: '是', value: 1 }, { label: '否', value: 0 }],
  },
  {
    type: 'input',
    field: 'taxNo',
    title: '税号',
    computed: { $required: (form: any) => form.needInvoice === 1 },
  },
];
```

### 3. 一次算多个键

```ts
const rules = [
  {
    type: 'input',
    field: 'summary',
    title: '摘要',
    computed: {
      value: (form: any, api: any) =>
        api.getRule('mode')?.options?.find((o: any) => o.value === form.mode)?.label || '未选择',
      'props.disabled': (form: any) => !!form.mode,
    },
  },
];
```

### 4. 动态选项（远程/字典）

```ts
const rules = [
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

### 5. 子表单里读父表单

```ts
const childRule = {
  type: 'input',
  field: 'detail',
  title: '明细',
  computed: { hidden: (form: any, api: any) => api.top.form.needDetail !== 1 },
};
```

> `computed` 的函数在**同一次渲染周期内**会重算；不要在函数里做请求（用 `effect.fetch`）。

---

## 三、`control`（联动控制：显示/禁用/必填/追加规则）

结构：

```ts
control: [
  {
    // 命中判断（二选一）
    handle: (val: any) => boolean,
    // 或者：value + condition
    value: any,
    condition?: string,

    // 命中后做什么（二选一）
    method?: 'display' | 'disabled' | 'required' | 'hidden' | 'if',
    rule: string[] | Rule[],

    // rule 是 Rule[] 时的插入位置
    child?: boolean,
    append?: string,
    prepend?: string,
  },
]
```

### 1. 命中时把目标字段设为必填

```ts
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

### 2. 命中时追加规则

```ts
const rules = [
  {
    type: 'select',
    field: 'kind',
    title: '类型',
    value: 'person',
    options: [{ label: '个人', value: 'person' }, { label: '企业', value: 'company' }],
    control: [
      {
        value: 'company',
        condition: '==',
        child: true,
        rule: [{ type: 'input', field: 'companyName', title: '企业名称', $required: true }],
      },
    ],
  },
];
```

### 3. 命中时禁用一组字段

```ts
control: [{ handle: (val: any) => val === 'locked', method: 'disabled', rule: ['a', 'b', 'c'] }]
```

### 4. `condition` 取值

`==`、`!=`、`>`、`>=`、`<`、`<=`、`on`、`notOn`、`in`、`notIn`、`between`、`notBetween`、`empty`、`notEmpty`、`pattern`（字符串正则）、`beforeDay` / `afterDay` / `beforeWeek` / `afterWeek` / `beforeMonth` / `afterMonth` / `beforeYear` / `afterYear` / `beforeDate` / `afterDate`。

```ts
control: [{ condition: 'notEmpty', value: true, method: 'if', rule: ['remark'] }]
```

> `handle` 与 `value+condition` 只用一种；`rule` 是 `string[]`（目标字段）还是 `Rule[]`（要插入的规则）决定了行为分支。

---

## 四、三者的选择

| 需求 | 用 |
| --- | --- |
| 显隐/禁用/必填依赖别的字段 | `computed` |
| 命中条件后批量改状态，或动态插入字段 | `control` |
| 回调里读写多个规则、调 api、做副作用 | `update` + `link`（见 `AGENTS.md` §10.3） |

---

## 五、`hook`（规则生命周期）

```ts
const rule = {
  type: 'input',
  field: 'username',
  hook: {
    value(evt: any) { console.log('value 变化：', evt.value); },
    mounted(evt: any) { console.log('组件已挂载：', evt.rule.field); },
    deleted(evt: any) { console.log('规则已移除：', evt.rule.field); },
  },
};
```

`hook` 适合埋点、清理、value 监听；不适合做请求（用 `effect.fetch`）。

---

## 六、自查清单

1. 必填是不是写成了 `$required`？
2. 带 `adapter: true` 了吗？不带就会走 antd 原生 rules，键名不同。
3. `validator` 是否在所有分支都调了 `callback()`？
4. `computed` 的键是不是"要写进 rule 的路径"（`value` / `$required` / `props.xxx` / `hidden`）？
5. `control` 的 `rule` 是字段名数组还是规则数组？两者语义完全不同。
6. 需要"隐藏也校验"时，用 `display: false` 而不是 `hidden: true`。
