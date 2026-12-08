# config：面板项显隐、字段管理与表单默认值

本文覆盖 `config` 里「**不改代码**就能改右栏面板行为」的那批键。

## 1. 面板字段批量隐藏 / 禁用

### 组件面板（基础 / 属性 / 样式 / 校验）

```tsx
const config = {
  hiddenItemConfig: {
    default: ['disabled'],      // 所有物料都隐藏的属性字段名
    input: ['field'],           // 只对 input 物料隐藏
  },
  disabledItemConfig: {
    default: ['info'],
    select: ['options'],
  },
};
```

- 键是**物料的 `name`**（= `_fc_drag_tag`），`default` 兜底。
- 值是该面板里字段的 `field` 名（物料 `props()` 返回的编辑器规则里的 `field`，如 `placeholder` / `maxlength` / `options`）。
- 生效路径：`state.toolActive` 里把 `permission.hiddenConfig`、`hiddenItemConfig.default`、`hiddenItemConfig[物料名]` 合并成 `hiddenField`，再用 `api.hidden(true, hiddenField)` 下发给面板表单。因此它和 `componentPermission` 的 `hiddenConfig` 是同一套机制。

### 表单面板（表单级配置）

```tsx
const config = {
  hiddenFormConfig: ['_submitBtn>show', '_resetBtn>show', 'hideRequiredMark'],
  disabledFormConfig: ['class'],
};
```

- 由 `state.formMounted()` 在表单面板挂载后统一 `api.hidden(true, config.hiddenFormConfig)` / `api.disabled(true, ...)`。
- 字段名取自 `designer/config/base/form.ts`：`formCreateFormName`、`class`、`layout`、`labelAlign`、`labelWrap`、`size`、`colon`、`>form>labelCol>style>width`、`hideRequiredMark`、`scrollToFirstError`、`_submitBtn>show`、`_resetBtn>show`、`event` 等。

## 2. 面板区块顺序（`configFormOrder`）

```tsx
const config = {
  configFormOrder: ['base', 'props', 'style', 'event', 'validate'],
};
```

- 只接受这五个名字：`base`、`props`、`style`、`event`、`validate`（`configFormOrderStyle()` 会把未知项过滤掉，缺项按默认顺序补齐）。
- 实现方式是把结果拼成 CSS 的 `grid-template-areas` 字符串，右栏是 CSS Grid 布局——所以**不是**重排数组就能随时改，改的是挂载时的 `config`。
- 想整块去掉某个区块，用 `showBaseForm` / `showPropsForm` / `showStyleForm` / `showEventForm` / `showValidateForm`，不要靠删 `configFormOrder` 项。

## 3. 表单默认配置（`formOptions`）

```tsx
const config = {
  formOptions: {
    form: {
      layout: 'vertical',
      labelCol: { style: { width: '100px' } },
      wrapperCol: { span: 24 },
    },
    submitBtn: { show: false },
    resetBtn: { show: false },
  },
};
```

- 作用时间：`setOption()` 时与传入的 option 合并，**传入值优先**。
- 默认值在 `getConfigDefault('formOptions')`：`layout:'horizontal'`、`labelAlign:'right'`、`size:'middle'`、`colon:false`、`labelCol.style.width:'125px'`、`wrapperCol.span:24`。
- 只影响**表单级**默认项；不改历史 `fields` 里的规则。
- 页面里想改标签宽度，最省事的两条：`config.formOptions.form.labelCol`（所有新表单）或 `ref.setOption({ form: {...} })`（当前这一次）。

## 4. 字段 ID 管理（`fieldReadonly` / `fieldList` / `relationField`）

```tsx
const config = {
  fieldReadonly: false,     // 允许手改字段 ID（默认只读）
  relationField: true,      // 子表单字段跟随父字段
  fieldLeafSelectable: true,// 子表单可选末级字段
  checkFieldUnique: true,   // 字段 ID 查重（默认开启）
  fieldList: [
    {
      value: 'goods',
      label: '商品表',
      children: [
        { value: 'goods_name', label: '商品名称', update: { required: true, title: '商品名称' } },
        { value: 'goods_cate', label: '商品分类' },
      ],
    },
  ],
};
```

| 键 | 默认 | 读取位置 | 备注 |
|---|---|---|---|
| `fieldReadonly` | **只读**（`getConfig('fieldReadonly') !== false`） | `state.fieldReadonly` → 字段控件 | 要可编辑必须显式 `false`（真实页面即如此） |
| `checkFieldUnique` | `true` | `getConfig('checkFieldUnique')` → 字段控件 | 关闭后允许重名字段 |
| `fieldList` | 无 | 字段控件里的字段候选树 | ⚠️ 见下 |
| `relationField` | `true` | 字段控件 | ⚠️ 见下 |
| `fieldLeafSelectable` | `true` | 字段控件 | ⚠️ 见下 |

> ⚠️ **用前实测**：字段控件（`designer/components/FieldInput.tsx`）跑在属性面板的独立 React 根里（`designerForm.create()` 挂载），读不到设计器上下文；它取候选树用的是 `useDesigner().props.config.fieldList` 这一路径。如果你的页面依赖 `fieldList` / `relationField` / `fieldLeafSelectable`，先在本地跑一遍确认候选树真的出现；不生效时按 `FcDesigner二开助手` 改面板挂载方式，或改用「字段名可手输」的降级方案（`fieldReadonly: false`）。

`update` 字段会在选中候选节点时写回当前规则：`required` / `disabled` / `info` / `title` / `props`。

## 5. 类型切换（`switchType`）

```tsx
const config = {
  switchType: [['input', 'textarea', 'select', 'radio']],  // 允许互切的分组
  // switchType: false,                                     // 完全禁止切换
};
```

- 传 `[]`（默认）时：右键面板的类型下拉只允许**同组物料**互切。
- 传分组数组时：只有同组的这批可以互切。
- 传 `false`：类型下拉禁用。
- 切换时保留 `title` / `info` / `field` / `validate` / `control` / `$required` / `computed.hidden` / `name` / `id` / `on`。

## 6. 其它面板相关键

| 键 | 默认 | 作用 |
|---|---|---|
| `updateConfigOnBlur` | `true` | 面板输入框失焦才写回（`false` = 即时写回）。面板 option 的 `global.input.modelEmit` 依它决定 |
| `autoResetField` / `autoResetName` | `true` | 复制/粘贴规则时自动换 `field` / `name`，避免重复 |
| `validateOnlyRequired` | `false` | 校验面板只保留必填 |
| `localeOptions` | 中/英两项 | 「语言」模块的语言下拉 |
| `fontFamily` | 8 个字体族 | 样式面板的字体下拉 |
| `collapseMenu` | `[]` | 左栏默认折叠的分组名 |
| `device` | `'pc'` | 初始画布宽度档位 |

## 7. 自检

- [ ] `hiddenItemConfig` 的键是**物料名**还是**字段名**搞混了？外层是物料名（或 `default`），值是字段名数组。
- [ ] `hiddenFormConfig` 用了 `_submitBtn>show` 这类**路径**，不是 `submitBtn`。
- [ ] 字段 ID 改不了 → `fieldReadonly: false` 没传。
- [ ] 候选字段树不出现 → 见 §4 的 ⚠️。

## 关联

- 显隐与模块开关：`config-visibility.md`
- 权限与拖拽：`config-drag-perm.md`
- 自定义面板项：`panel-base-component-rule.md`
- 字段类型与签名：`references/types.md` §4、§9
