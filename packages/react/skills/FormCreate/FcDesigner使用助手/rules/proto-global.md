# 全局能力入口（设计器/渲染器的「原型」扩展）

## 1. 事实：本移植版没有 `FcDesigner.xxx` 静态方法

`FcDesigner` 是一个 `observer(forwardRef(...))` 组件，导出对象上只有组件本身（外加 `displayName`）。上游文档里的这些静态入口**不存在**：

| 上游静态入口 | 本移植版 |
|---|---|
| `FcDesigner.component(name, comp, preview?)` | 用模块内的 `addComponent(id, runtime, canvasView?)`（`designer/components/index.ts`） |
| `FcDesigner.addMenu(...)` / `addDragRule(...)` | 用实例方法 `ref.addMenu(...)` / `ref.addComponent(...)` |
| `FcDesigner.setFormula(...)` / `FcDesigner.setBehavior(...)` | 未移植（无公式/行为面板） |
| `FcDesigner.formCreate` / `FcDesigner.designerForm` | 用 `designerForm`（`designer/utils/form` 导出，模块顶层 `index.ts` 也导出） |
| `FcDesigner.utils.makeOptionsRule(...)` | 用 `designer/utils/index.ts` 的具名导出（见 §3） |

所以「全局扩展」在本仓库落成三条**普通模块级**入口。

## 2. 三个渲染实例与它们的关系

```ts
// designer/utils/form.ts
const viewForm = antdFormCreate();        // 已装 antd 适配层（预览/运行）
const designerForm = viewForm.factory();  // 画布与属性面板专用（额外注册设计器组件）
```

| 用途 | 用哪个 |
|---|---|
| 画布渲染、属性面板渲染 | `designerForm` |
| 预览弹窗、`FormRuntime` | `designerForm`（`FormRuntime` 用 `designerForm.$form()`）、`viewForm`（`FcDesigner` 内部的 `ViewForm`） |
| 自己新建一份独立工厂 | **不要**；用 `designerForm.$form()` 或 `designerForm.create()` |

```ts
import { designerForm } from '<相对>/modules/form-create';

// 注册自定义组件（同时影响画布与预览）
designerForm.component('GoodsPicker', GoodsPicker);

// 注册取值转换
designerForm.parser({ name: 'checkbox', merge: true, toValue: (v: any) => v });

// 命令式渲染
const api = designerForm.create(rule, { ...option, el: host }, { value, disabled });
```

## 3. 设计器工具函数（`designer/utils`）

模块顶层 `designer` 命名空间已 re-export，也可以直接引文件：

```ts
import {
  makeRequiredRule,        // { type: 'switch', field: 'formCreate$required', ... }
  makeOptionsRule,         // 下拉/多选的选项配置规则（含 4 种数据来源 + control）
  makeTreeOptionsRule,     // 树形选项
  makeTitleRule,
  localeProps,             // 给面板规则批量套多语言标题
  localeOptions,           // 给选项批量套多语言 label
  getRuleTree,             // 规则数组 → 结构树
  getRuleDescription,
  getFormRuleDescription,
  copyTextToClipboard,
  toJSON,
  translate,
} from '<相对>/modules/form-create/designer/utils';
```

### 3.1 `localeProps` / `localeOptions` 的用法

```ts
const name = 'bizNote';
const props = localeProps(t, name + '.props', [
  { type: 'input', field: 'placeholder' },        // 标题自动取 com.bizNote.props.placeholder
  { type: 'select', field: 'size', options: localeOptions(t, [
    { label: '大', value: 'large' },
    { label: '小', value: 'small' },
  ]) },
]);
```

- `localeProps(t, prefix, rules)`：递归设置 `title`（缺文案时保留原 `title`），`$required` 单独取 `validate.required`。
- `localeOptions(t, options)`：按 `props.<label>` 取词，缺文案时保留 `label`。

### 3.2 `makeOptionsRule(t, 'options')`

生成「选项配置」这一段面板字段（静态 / 远程 / 全局数据源 / 文本编辑四种来源，靠 `control` 切换）。物料 `props()` 里直接复用：

```ts
props(_: any, { t }: any) {
  return localeProps(t, 'select.props', [
    { type: 'switch', field: 'multiple' },
    makeOptionsRule(t, 'options'),
  ]);
}
```

## 4. 全局数据 / 变量 / 事件（运行态）

本移植版**没有** `setGlobalData` / `setGlobalEvent` / `setGlobalVariable` 这类设计器方法。全局能力走 **`option`**：

```tsx
const option = {
  globalData: {
    data_users: { type: 'static', data: [{ label: '张三', value: 'u1' }] },
    data_depts: { type: 'fetch', action: '/api/dept', method: 'GET' },
  },
  globalVariable: {
    var_token: { handle: 'function(get, api){ return get("$cookie.token") || "" }' },
  },
  globalEvent: {
    event_sync: { handle: 'function(ctx){ /* ... */ }' },
  },
};
ref.current?.setOption(option);
```

- 字符串形态的函数会在 `parseJson` 时用 `new Function` 还原 → 闭包变量丢失，用 `$cookie` / `$form` / get 参数取值。
- 运行态读取：`api.getData('$globalData.data_users')`、`api.getGlobalData('data_users')`；修改：`api.setGlobalData(...)`、`api.setGlobalVar(...)`。

## 5. 设计器多语言（界面语言）

```tsx
import { locale, t, useLocale, globalUseLocale, ZhCn, En } from '<相对>/modules/form-create/designer';

// 1) 传语言名
<FcDesigner locale="en" />

// 2) 传语言包对象
<FcDesigner locale={En} />

// 3) 传自定义 t
<FcDesigner locale={{ name: 'zh-cn', t: (path: string, opt?: any) => myT(path, opt) }} />
```

- 设计器界面语言与**业务文案多语言**（`option.language` + `formOptions.language`）是两套机制。
- `locale` 每次渲染都从 `localeRef` 读 → 切换语言**不需要**重挂载，但父组件要重渲染。

## 6. 自检

| 现象 | 原因 |
|---|---|
| `FcDesigner.component is not a function` | 你在用上游静态入口，改 `ref.addComponent` 或 `addComponent(id, ...)` |
| 加了 `designerForm.component` 但预览里没有 | 预览走 `viewForm`（`FcDesigner` 内部的 `ViewForm`）→ 用 `addComponent(id, runtime, canvasView)` |
| `makeOptionsRule` 找不到 | 从 `designer/utils` 引；顶层 `index.ts` 没有它 |
| 全局数据不生效 | 写进了 `config` 而不是 `setOption` 的 `globalData` |

## 关联

- 实例方法：`ref-overview.md`
- 菜单/物料：`extend-menu-component.md`
- 默认值与运行时：`default-rule-global.md`
- 签名：`references/types.md` §3、§10
