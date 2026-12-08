# 扩展组件与菜单

## 1. 先分清两个 `addComponent`

同名不同物，是本模块最容易搞混的一处：

| 调用 | 在哪里 | 作用 |
|---|---|---|
| `ref.current.addComponent(dragRule)` | 组件实例方法（`FcDesignerRef`） | 注册**物料**（左侧可拖项）：写 `dragRuleList` 并 `appendMenuItem` 到 `dragRule.menu` 分组 |
| `addComponent(id, runtime, canvasView?)` | `designer/components/index.ts` 的具名导出 | 注册**渲染组件**：`viewForm` 用 `runtime`，画布 `designerForm` 用 `canvasView ?? runtime` |

一句话：前者「让它在左栏出现」，后者「让它画得出东西」。

```tsx
// 运行时加物料（不用改源码、不用重新构建）
const dragRule = {
  name: 'bizNote',
  label: '业务说明',
  icon: 'icon-text',
  menu: 'aide',
  input: false,
  rule: ({ t }: any) => ({ type: 'text', props: { text: t('com.bizNote.name') || '业务说明' } }),
  props: () => [{ type: 'input', field: 'text', title: '内容' }],
};
ref.current?.addComponent(dragRule);
```

## 2. 菜单：`addMenu` / `setMenuItem` / `appendMenuItem` / `removeMenuItem`

内置 4 个分组（`designer/config/menu.ts`）：`main` 基础组件、`subform` 子表单组件、`aide` 辅助组件、`layout` 布局组件。

```tsx
const ref = useRef<FcDesignerRef>(null);

// 1) 新增分组（同名则替换；before: true 插到最前）
ref.current?.addMenu({ name: 'shop', title: '业务组件', before: false });

// 2) 往分组里追加物料
ref.current?.appendMenuItem('shop', {
  name: 'goodsPicker',
  label: '商品选择',
  icon: 'icon-select',
});

// 3) 整体替换某分组的物料列表
ref.current?.setMenuItem('shop', [
  { name: 'goodsPicker', label: '商品选择', icon: 'icon-select' },
  { name: 'orderNo', label: '订单号', icon: 'icon-input' },
]);

// 4) 移除物料（传名字或对象，会扫所有分组）
ref.current?.removeMenuItem('goodsPicker');
```

语义细节（`state.ts`）：

- `addMenu(menu)`：`menu.name` 必填；没有 `list` 会补 `[]`；同名替换；否则按 `menu.before` 决定头部/尾部插入。
- `setMenuItem(name, list)`：只改**已存在**的 `name` 分组，不存在则静默不动。
- `appendMenuItem(name, item)`：`item` 可以是单个或数组。
- `removeMenuItem(item)`：字符串按 `menu.name` 匹配，对象按引用 `indexOf`。
- `menuList()` 返回的是**普通数组**（不是 MobX observable），左栏折叠状态由 `MenuPanel` 本地 `useState` 管理——不要指望改 `group.hidden` 刷新界面。

## 3. 物料（DragRule）必要字段

```ts
const dragRule = {
  name: 'bizNote',          // 唯一，且等于规则的 _fc_drag_tag
  label: '业务说明',         // 左栏显示名（有 locale 时优先 com.<name>.name）
  icon: 'icon-text',        // designer/style/icon.css 的类名
  menu: 'aide',             // 分组名；不写就不进左栏（只能被父容器吸入）
  input: true,              // 是输入型：参与基础/校验面板、自动分配 field
  event: ['change'],        // 事件面板候选
  validate: ['string'],     // 校验面板候选
  rule({ t }: any) {        // 拖入时的默认规则
    return { type: 'text', field: undefined, title: t('com.bizNote.name') || '业务说明', props: {} };
  },
  props(_rule: any, { t }: any) {   // 右侧属性面板的编辑器规则
    return [{ type: 'input', field: 'text', title: t('props.text') || '内容' }];
  },
};
```

要点：

- `rule()` 的返回值必须有 `type`（运行态组件名）与 `props`；`field` 交给 `makeRule` 自动补（`input: true` 时）。
- `props()` 里的 `field` 名必须与运行态组件消费的 props 同名，否则「面板能改、运行态没反应」。
- 容器类物料要声明 `drag: true` + `children: []`；`inside` / `dragBtn` / `mask` / `only` / `maxChildren` / `allowDragTo` 按需。
- `loadRule` / `parseRule` 成对出现（导入迁移 / 导出改写）。
- 完整字段表见 `references/types.md` §7；新增物料到**源码**见 `FcDesigner二开助手`。

## 4. 让新 `type` 真的渲染出来

三条路（按成本从低到高）：

1. **复用已有 `type`**：`rule()` 返回 `type: 'input'`，物料只是「预设了属性的输入框」——零运行态改动。
2. **在适配层加映射**（二开）：`antd/alias.ts` 加 `type → 组件名`，再到 `antd/components.ts` 注册组件。
3. **注册自定义 React 组件**（二开）：

```ts
// designer/components/index.ts
addComponent('GoodsPicker', GoodsPickerRuntime, GoodsPickerCanvasView);
// 预览/填报用第 2 参，画布用第 3 参（省略则画布也用运行态组件）
```

自定义组件取值/写值用 `designerState.tsx` 的兼容写法：

```tsx
import { emitFieldValue, fieldValue } from '<相对>/designer/designerState';

export function GoodsPickerRuntime(props: any) {
  const value = fieldValue(props, '');
  return (
    <Select
      value={value}
      onChange={(next) => emitFieldValue(props, next)}
      options={props.options || []}
    />
  );
}
```

## 5. 运行时注册 vs 设计态注册（自检表）

| 现象 | 缺了什么 |
|---|---|
| 左栏没出现 | 没 `addComponent(dragRule)`，或 `menu` 分组名写错/被 `hiddenMenu` 隐藏 |
| 左栏有、拖进画布报「未知组件」 | `type` 没有运行态组件（见 §4） |
| 画布能画、预览空白 | 只注册了画布视图，没注册运行态（或注册顺序反了） |
| 二次编辑丢配置 | `_fc_drag_tag` 对应的物料没注册（`setRule` 会退化成 `defaultDrag`） |
| 加了物料但重启就没了 | `addComponent` 只在当前实例有效；要持久化改源码 `config/index.ts` 的 `ruleList` |

## 6. 与配置的配合

- 隐藏新分组：`config.hiddenMenu: ['shop']`。
- 隐藏某个物料：`config.hiddenItem: ['goodsPicker']`。
- 限制落点：物料里写 `allowDragTo`，或 `config.allowDrag`（见 `config-drag-perm.md`）。

## 关联

- 显隐与权限：`config-visibility.md`、`config-drag-perm.md`
- 面板扩展：`panel-base-component-rule.md`
- 类型：`references/types.md` §7、§8
- 源码级新增物料：`FcDesigner二开助手`
