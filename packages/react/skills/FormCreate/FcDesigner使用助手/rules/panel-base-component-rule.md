# 右侧配置面板扩展（baseRule / formRule / validateRule / componentRule）

目标：**不改源码**给右侧面板加字段、改顺序、加校验项。

## 1. 四个入口

| 配置键 | 作用面板 | 等价运行时方法 |
|---|---|---|
| `baseRule` | 基础（字段 ID / 标题 / 提示 / 标签宽度 / 联动） | `ref.setBaseRuleConfig(rule, append?)` |
| `componentRule` | 属性（物料 `props()` 那一段） | `ref.setComponentRuleConfig(name, rule, append?)` |
| `validateRule` | 校验 | `ref.setValidateRuleConfig(rule, append?)` |
| `formRule` | 表单配置 | `ref.setFormRuleConfig(rule, append?)` |

形态两种：

```ts
// A. 直接给规则数组（整体替换默认规则）
baseRule: [ ... ]

// B. 给 { rule, append } 或 { rule, prepend }
baseRule: { rule: () => [...], append: true }
```

- `rule` 可以是数组，也可以是 `({ t }) => 数组`。
- `append: true` 追加到默认规则**之后**；`prepend: true` 插到**之前**（`tidyRuleConfig` 里实现）；都不写时**整体替换**默认规则。
- `componentRule` 多一层：`componentRule.default` 对全部物料生效，`componentRule['input']` 只对 `input` 物料生效。

## 2. 最小示例：给所有组件加「组件备注」

```tsx
const config = {
  baseRule: {
    prepend: true,
    rule: ({ t }: any) => [
      { type: 'input', field: 'formCreateMark', title: t('props.mark') || '组件备注' },
    ],
  },
  // 让设计器知道这个字段要参与保存/回填
  appendConfigData: ['formCreateMark'],
};
```

规则数组里每项都是**编辑器规则**：`{ type, field, title, value?, props?, options?, control?, children? }`，`type` 支持 `input` / `inputNumber` / `switch` / `select` / `radio` / `checkbox` / `slider` / `Struct` / `FnEditor` / `FieldInput` 等面板控件。

## 3. 只给某个物料加：`componentRule`

```tsx
const config = {
  componentRule: {
    // 所有物料属性面板的末尾都加一句提示
    default: () => [{ type: 'alert', field: 'tips', props: { message: '改完记得保存' } }],
    // input 专属
    input: (rule: any, { t }: any) => [
      { type: 'inputNumber', field: 'formCreateProps>maxlength', title: '最大长度', props: { min: 0 } },
    ],
  },
};
```

- `componentRule.default` 会以 `append` 的方式套在每个物料的 `props()` 之后。
- 物料级配置的写法与 `props()` 一致，第二个参数是 `{ t, api }`。
- `getPropsRule` 的合并顺序：物料 `props()` → `componentRule[物料名]` → `componentRule.default`。

## 4. 字段路径（决定写到哪）

| 面板里的 `field` | 写到 |
|---|---|
| `field` / `title` / `info` | `rule.field` / `rule.title` / `rule.info` |
| `formCreateXxx` | `rule.xxx`（首字母自动小写） |
| `formCreateProps>xxx` | `rule.props.xxx` |
| `formCreateStyle>xxx` | `rule.style.xxx` |
| `formCreateWrap>labelCol>style>width` | `rule.wrap.labelCol.style.width` |
| `formCreateChild` | `rule.children[0]` |
| `_control` | `rule._control`（导出时还原为 `control`） |
| `_submitBtn>show` / `_resetBtn>show` | `formOptions._submitBtn.show` / `_resetBtn.show` |
| `>form>labelCol>style>width` | `formOptions.form.labelCol.style.width` |
| `formCreateFormName` | `formOptions.formName` |

规则：**带 `>` 的路径逐层下钻；`formCreate` 前缀映射到规则顶层字段；不带前缀且不带 `>` 的写进当前 `props`**（`propChange` 传 `key='props'`）。

## 5. `appendConfigData`：让新字段能被读回

面板值要参与「选中组件时回填 + 保存」，需要登记：

```tsx
const config = {
  // 字符串数组：按路径取值
  appendConfigData: ['formCreateMark', 'formCreateProps>unit'],
  // 或函数：完全自定义回填数据
  // appendConfigData: (rule) => ({ formCreateMark: rule.mark }),
};
```

不登记的症状：面板里改了、切走再切回来又是空的；或者 `getJson()` 里没有这个键。

## 6. 运行时换规则

```tsx
ref.current?.setBaseRuleConfig(({ t }: any) => [
  { type: 'input', field: 'formCreateMark', title: '组件备注' },
], true);   // 第二参数 = append

ref.current?.setComponentRuleConfig('input', (rule: any, { t }: any) => ([
  { type: 'input', field: 'formCreateProps>suffix', title: '后缀' },
]), true);
```

- 内部会把配置写回 `configRef` 并重建对应面板规则列表（`state.cacheProps` 会被清空）。
- `setComponentRuleConfig` 还会尝试把当前面板值 `setValue` 回去，减少视觉跳变。

## 7. 面板项显隐/禁用（不改规则）

| 配置 | 粒度 |
|---|---|
| `hiddenItemConfig` / `disabledItemConfig` | 按物料名批量隐藏/禁用字段 |
| `hiddenFormConfig` / `disabledFormConfig` | 表单面板整组字段 |
| `componentPermission[].permission.hiddenConfig` / `disabledConfig` | 按规则命中（field/name/tag/id） |

细节见 `config-form-meta.md` 与 `config-drag-perm.md`。

## 8. 自检

- [ ] 加的字段不显示 → `append` 忘写（整体替换了默认规则）或 `field` 路径写错。
- [ ] 改了不生效到规则 → `field` 少了 `formCreateProps>` 前缀。
- [ ] 切走再切回值丢了 → 没登记 `appendConfigData`。
- [ ] `componentRule` 对所有物料生效 → 你写的是 `default`，要单物料请用物料名。
- [ ] 面板重建后值没刷新 → `setRule`/换选中后由 `activeId` 触发重建（见 `references/faq-runtime.md` §6）。

## 关联

- 面板项显隐：`config-form-meta.md`
- 物料与菜单：`extend-menu-component.md`
- 面板骨架与二开：`FcDesigner二开助手`
