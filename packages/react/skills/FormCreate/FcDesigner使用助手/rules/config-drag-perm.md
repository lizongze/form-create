# config：拖拽、权限与安全行为

## 1. 拖拽落点限制

判定顺序（`state.checkAllowDrag`）：

1. 物料自身 `allowDragTo` 白名单 → 不含目标容器则**拒绝**；
2. 目标容器 `allowDrag`（或全局 `config.allowDrag[容器名]`）命中 → **允许**；
3. 任一存在 `allowDrag` 但未命中 → **拒绝**；
4. 目标容器 `denyDrag`（或全局 `config.denyDrag[容器名]`）命中 → **拒绝**；
5. 其余 → 允许。

```tsx
const config = {
  // 只允许往 group 容器里拖 input / select（item=物料名，menu=分组名）
  allowDrag: {
    group: { item: ['input', 'select'], menu: ['main'] },
  },
  // table 里不允许出现 upload
  denyDrag: {
    table: { item: ['upload'] },
  },
  // 自己写最终裁决（返回 false 拒绝；最外层，最后执行）
  checkDrag: ({ menu, toMenu }: any) => {
    if (toMenu?.name === 'fcFormItem' && menu?.name === 'table') return false;
    return true;
  },
};
```

- `allowDrag` / `denyDrag` 的值可以是**对象** `{ item, menu }`，也可以是数组（等价 `{ item: [...] }` 简写由 `checkDragCondition` 处理）。
- `checkDrag` 的入参：`{ menu, toMenu, rule, toRule }`（`config.checkDrag` 与物料自带 `checkDrag` 都会跑，任一返回 `false` 即拒绝）。
- 拖入过程还会校验祖先容器与 `maxChildren` 容量（`toMenu.maxChildren`），这些是物料配置，不是 `config`。

## 2. 组件权限（`componentPermission`）

按 `field` / `name` / `tag`（= `_fc_drag_tag`）/ `id`（= `_fc_id`）命中目标规则，命中就把 `permission` 合并进 `state.activePermission`。

```tsx
const config = {
  componentPermission: [
    {
      tag: 'input',                 // 所有 input 物料
      permission: {
        delete: false,              // 不能删
        copy: false,                // 不能复制
        move: false,                // 不能拖
        event: false,               // 不显示事件面板
        validate: false,            // 不显示校验面板
        name: false,                // 不显示组件名
        switchType: false,          // 不能切换类型
        hiddenConfig: ['field'],    // 面板里隐藏的字段
        disabledConfig: ['title'],  // 面板里禁用的字段
      },
    },
    { field: 'applyNo', permission: { delete: false } },   // 单个字段
  ],
};
```

| permission 键 | 效果 |
|---|---|
| `delete` / `copy` / `move` | 画布工具条按钮与拖拽把手 |
| `base` / `props` / `style` / `event` / `validate` | 对应面板是否渲染 |
| `name` | 组件名输入框 |
| `switchType` | 类型切换下拉 |
| `hiddenConfig` / `disabledConfig` | 面板字段批量隐藏/禁用（与 `hiddenItemConfig` 同效，但按规则命中） |

识别键的取值可以是字符串或字符串数组，命中任一即生效；**同一规则被多条命中时，后面的覆盖前面的**（`permission = item.permission`）。

## 3. 删除 / 选中拦截

```tsx
const config = {
  // 返回 false 阻止删除；返回 undefined/true 放行
  beforeRemoveRule: ({ rule }) => (rule?.field === 'lockedField' ? false : undefined),
  // 返回 false 阻止选中
  beforeActiveRule: ({ rule }) => (rule?.field === 'readonlyBlock' ? false : undefined),
};
```

- `beforeRemoveRule` 在删除按钮、`toolHandle(rule, 'delete')`、快捷键删除三条路径前都会跑。
- `beforeActiveRule` 在 `toolActive` 里跑：被拦下时既不选中也不刷新右栏。

## 4. 拖拽按钮显隐

```tsx
const config = {
  hiddenDragMenu: true,  // 不显示拖拽操作菜单（DragTool 的操作区）
  hiddenDragBtn: true,   // 不显示移动把手
};
```

这两个键在状态初始化时读成 `state.hiddenDragMenu` / `state.hiddenDragBtn`，`DragTool` 与 `StructTree` 直接读状态，所以**它们必须写在首次挂载的 config 里**。

## 5. 常用组合

```tsx
// 业务表单锁死结构：能改标题与校验，不能增删拖
const lockConfig = {
  hiddenDragBtn: true,
  hiddenDragMenu: true,
  componentPermission: [
    { tag: 'input', permission: { delete: false, copy: false, move: false, switchType: false } },
  ],
};

// 只允许往容器里放基础组件
const strictDrag = {
  allowDrag: { group: { menu: ['main'] }, fcFormItem: { menu: ['main'] } },
};
```

## 6. 自检

- [ ] 限制不生效 → 容器名写对了吗（是物料 `name`，不是 `title`）。
- [ ] `allowDrag` 与 `denyDrag` 同时命中：`allowDrag` 先裁决，`allowDragTo` 更早。
- [ ] 权限没生效 → `tag` 用的是 `_fc_drag_tag`（= 物料名），`field`/`name` 是规则实例字段。
- [ ] 拦截函数抛错会被吞掉吗？`beforeRemoveRule`/`beforeActiveRule` 没有 try/catch，请在函数内自己兜底。

## 关联

- 显隐与模块开关：`config-visibility.md`
- 面板项显隐：`config-form-meta.md`
- 物料侧容器字段（`maxChildren` / `allowDragTo` / `only`）：`extend-menu-component.md`
