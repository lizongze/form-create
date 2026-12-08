# config：显隐、菜单与模块

`config` 是 `<FcDesigner config={...}>` 的唯一开关入口。取值顺序：**config 显式值 → 内置默认 → 消费方兜底**。

> **硬约束**：`config` 只在**首次挂载**时被 `createDesignerState()` 捕获，之后换一个新对象不会生效。要换配置就换 `key` 重挂（见 `references/faq-runtime.md` §4）。

## 1. 真正生效的开关（按面板分组）

### 左侧模块条

```tsx
const config = {
  showMenuBar: true,        // false = 整条左侧模块条消失
  showLanguage: true,       // 「语言」入口
  showJsonPreview: true,    // 「JSON」预览入口
};
```

### 画布工具条

```tsx
const config = {
  showDevice: true,         // PC / 平板 / 移动 切换
  showSaveBtn: false,       // 内置保存按钮，默认就隐藏（注意默认值）
  showPreviewBtn: true,     // 预览按钮
  showInputData: true,      // 「录入数据」开关
};
```

- `showSaveBtn` 默认 **false**：想用内置保存按钮触发 `onSave` 才传 `true`；业务常规做法是保持默认，用 `footerHandle` 放自己的「保存」。
- `showPreviewBtn: false` 只是隐藏按钮，`ref.openPreview()` 仍可打开预览。

### 右侧配置区

```tsx
const config = {
  showConfig: true,          // false = 整个右栏不渲染
  showFormConfig: true,      // 「表单」页签
  showComponentName: true,   // 组件名称输入框
  nameReadonly: false,       // 组件名可编辑（默认只读）
  showCustomProps: true,     // 「自定义属性」入口
  showBaseForm: true,
  showPropsForm: true,
  showStyleForm: true,
  showEventForm: true,
  showValidateForm: true,
  showControl: true,         // 联动配置区（false 会隐藏 _control）
  validateOnlyRequired: false,
  configFormOrder: ['base', 'props', 'style', 'event', 'validate'],
};
```

> `nameReadonly` **默认只读**（判断是 `config('nameReadonly') !== false`）：要让用户改组件名必须显式传 `false`。

### 左栏分组与物料

```tsx
const config = {
  hiddenMenu: ['subform', 'layout'],      // 按分组名隐藏
  hiddenItem: ['table', 'tabs', 'collapse'], // 按物料名隐藏
  collapseMenu: ['aide'],                 // 默认折叠
};
```

- 分组名来自 `designer/config/menu.ts`：`main` / `subform` / `aide` / `layout`。
- 物料名是 `designer/config/rule/*.ts` 的 `name`（同时等于规则里的 `_fc_drag_tag`）；不确定时在 JSON 面板里看 `type` 与 `_fc_drag_tag`。
- 运行时也可以 `ref.current.addMenu(...)` / `appendMenuItem(...)` / `removeMenuItem(...)` 动态改左栏。

### 画布交互

```tsx
const config = {
  hiddenDragMenu: false,   // true = 不显示拖拽操作菜单
  hiddenDragBtn: false,    // true = 不显示移动把手
  autoActive: true,        // 拖入/新增后自动选中
};
```

## 2. 两层控制别混用

| 层 | 键 | 作用对象 |
|---|---|---|
| 组件/分组级 | `hiddenItem` / `hiddenMenu` | 左栏里某个物料、某个分组 |
| 模块级 | `showMenuBar` / `showConfig` / `showPreviewBtn` … | 整块界面区域或按钮 |

`hiddenItem` 不会隐藏右侧面板里的配置项——那是 `hiddenItemConfig` / `disabledItemConfig`（见 `config-form-meta.md`）。

## 3. 声明存在但**未消费**的键

以下键写进 `config` 不会报错，但当前实现里没有任何读取点，别据此承诺功能：

`hotKey`、`exitConfirm`、`showPrintBtn`、`showImportBtn`、`showTemplate`、`showAdvancedForm`、`showSaveFieldBtn`、`showGridLine`、`showQuickLayout`、`theme`、`useTemplate`、`showLabelConfig`、`showVariable`、`showPageManage`。

需要等价能力时：快捷键/粘贴自行调 bundle 的 `bindHotkey` / `bindPaste`（未接线）；打印/导出用业务侧 `html2canvas` + `jspdf`（仓库已有依赖）；主题色改用 CSS 覆盖 `._fc-*` 类名。

## 4. 完整示例：受限版设计器

```tsx
import { useRef } from 'react';
import { Button } from 'antd';
import { FcDesigner } from '<相对>/modules/form-create/designer';
import type { FcDesignerRef } from '<相对>/modules/form-create/designer';

const config = {
  showSaveBtn: false,          // 用 footerHandle 的按钮
  showPreviewBtn: true,
  showDevice: false,           // 不切设备
  showInputData: false,        // 不录默认值
  showLanguage: false,         // 不做多语言
  showJsonPreview: true,       // 保留 JSON 面板便于排查
  hiddenMenu: ['subform', 'layout'],
  hiddenItem: ['table', 'tabs', 'collapse', 'card'],
  configFormOrder: ['base', 'props', 'validate'],
  showEventForm: false,
  fieldReadonly: false,
  nameReadonly: false,
};

export function LimitedDesigner() {
  const ref = useRef<FcDesignerRef>(null);
  return (
    <FcDesigner
      ref={ref}
      height="90vh"
      config={config}
      footerHandle={<Button size="small" type="primary">保存</Button>}
    />
  );
}
```

## 5. 自检清单

- [ ] 改配置没生效 → 是否在挂载后才换 config？→ 改 `key` 重挂。
- [ ] 组件名/字段名改不了 → `nameReadonly` / `fieldReadonly` 是否显式 `false`。
- [ ] 右栏整块不见了 → 是不是误传 `showConfig: false`，或用户点了右栏收起（`state.hiddenRight`，页面刷新恢复）。
- [ ] 用到的键是否在上面的「生效」清单里。

## 关联

- 拖拽与权限：`config-drag-perm.md`
- 面板项显隐与字段管理：`config-form-meta.md`
- 刷新与 config 只读一次：`references/faq-runtime.md`
