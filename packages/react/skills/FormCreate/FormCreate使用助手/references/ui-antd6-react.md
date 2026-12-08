# antd 6 组件对照（React 运行态）

本文件是 `rules/stack-ui.md` 的详版：把 `rule.type` / `rule.props` / `rule.on` 与 antd 6 的真实组件、props、受控方式对齐，并列出与上游 antd 侧适配包（Vue 版）的差异。

事实来源：`web/src/modules/form-create/antd/{alias,components,modelFields,config,manager}.ts`、`antd/parsers/*`、`antd/components/*`，以及 `web/node_modules/antd@6.7.2` 的类型声明。

---

## 1. `rule.type` → 组件注册名 → antd 组件

运行态先查别名表（`alias.ts`），再取注册表（`components.ts`）里的 React 组件：

| `type` | 别名 | 注册名 | antd 组件 |
| --- | --- | --- | --- |
| `input` | `input` | `aInput` | `Input` |
| `textarea` | `textarea` | `aTextarea` | `Input.TextArea` |
| `search` | `search` | `aInputSearch` | `Input.Search` |
| `inputPassword` | `inputPassword` | `aInputPassword` | `Input.Password` |
| `inputNumber` | `inputNumber` | `aInputNumber` | `InputNumber` |
| `select` | `select` | `aSelect` | `Select` |
| `checkbox` | `checkbox` | `aCheckboxGroup` | `Checkbox.Group` |
| `radio` | `radio` | `aRadioGroup` | `Radio.Group` |
| `switch` | `switch` | `aSwitch` | `Switch` |
| `slider` | `slider` | `aSlider` | `Slider` |
| `rate` | `rate` | `aRate` | `Rate` |
| `cascader` | `cascader` | `aCascader` | `Cascader` |
| `datePicker` | `datePicker` | `aDatePicker` | `DatePicker` |
| `rangePicker` | `rangePicker` | `aRangePicker` | `DatePicker.RangePicker` |
| `timePicker` | `timePicker` | `aTimePicker` | `TimePicker` |
| `timeRangePicker` | `timeRangePicker` | `aTimeRangePicker` | `TimePicker.RangePicker` |
| `treeSelect` | `treeSelect` | `aTreeSelect` | `TreeSelect` |
| `tree` | `tree` | `aTree` | `Tree` |
| `transfer` | `transfer` | `aTransfer` | `Transfer` |
| `mentions` | `mentions` | `aMentions` | `Mentions` |
| `autoComplete` | `autoComplete` | `aAutoComplete` | `AutoComplete` |
| `upload` | `upload` | `fcUpload` | 自定义（内部用 `Upload`） |
| `frame` | `frame` | `fcFrame` | 自定义（iframe 选择器） |
| `group` / `array` | `group` / `array` | `fcGroup` | 自定义（多行子表单） |
| `subForm` / `object` | `subForm` / `object` | `fcSubForm` | 自定义（嵌套表单） |
| `button` | `button` | `aButton` | `Button`（按钮组 `aButtonGroup` → `Space`） |
| `icon` | `icon` | `aIcon` | 问号图标组件 |
| `tooltip` / `popover` | 同名 | `aTooltip` / `aPopover` | `Tooltip` / `Popover` |
| `row` / `col` | 同名 | `aRow` / `aCol`（设计器布局容器写 `fcRow`） | `Row` / `Col` |
| `form` / `formItem` | 同名 | `aForm` / `aFormItem` | `Form` / `Form.Item` |

容器/展示类**没有别名**，`type` 必须写注册名（设计器产出的就是这个）：

| `type` | antd 组件 |
| --- | --- |
| `aAlert` / `aCard` / `aTag` / `aImage` | `Alert` / `Card` / `Tag` / `Image` |
| `aCollapse` + `aCollapsePanel` | `Collapse` + `Collapse.Panel` |
| `aTabs` + `aTabPane` | `Tabs` + `Tabs.TabPane` |
| `aDivider` / `aSpace` | `Divider` / `Space` |
| `html` | 原始 HTML（html parser，`dangerouslySetInnerHTML`） |
| `div` / `span` 等原生标签 | 直接渲染原生元素 |

设计器注册的业务组件（运行态同栈可渲染，`type` 大小写不敏感，`fcRow` → 注册名 `FcRow`）：

| `type` | 组件 |
| --- | --- |
| `fcFormItem` | `FcFormItem`（表单项容器） |
| `fcRow` | `FcRow`（栅格行） |
| `fcTable` | `FcTable` |
| `tableForm` / `tableFormColumn` | 表格表单 / 列 |
| `fcTitle` | 标题块 |
| `signaturePad` | 签名板 |
| `fcEditor` | **未注册运行态组件**（设计器可拖出，渲染前需 `designerForm.component('fcEditor', YourEditor)`） |

> 别名里没有的 `type` 会当作组件名直接查注册表；都不认识时报"未知组件"。注册自定义组件：`designerForm.component('X', Comp)`。

---

## 2. 受控方式

React 侧统一走"受控 prop + `onChange`"：antd `Form.Item` 用 `name={ctx.id}` 接管字段值，运行态再把值同步进 form-create 的 `rule.value`。

| type | 受控 prop | 说明 |
| --- | --- | --- |
| 绝大多数 | `value` | 字符串 / 数字 / 数组，取决于组件 |
| `switch` | `checked` | 布尔 |
| `transfer` | `targetKeys` | 字符串数组 |
| `upload` | `value`（内部映射 `fileList`） | 值 = URL 字符串数组；`limit === 1` 时单值 |
| `tree` / `cascader` / `treeSelect` | `value` | 形态由组件决定（`treeCheckable`、`multiple` 等） |

自定义组件的受控 prop 名如果不是 `value`：

```ts
// 单条规则
{ type: 'MyTabs', field: 'tab', modelField: 'activeKey' }

// 全局映射
designerForm.setModelField('MyTabs', 'activeKey');
```

---

## 3. 事件（`rule.on` 的键）

`on` 的键是**组件事件名**（camelCase），运行态挂钩成 `onXxx`：

| 组件 | 常用事件 |
| --- | --- |
| `Input` / `InputNumber` | `change`、`blur`、`focus`、`pressEnter` |
| `Select` | `change`、`search`、`focus`、`blur`、`dropdownVisibleChange` |
| `DatePicker` / `TimePicker` | `change`、`openChange` |
| `Checkbox.Group` / `Radio.Group` / `Switch` | `change` |
| `Slider` / `Rate` | `change` |
| `Cascader` | `change`、`dropdownVisibleChange` |
| `TreeSelect` / `Tree` | `change`、`select`、`check`、`expand` |
| `Transfer` | `change`、`selectChange` |
| `Upload`（`fcUpload`） | `change`、`remove`、`preview` |
| `Button` | `click` |

`inject: true` 时回调首参变成注入上下文（`{ api, self, rule, option, args, ... }`）；不开注入时首参就是组件原始事件参数。

---

## 4. 与上游 antd 侧适配包（Vue 版）的差异

| 项 | 上游（Vue 版） | 本仓库（React 版） |
| --- | --- | --- |
| 双向绑定 | 组件的 `update:value` / `modelValue` 事件 | 受控 prop + `onChange`；`onUpdate*` 系列回调会被清洗掉 |
| 组件实例 | 上游（Vue 版）的组件实例（`vm`） | React 实例 / DOM（`forwardRef`；`api.el(id)` 拿到 ref 或 DOM） |
| `formEl()` | 表单组件实例 | antd `Form` 实例（`Form.useForm()` 返回） |
| `wrapEl(id)` | 表单项组件实例 | `Form.Item` 对应的 DOM/实例 |
| 插槽 | 具名插槽 + `slots()` | `renderSlots` 返回 React 节点；整块替换用 `renderers` |
| 校验 | 适配器的 `validate` 包装 | 带 `adapter: true` 走 form-create 引擎；不带走 antd `Form.Item.rules` |
| `labelAlign` | `left` / `right` | antd 6 取值改为 `start` / `end`（`option.form.labelAlign` 会自动转换） |
| `option.form.labelWidth` | 生效（部分适配包） | **被剥离**，改用 `labelCol.style.width` |
| `option.form.hideRequiredMark` | 生效 | **被剥离**，改用 `requiredMark: false` |
| 日期值 | 字符串/时间戳，按 `valueFormat` 序列化 | **dayjs 对象**（antd 6 直接受控） |
| 上传受控 | `fileList` | `fileList`（`fcUpload` 内部转换，`rule.value` 仍是 URL 数组） |
| 指令/插件 | 组件注册 + 插件安装 | 无插件机制：工厂 `use(fn)` / `install(option)` 只做配置合并 |
| `renderSlots` 返回值 | VNode / `h(...)` | **React 节点（JSX）** |

---

## 5. 常见 props 对照表

| 需求 | 上游写法 | antd 6 写法 |
| --- | --- | --- |
| 输入框边框 | `bordered={false}` | `variant="borderless"`（`outlined` / `filled` / `borderless`） |
| 输入框图标 | `addonAfter` 塞图标 | `suffix` / `prefix`（`ReactNode`） |
| 输入框附加文本 | `addonAfter="元"` | 仍可 `addonAfter="元"`（或 `suffix="元"`） |
| 清空按钮 | `allowClear` | 不变 |
| 字数统计 | `showCount` + `maxlength` | `showCount` + `maxLength`（antd/React 的大小写是 `maxLength`；设计器产出的 `maxlength` 会触发"Invalid DOM property"告警） |
| 下拉搜索 | `showSearch` + `optionFilterProp` + `filterOption` | `showSearch={{ optionFilterProp: 'label', filterOption: false }}` |
| 下拉弹层类名 | `dropdownClassName` / `popupClassName` | `classNames={{ popup: { root: '...' } }}` |
| 下拉宽度 | `dropdownMatchSelectWidth` | `popupMatchSelectWidth` |
| 多选 | `mode="multiple"` | 不变（`props.mode: 'multiple' \| 'tags'`） |
| 日期格式 | `format` / `valueFormat` | `format`（显示）；`valueFormat` 是上游遗留键，运行态不改变组件行为 |
| 日期范围 | 两个 picker | `rangePicker`（`value` 是 `[dayjs, dayjs]`） |
| 数字精度 | `precision` | 不变 |
| 树选择数据 | `treeData` / `options` | `treeData`（`TreeSelect`），`options`（`Cascader`/`Select`） |
| 开关文案 | `checkedChildren` / `unCheckedChildren` | 不变 |
| 穿梭框数据 | `dataSource` + `targetKeys` | 不变（受控 prop 是 `targetKeys`） |
| 弹层显隐 | `visible` | `open` |
| 关闭销毁 | `destroyOnClose` | `destroyOnHidden` |
| 遮罩可关闭 | `maskClosable` | `mask={{ closable: true }}` |

---

## 6. 表单壳与表单项

- 根节点是 antd `Form`（`AntdFormShell`）：`option.form` 里的键透传给它，`initialValues` 取每个字段的 `rule.value`，`onValuesChange` 回写规则值。
- 每个输入字段外面包 `Form.Item`（`name = ctx.id`，`rules = ctx.prop.validate`），`rule.wrap` 与 `rule.customProps`（`formItemProps`）都会透传给 `Form.Item`。
- `rule.col` 包 `Col`、`option.row` 包 `Row`；`layout: 'inline'` 或 `col: false` 时不包。
- 底部按钮是 `Form.Item` + `Button`（`fc-form-footer`）；`submitBtn.click` / `resetBtn.click` 可直接接管。

---

## 7. 值类型速查

| 组件 | `rule.value` 形态 |
| --- | --- |
| `input` / `textarea` / `inputPassword` / `search` | `string` |
| `inputNumber` / `slider` / `rate` | `number` |
| `switch` | `boolean` |
| `select`（单选） | 标量（`string` / `number`） |
| `select`（`mode: 'multiple' \| 'tags'`） | 数组 |
| `checkbox` | 数组 |
| `radio` | 标量 |
| `cascader` | 路径数组 |
| `datePicker` / `timePicker` | dayjs 对象 |
| `rangePicker` / `timeRangePicker` | `[dayjs, dayjs]` |
| `treeSelect`（单选 / 多选） | 标量 / 数组 |
| `tree`（`checkable`） | 数组 |
| `transfer` | 数组（`targetKeys`） |
| `upload`（`limit !== 1`） | URL 字符串数组 |
| `upload`（`limit === 1`） | 单个 URL 字符串 |

提交前按后端需要转换：

```ts
const raw = fapi.formData();
const data = {
  ...raw,
  birthday: raw.birthday?.format('YYYY-MM-DD'),
  period: Array.isArray(raw.period) ? raw.period.map((d: any) => d.format('YYYY-MM-DD')) : raw.period,
};
```

---

## 8. 样式注意点

- 类名：`form-create`（根）、`fc-form-item`、`fc-form-col`、`fc-form-row`、`fc-form-footer`、`fc-submit-btn`、`fc-reset-btn`、`_fc-upload`。
- 主题走 antd `ConfigProvider`（token）；不要在表单里写覆盖 antd 变量的 CSS。
- `option.globalClass` / `option.style` 会生成一个 `<style>` 节点；`option.style` 是**原始 CSS 文本**。
- `rule.style` 是行内样式对象；`rule.class` / `className` 合并进组件的 `className`。
- 上传组件外层带 `_fc-upload` 类，上传列表的样式按 antd `Upload` 的 `listType` 走。
- 只读/预览态根节点会多一个 `is-preview` 类。

---

## 9. 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 控制台警告"未知 DOM 属性 `onUpdateValue` / `show` / `class`" | 把上游回调/壳层键透了进去 | 适配层已清洗 `onUpdate*` 与 `class`；自定义组件里自己过滤 |
| `destroyOnClose is deprecated` | 旧属性名 | `destroyOnHidden` |
| `bordered is deprecated` | 旧属性名 | `variant` |
| `labelAlign` 取值警告 | 直接给 antd `Form` 传了 `left`/`right` | 用 `start`/`end`，或通过 `option.form.labelAlign`（移植层会转） |
| DatePicker 报"value 不是有效日期" | 传了字符串/时间戳 | `dayjs(str)` |
| Switch 值不同步 | 规则值不是布尔 | 保证 `true/false`，或在 `computed` 里转换 |
| 上传提交后拿不到 URL | 后端返回结构没映射 | `props.onSuccess` 里写 `file.url = res.url`，或用 `customRequest` 自己 `onSuccess` |
| 下拉远程搜索无效 | 只配了 `action` 没配搜索触发 | `effect.fetch` + `on.search` 里改 `props`/重新 `api.refresh()`，或 `props.showSearch.onSearch` + `effect.fetch` 的模板变量 |
| `findDOMNode` / ref 警告 | 给非 `forwardRef` 组件传了 `ref` | 自定义组件用 `forwardRef` 包裹 |
