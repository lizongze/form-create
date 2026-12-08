# 默认值与运行时修正

「默认值」有四层，别混用——这是设计器使用类问题里最常被问错的一处。

| 层 | 配置/位置 | 生效范围 | 是否落库 |
|---|---|---|---|
| 物料默认规则 | `designer/config/rule/*.ts` 的 `rule()` | 新拖入 / 新建 | 是（进 `fields`） |
| 设计态覆盖 | `config.updateDefaultRule[物料名]` | **只影响新拖入** | 是 |
| 载入迁移 | 物料 `loadRule(rule)` | 每次 `setRule` 载入历史数据 | 是（下次导出） |
| 运行时兜底 | `option.global` / `option.global.deep` / `parser` | 每次渲染 | 否 |

## 1. `updateDefaultRule`：只影响新拖入

```tsx
const config = {
  updateDefaultRule: {
    // 对象形态：与物料 rule() 的结果合并（children / component 会被忽略）
    input: { props: { maxlength: 50, allowClear: true } },
    // 函数形态：直接改 rule（可以写条件、算默认值）
    select: (rule: any) => {
      rule.props = { ...(rule.props || {}), showSearch: true };
    },
  },
};
```

- 生效点：`state.makeRule(config, _rule)` 里判断 `!_rule && configRef.updateDefaultRule[config.name]`。
- `_rule` 有值 = 载入历史规则 → **不会**走这里。所以「改了默认值，老表单没变」是设计如此。
- 对象形态会 `mergeProps([rule, 深拷贝])`，并先删掉 `children` / `component`（避免把容器结构写坏）。
- 函数形态异常会被 `try/catch` 并 `console.error`，不会打断拖入。

## 2. 历史数据要靠 `loadRule`（源码层）

历史 `fields` 只能在物料的 `loadRule(rule)` 里补默认值（`setRule` 时逐条调用）。这是**二开**动作，见 `FcDesigner二开助手`；使用侧能做的是：

- 发版前确认新增字段有默认值兜底（运行态 `option.global`）；
- 或用一次性迁移脚本改存量 `fields`（谨慎，改前备份）。

## 3. 运行态默认值：`option.global`

```tsx
const option = {
  global: {
    // 所有字段的公共默认（浅合并）
    size: 'middle',
    // 按 type 给默认 props
    input: { allowClear: true },
    select: { allowClear: true, showSearch: true },
  },
};
designerRef.current?.setOption(option);
```

- `global` 只做**缺省填充**：规则里已写的 `props` 优先。
- `global.deep` 是强制覆盖（`deep: true` 时连已写值一起盖），慎用。
- 保存进 `conf` 后，运行态 `FormRuntime` / 填报页会自动带上——这是「不改历史 `fields` 也能统一风格」的正规手段。

## 4. `parser`：改渲染产物

`antd` 适配层在装配时注册了 12 个 parser（`antd/parsers/*`）。要在全局层面改某个 type 的取值/回显转换，用工厂的 `parser()`：

```ts
import { designerForm } from '<相对>/modules/form-create';

designerForm.parser({
  name: 'checkbox',
  merge: true,                       // 保留内置行为，只叠加
  toFormValue: (val: any) => (Array.isArray(val) ? val : String(val || '').split(',')),
  toValue: (val: any) => (Array.isArray(val) ? val.join(',') : ''),
});
```

- `merge: true` 很重要：不写会顶掉内置 parser。
- 设计器画布与预览共用 `designerForm` / `viewForm` 两个实例；要两边一致就分别注册（`viewForm` 从 `designer/utils/form` 取）。
- 优先级：规则自身 `props` > `option.global.deep` > `option.global` > parser 的默认转换（parser 决定「值怎么读怎么写」，不是「默认值是多少」）。

## 5. 表单级默认（`config.formOptions`）

```tsx
const config = {
  formOptions: {
    form: { layout: 'vertical', labelCol: { style: { width: '100px' } } },
  },
};
```

- 只在 `setOption` 时与传入 option 合并（传入优先），影响**表单级**默认项。
- 想改「新建表单」的默认按钮显隐，用 `formOptions.submitBtn` / `resetBtn`（`{ show: false }`）。

## 6. 自检

| 期望 | 用哪层 |
|---|---|
| 新拖入的输入框默认 `maxlength=50` | `updateDefaultRule`（或物料 `rule()`） |
| 历史表单也要 50 | `loadRule` 迁移（二开）或运行态 `option.global` 兜底 |
| 所有表单统一 `allowClear` | `option.global` |
| 复选框的值要按逗号串存取 | `designerForm.parser({ merge: true, ... })` |
| 新建表单默认纵向布局 | `config.formOptions.form` |

## 关联

- 面板扩展：`panel-base-component-rule.md`
- 物料与 `loadRule`：`extend-menu-component.md`、`FcDesigner二开助手`
- 数据契约：`data-save-parse.md`
