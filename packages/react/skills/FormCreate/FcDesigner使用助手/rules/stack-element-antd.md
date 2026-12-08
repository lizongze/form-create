# UI 栈只有一种：antd 6（React）

本移植版没有「按项目切 UI 库」这回事。设计器、属性面板、预览、运行态全部只走 **antd 6**，`antd/alias.ts` 的映射表就是事实上的组件契约。

## 1. `type` → 组件映射（`antd/alias.ts`）

| 规则里的 `type` | 实际组件 |
|---|---|
| `input` / `textarea` / `inputNumber` / `inputPassword` / `search` | `aInput` / `aTextarea` / `aInputNumber` / `aInputPassword` / `aInputSearch` |
| `select` / `treeSelect` / `autoComplete` / `mentions` / `cascader` | `aSelect` / `aTreeSelect` / `aAutoComplete` / `aMentions` / `aCascader` |
| `checkbox` / `radio` / `switch` / `slider` / `rate` | `aCheckboxGroup` / `aRadioGroup` / `aSwitch` / `aSlider` / `aRate` |
| `datePicker` / `rangePicker` / `timePicker` / `timeRangePicker` | `aDatePicker` / `aRangePicker` / `aTimePicker` / `aTimeRangePicker` |
| `upload` | `fcUpload` |
| `tree` / `transfer` | `aTree` / `aTransfer` |
| `row` / `col` / `form` / `formItem` | `aRow` / `aCol` / `aForm` / `aFormItem` |
| `group` / `array` | `fcGroup` |
| `subForm` / `object` | `fcSubForm` |
| `frame` | `fcFrame` |

注意：

- 前缀（`a` / `fc`）不是装饰：`component(name)` 注册时会 `delete aliasMap[toCase(name)]`，注册裸名 `Upload` 会**删掉** `upload → fcUpload` 的别名。自定义组件请沿用 `aXxx` / `fcXxx` 命名。
- 物料 `rule()` 里的 `type` 必须是上表左列之一，或用 `addComponent` 注册过的自定义名。

## 2. antd 6 与旧 API 的差异（照抄旧代码最容易踩）

| 场景 | 旧写法 | antd 6 写法 |
|---|---|---|
| Modal 关闭即销毁 | `destroyOnClose` | **`destroyOnHidden`** |
| Input 去掉边框 | `bordered={false}` | `variant="borderless"` |
| Input 尾部图标/按钮 | （无） | `suffix={...}`（本仓库大量使用，如组件名输入框、字段 ID 输入框） |
| Dropdown 菜单 | `overlay={<Menu .../>}` | `menu={{ items }}` |
| Tabs | `<Tabs><TabPane .../></Tabs>` | `items={[{ key, label, children }]}` |
| 提示 / 确认 | 依赖外层容器的上下文钩子 | 命令式 `message.xxx()` / `Modal.confirm(...)` 仍可用；需要继承主题时用 antd `App` 上下文 |
| 全局提示组件 | 需要入口包一层容器 | 命令式 `message` / `Modal` 可直接调用 |
| 按钮类型 | `type="primary"` | 仍是 `type="primary"`（`danger` 保留） |

设计器内部已经全部按 antd 6 写：`PreviewModal` / `EventConfig` / `FetchConfig` / `FnConfig` / `FnInput` / `HtmlEditor` / `SignaturePad` / `Struct` 都用 `destroyOnHidden`；`Dropdown` 用 `menu={{ items }}`；`Tabs` 用 `items`。

## 3. 规则 `props` 直接就是 antd props

物料的 `props()` 里写的字段名会写进 `rule.props`，运行态**原样**透给 antd 组件：

```ts
// config/rule/input.ts 的面板字段
{ type: 'switch', field: 'allowClear' }      // → rule.props.allowClear  → antd Input 的 allowClear
{ type: 'switch', field: 'showCount' }       // → rule.props.showCount   → antd Input 的 showCount
{ type: 'switch', field: 'bordered' }        // → rule.props.bordered    → 已弃用，考虑改 variant
{ type: 'inputNumber', field: 'maxlength' }  // → rule.props.maxlength   → antd Input 的 maxLength（注意大小写）
```

自查方式：面板字段名 = 运行态组件 props 名。写错的表现是「面板能改、渲染没变化」。

antd 适配层还有一层 `antdCompat` 的 props 清洗（`antd/components.ts`），会把空串/`undefined` 等不该下发的值滤掉；不要依赖它来兜业务默认值。

## 4. 取值与受控

| 场景 | 写法 |
|---|---|
| 组件受控值 | `value` + `onChange` |
| 表单回显值 | `rule.modelField`（antd 侧为 `'value'`） |
| 自定义组件兼容两种绑定 | `fieldValue(props, def)` / `emitFieldValue(props, value)`（`designer/designerState`） |
| 上传返回值 | `rule.props.value` / 事件里写 `file.url` |

## 5. 样式与主题

- 设计器 CSS 随组件加载（`designer/styles.ts`），宿主只需要引 `antd/dist/reset.css`（`web/src/main.tsx` 已引）。
- 主题色通过 antd 6 的主题配置（`theme.token`，见 antd 官方文档）或 CSS 变量覆盖；**没有** `theme: 'purple'` 这种设计器级配置（`config.theme` 未消费）。
- 设计器类名前缀是 `_fc-*` / `_fd-*`，覆盖样式请加业务前缀选择器，不要改模块 CSS。

## 6. 自检

| 现象 | 原因 |
|---|---|
| 控制台警告 `destroyOnClose is deprecated` | 你抄了旧属性，换 `destroyOnHidden` |
| `bordered` 无效果 | antd 6 已弃用，换 `variant` |
| 上下文式提示不弹 | 入口没包 antd 的 `<App>` |
| 面板改了没反应 | 面板 `field` 与 antd props 名不一致（如 `maxlength` vs `maxLength`） |
| 组件渲染成未知标签 | `type` 不在 `alias.ts`、也没有 `addComponent` 注册 |

## 关联

- 消息与确认：`api-message.md`
- 物料与组件注册：`extend-menu-component.md`
- 排障：`references/faq-runtime.md`
