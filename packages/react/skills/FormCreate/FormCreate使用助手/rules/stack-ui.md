# 栈与组件（stack：只有 antd 6 + React）

本仓库的运行态只有一种栈：**React 18 + antd 6**。`rule.props` / `rule.on` 的键名一律按 antd 6，没有第二套组件库、没有按栈切换的分支。

---

## 1. 唯一口径

| 项 | 值 |
| --- | --- |
| 框架 | React 18.3（函数组件 + hooks） |
| UI 库 | antd 6.7（`import { Input, Select } from 'antd'`） |
| 语言 | TypeScript 5.6 / TSX |
| 构建 | Vite 5 |
| 渲染器 | `web/src/modules/form-create`（`<FormRuntime>` / `designerForm.create`） |
| 路径别名 | 无 `@`，一律相对路径 |

写 rule 时**不要**引用其它组件库的组件名或 props：本仓库没有任何一层会去解析它们，写了只会变成未知 DOM 属性。

---

## 2. `rule.type` → antd 组件

`type` 是物料名，内部经 `antd/alias.ts` 映射到适配层注册的组件名（`antd/components.ts`）：

| `type` | antd 组件 | 受控 prop | 备注 |
| --- | --- | --- | --- |
| `input` | `Input` | `value` | `props.type: 'textarea'` → `Input.TextArea`，`'search'` → `Input.Search`，`'password'` → `Input.Password` |
| `textarea` | `Input.TextArea` | `value` | 多行 |
| `search` | `Input.Search` | `value` | |
| `inputPassword` | `Input.Password` | `value` | |
| `inputNumber` | `InputNumber` | `value` | |
| `select` | `Select` | `value` | `props.mode: 'multiple' \| 'tags'` |
| `checkbox` | `Checkbox.Group` | `value` | `options` 走 `props.options` |
| `radio` | `Radio.Group` | `value` | |
| `switch` | `Switch` | **`checked`** | 值是布尔 |
| `slider` | `Slider` | `value` | |
| `rate` | `Rate` | `value` | |
| `datePicker` | `DatePicker` | `value`（dayjs） | `props.picker` 可换 `month`/`week`/`year` |
| `rangePicker` | `DatePicker.RangePicker` | `value`（`[dayjs, dayjs]`） | |
| `timePicker` | `TimePicker` | `value`（dayjs） | |
| `timeRangePicker` | `TimePicker.RangePicker` | `value` | |
| `treeSelect` | `TreeSelect` | `value` | `props.treeData` |
| `tree` | `Tree` | `value` | |
| `cascader` | `Cascader` | `value` | `props.options` |
| `transfer` | `Transfer` | **`targetKeys`** | `props.dataSource` |
| `mentions` | `Mentions` | `value` | |
| `autoComplete` | `AutoComplete` | `value` | |
| `upload` | `fcUpload`（包 antd `Upload`） | `value`（URL 数组） | `props.limit === 1` 时是单值 |
| `button` | `aButton` → `Button` | — | 常配合 `native: true`、`on.click`；圆角按钮组是 `aButtonGroup` |
| `icon` | `aIcon` → 问号图标 | — | |
| `tooltip` / `popover` | `aTooltip` / `aPopover` | — | |
| `row` / `col` | `aRow` / `aCol`（设计器容器写 `fcRow`） | — | 布局容器 |
| `formItem` / `form` | `aFormItem` / `aForm` | — | 通常由 option 承担 |
| `frame` | `fcFrame` | `value` | 内嵌 iframe 选择器 |
| `group`（别名 `array`） | `fcGroup` | `value` | 多行子表单 |
| `subForm`（别名 `object`） | `fcSubForm` | `value` | 嵌套对象子表单 |

容器/展示类**没有别名**，`type` 直接写注册名（设计器产出的就是这些）：

| `type` | antd 组件 |
| --- | --- |
| `aAlert` | `Alert` |
| `aCard` | `Card` |
| `aCollapse` / `aCollapsePanel` | `Collapse` / `Collapse.Panel` |
| `aTabs` / `aTabPane` | `Tabs` / `Tabs.TabPane` |
| `aTag` / `aImage` / `aDivider` / `aSpace` | 同名 antd 组件 |
| `html` | 原始 HTML（`dangerouslySetInnerHTML`，走 html parser） |
| `div` / `span` 等原生标签 | 直接渲染原生元素（文本、占位块用） |

设计器注册的业务组件（运行态同样可渲染，`type` 大小写不敏感）：

| `type` | 组件 | 说明 |
| --- | --- | --- |
| `fcFormItem` | `FcFormItem` | 表单项容器（左标签 + 子字段） |
| `fcTable` / `tableForm` / `tableFormColumn` | 表格/表格表单 | 设计器产物 |
| `fcTitle` | 标题块 | |
| `signaturePad` | 签名板 | 值 = dataURL 字符串 |
| `fcEditor` | **未注册运行态组件** | 设计器可拖出 `type: 'fcEditor'`，渲染前需自行 `designerForm.component('fcEditor', YourEditor)`，否则是未知组件 |

> 查某个 `type` 到底对应什么：先看 `antd/alias.ts` 有没有别名，再看 `antd/components.ts` 的注册表；两者都没有就是未注册（自定义组件或缺口）。
>
> 物料名 ≠ `type`：设计器左侧的「密码框 / 日期范围 / 时间范围」产出的是 `type: 'input'`（`props.type: 'password'`）、`type: 'datePicker'`、`type: 'timePicker'`；不要按物料名写成 `password` / `dateRange` / `timeRange`。

自定义组件见 `AGENTS.md` §13.1。

---

## 3. `props` 的写法（antd 6）

```ts
{ type: 'input', field: 'name', title: '名称',
  props: { placeholder: '请输入', maxlength: 50, allowClear: true } }

{ type: 'select', field: 'city', title: '城市',
  props: { showSearch: { optionFilterProp: 'label' }, allowClear: true },
  options: [{ label: '北京', value: 'bj' }] }

{ type: 'inputNumber', field: 'qty', title: '数量',
  props: { min: 1, max: 99, precision: 0, style: { width: 160 } } }
```

要点：

- 键名就是 antd 组件 props（驼峰），不要写成短横线形式。
- **不再用** `bordered`（改 `variant`）、`destroyOnClose`（改 `destroyOnHidden`）、`visible`（改 `open`）。
- 输入框图标/按钮类内容放 `suffix` / `prefix`（`ReactNode`）；纯文本附加区才用 `addonAfter` / `addonBefore`。
- `Select` 的搜索相关 props（`optionFilterProp` / `filterOption` / `onSearch` / `searchValue`）在 antd 6 收进了 `showSearch` 对象。
- `options` 是规则级键（不是 `props.options`），运行态会自动落到 `props.options`；需要写到别处用 `optionsTo`。

---

## 4. `on` 事件（antd 6 回调名）

`on` 里的键是**组件事件名**（首字母小写的 camelCase），运行态会把它挂成 `onXxx`：

| type | 常用事件 |
| --- | --- |
| `input` / `textarea` | `change`、`blur`、`focus`、`pressEnter` |
| `inputNumber` | `change`、`blur`、`focus`、`pressEnter` |
| `select` | `change`、`search`、`focus`、`blur`、`dropdownVisibleChange` |
| `checkbox` / `radio` / `switch` | `change` |
| `datePicker` / `rangePicker` | `change`、`openChange` |
| `upload` | `change`、`remove`、`preview` |
| `transfer` | `change`、`selectChange` |
| `button` | `click` |

```ts
{ type: 'input', field: 'kw', title: '关键词', on: { pressEnter: (e: any) => console.log(e) } }
```

需要 `api` 时加 `inject: true`，回调首参变成 `InjectArg`：

```ts
{ type: 'button', field: 'btn', title: '校验', native: true, inject: true,
  on: { click: (inject: any) => inject.api.validate() } }
```

---

## 5. 样式与类名

| 位置 | 类名 |
| --- | --- |
| 表单根 | `form-create`（预览态再加 `is-preview`） |
| 表单项 | `fc-form-item` |
| 栅格列 / 行 | `fc-form-col` / `fc-form-row` |
| 底部按钮区 | `fc-form-footer` |
| 提交/重置按钮 | `fc-submit-btn` / `fc-reset-btn` |
| 上传组件容器 | `_fc-upload` |

- `rule.style` → 组件行内样式；`rule.class` / `className` → 合并后的 `className`。
- 表单整体样式可用 `option.globalClass`（类名 → 样式对象）或 `option.style`（原始 CSS 文本），运行态会注入一个 `<style>` 节点。
- 主题（颜色、圆角、字号）走 antd `ConfigProvider`，不要在表单内手写覆盖 antd 变量的 CSS。

---

## 6. 回答自检

1. 示例里的组件名、props、事件是否都是 **antd 6** 的？有没有残留 `bordered` / `destroyOnClose` / `visible`？
2. 值类型对不对？日期是 dayjs、`switch` 是布尔、`transfer` 是 key 数组、`upload` 是 URL 数组。
3. 有没有把 `$required` 写成 `required`？
4. 自定义组件是否 `designerForm.component('Name', Comp)` 注册过？是否 `forwardRef`？
5. import 路径是相对路径（无 `@` 别名），且都来自 `../modules/form-create` 或它的子目录？
