# 排障 FAQ（React + antd 6 移植版）

按现象检索。事实来源：`web/src/modules/form-create`。安装/依赖类问题见 `FcDesigner安装助手`。

---

## 1. 整块白屏 / 区域空白

| 先查 | 判据 |
|---|---|
| import 路径 | 报错说找不到 `FcDesigner` 时，按三件事排查：① **相对路径层级**（`../modules/form-create` vs `../../modules/form-create`，见 `FcDesigner安装助手` §4.4）；② **导出名拼写**（`FcDesigner` / `FcDesignerRef`，大小写敏感）；③ **默认导入**（根出口 `.../modules/form-create` 与子出口 `.../modules/form-create/designer` 只有具名导出，只有直连文件 `.../designer/FcDesigner` 带 `default`）。根出口、子出口、直连文件三处都提供具名 `FcDesigner` |
| antd 版本 | 必须 `^6.7.2`；低版本会因 `destroyOnHidden` 等属性不兼容而中断渲染 |
| 高度 | 不传 `height` 时是 `height:100%` + `min-height:500px`；父容器 `auto` 时只有 500px，容易被当成「没渲染」 |
| 样式 | 设计器 CSS 随 `FcDesigner.tsx` 自动引入；宿主必须引 `antd/dist/reset.css` |
| 运行时抛错 | 打开控制台第一条错误；`ref.current` 为 `null` 时调方法与「数据不可序列化」是最常见两条 |

结论顺序：**导出/路径 → antd 版本 → 高度 → 样式 → 控制台错误**。

---

## 2. `ref.current` 是 `null`（ref 未就绪）

**原因**：`useImperativeHandle` 在提交阶段才赋值；render 期必然为 `null`。条件渲染（Modal 未开、`loading` 遮罩、懒加载）时 `useEffect` 也可能早于子树挂载。

**做法**（仓库真实写法，抄 `pages/FormDesignerPage.tsx`）：

```tsx
useEffect(() => {
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const init = () => {
    const designer = ref.current;
    if (!designer) {
      if (tries++ < 40) timer = setTimeout(init, 50);
      return;
    }
    designer.setOption(decodeConf(conf));
    designer.setRule(decodeFields(fields));
  };
  timer = setTimeout(init, 0);
  return () => {
    if (timer) clearTimeout(timer);
  };
}, [conf, fields]);
```

其他要点：

- 所有调用加 `?.`；
- 事件回调里调最安全（点击时一定已挂载）；
- 弹窗场景：在 `Modal` 的 `afterOpenChange(true)` 之后再初始化。

---

## 3. 点了没反应 / 图标是方块 / 布局错乱

| 现象 | 原因 |
|---|---|
| 物料点了没反应 | 画布未挂载（看 `_fc-m-drag` 节点是否存在）；或 `hiddenDragMenu` / 权限把按钮藏了 |
| 图标是方块 | `fc-icons.woff` 没被 Vite 处理（手工搬过 CSS，或直接开静态 HTML） |
| 三栏挤在一起 | 缺 antd reset 样式，或父容器宽度为 0（flex 布局没给约束） |
| 右栏突然消失 | 用户点了右栏「收起」（`state.hiddenRight`）；刷新即恢复；或 `config.showConfig === false` |

---

## 4. 改了 `config` 没反应

**原因**：`FcDesigner` 只在**首次渲染**创建状态（`if (!bundleRef.current) createDesignerState(configRef.current, …)`），之后 `config` 不再被读取。

```tsx
// 需要变更配置时：换 key 强制重挂
<FcDesigner key={configKey} config={config} />
```

`key` 变化会让设计器重建——**已编辑内容会丢**，所以业务上通常是：配置在首屏前算好，或保存后重建。

---

## 5. MobX 不刷新（画布 / 列表 / 面板）

设计器状态是 `observable(obj, {}, { deep: false })`：**只有第一层属性**被追踪，嵌套字段改动不通知。

排查顺序：

1. 变化发生在哪个组件？该组件是 `observer` 吗？父级 `uiSnapshot` 读到这个字段了吗（`activeMenuTab` / `activeTab` / `activeModule` / `preview.state` / `inputForm.state` / `hiddenLeft` / `hiddenRight` / `device` / `activeRule` / `activeId` / `version`）？
2. 是嵌套字段赋值（`state.a.b = x`）还是整体替换（`state.a = { ...state.a, b: x }`）？
3. 改的是普通数组还是 `observable.array`？只有后者 `splice/push` 会通知。
4. 画布列表变了但没 `refreshCanvas()` / `refreshCanvasTree()`？
5. 变化在容器内层列表？内层 `DragBox` 复用旧 ctx → 重建整棵树。

**兜底写法**（任何「setRule 后画布没变」都可以先用它验证）：

```tsx
designer.setRule(JSON.parse(designer.getJson()));
```

原理：新规则对象 → 新 ctx → 画布整体重建。`refreshCanvasTree()` 也能重建根规则，但它需要 bundle（不在 `FcDesignerRef` 上）。

---

## 6. 换选中组件后，右栏还是上一个

**原因**：面板重建依赖里如果只比规则条数，同类物料条数相同就不会重建。

**现状**：`PanelForm` 用 `[formKey, ruleCount, activeId, JSON.stringify(option)]` 作为重建依赖，`activeId = activeRule._fc_id` —— 保住 `activeId` 就不会出现这个问题。若你改过面板（二开），别把 `activeId` 删掉。

**兜底**：`ref.triggerActive(rule)` 重新选中一次。

---

## 7. 保存后回显不一致 / 函数丢了

| 现象 | 原因 |
|---|---|
| 回显后规则事件不触发 | 用了 `JSON.parse` 而不是 `parseJson`（函数被序列化成 `[[FORM-CREATE-PREFIX-…]]` 字符串） |
| `fields` 落库后顺序变了 | 自行排序了数组；`fields` 顺序就是界面顺序 |
| 回显后右栏空了 | `_fc_drag_tag` 丢了（自己 `JSON.stringify` 了内部数组），或物料没注册 |
| 保存时报 `Converting circular structure to JSON` | 数据里有 DOM / React 元素 / 循环引用 |

统一口径：

```tsx
// 存
conf: encodeConf(designer.getOption())
fields: encodeFields(designer.getRule())
// 取
designer.setOption(decodeConf(conf))
designer.setRule(decodeFields(fields))
```

`getJson()` 是**整数组**的字符串，与 `fields: string[]` 不同构，别互相替代。

---

## 8. 字段 ID 不能改 / 候选字段树不出现

- 字段 ID 只读：`getConfig('fieldReadonly') !== false` 时默认只读 → 传 `fieldReadonly: false`（真实页面就是这么传的）。
- 候选字段树来自 `config.fieldList`，由字段控件读取；该控件跑在属性面板的**独立 React 根**（`designerForm.create()` 挂载），读不到设计器上下文，取候选走的是 `useDesigner().props.config.fieldList`。
- 结论：**用前实测**。不生效时按 `FcDesigner二开助手` 改面板挂载方式，或先用「字段 ID 可手输」降级。
- 同名检查（`checkFieldUnique`）同理依赖上下文，没生效时不要指望它拦住重名。

---

## 9. 弹窗里表单空白 / `flushSync` 告警

**原因**：`designerForm.create()` 内部是 `createRoot` + `flushSync`，在 render / effect 里同步调用会与 React 提交流程冲突。

**做法**：

```tsx
const timer = setTimeout(() => {
  const api = designerForm.create(rule, { ...option, el: host });
  apiRef.current = api;
}, 0);
return () => {
  clearTimeout(timer);
  apiRef.current?.__unmount?.();
  host.innerHTML = '';
};
```

参考实现：`designer/shell/PreviewModal.tsx`（还用了 `destroyOnHidden` + `afterOpenChange` 控制挂载时机）、`pages/FormFillPage.tsx`。

**别忘了卸载**：不调 `__unmount()` 会叠加 React root，表现为「弹窗打开两次后表单错乱」。

---

## 10. antd 6 属性/用法报错

| 报错或现象 | 改法 |
|---|---|
| `destroyOnClose` 警告/失效 | `destroyOnHidden` |
| `bordered` 无效 | `variant="borderless"` |
| `overlay` 无效 | `menu={{ items }}` |
| `<TabPane>` 不渲染 | `Tabs` 用 `items` |
| `message is not a function`（在表单 api 上） | 本移植版没有 `api.message`；用 antd 的 `message` / `Modal.confirm` |
| 上下文式 `modal.confirm` 不显示 | 入口没包 antd 的 `<App>` |

---

## 11. 预览 / 填报空白

| 场景 | 检查 |
|---|---|
| 预览「表单模式」空白 | 规则为空（`getRule()` 是 `[]`）；或预览弹窗还没真正打开（看 `_fd-preview-dialog` 是否在 DOM） |
| 预览只有源码页签 | `config.previewTabs` 里没有 `form` |
| 填报页空白 | 该表单**未发布**（`currentVersion` 为空）；页面会提示「尚未发布」 |
| 填报表单渲染失败 | `conf` / `fields` 脏数据；看控制台 `[form-fill] render failed`，运行时解码会跳过非法项并计 `invalidCount` |

---

## 12. 回调不触发

| 回调 | 现状 |
|---|---|
| `onSave` | 只有**内置保存按钮**（`config.showSaveBtn: true`）或 `ref.save()` 触发；`footerHandle` 里的自定义按钮不会触发 → 自己读 `getOption()` / `getRule()` |
| `onCopyRule` / `onPasteRule` / `onSortUp` / `onSortDown` | 由 `bundle.bindHotkey()` / `bindPaste()` 发出，这两个方法**没有挂键盘/粘贴监听** → 默认不触发 |
| `onPreviewSubmit` / `onPreviewReset` | 状态层有方法，预览弹窗未调用 → 不触发 |
| `onChangeField` | 字段控件会 `emit('changeField')`，设计器上下文没有 `emit` → 不触发 |
| `onActive` / `onCreate` / `onCopy` / `onDelete` / `onDrag` / `onClear` / `onChangeDevice` / `onInputData` | 正常触发 |

---

## 13. `setRule` 之后选中/结构树异常

- `setRule` 会清空 `activeRule` 并延迟 300ms 重算 `treeInfo`（`updateTree` 用 `setTimeout`）。
- 想在 `setRule` 后立刻选中某字段：`setTimeout(() => ref.current?.triggerActive(field), 350)`，或等用户点击。
- 结构树面板（「大纲」页签）读的是 `state.treeInfo`，延迟期间可能是旧的。

---

## 14. 概念对照（上游写法 → 本仓库）

| 上游概念 | 本移植版 |
|---|---|
| 组件标签 + 模板 ref 字符串 | `<FcDesigner ref={ref} />` + `useRef<FcDesignerRef>(null)` |
| `this.$refs.designer.setRule(...)` | `ref.current?.setRule(...)` |
| 双向绑定（`value` / `update:value`） | 受控 `value` + `onChange`；面板控件用 `fieldValue` / `emitFieldValue` |
| 跨层注入（界面状态共享） | React Context：`designerState.tsx` 的 `DesignerContext` + `useDesigner()` |
| 组件选项式定义 | 函数组件 + hooks |
| 插件安装 / 全局注册 | 直接 import 组件；组件级注册用 `designerForm.component(...)` / `addComponent(...)` |
| `getHTML()` / `getTemplate()` / `getSFC()` | `getHtml()`；后两个**不存在** |
| `api.message` / `api.confirm` | antd 6 的 `message` / `Modal.confirm` |
| 静态原型方法（`FcDesigner.addMenu` 等） | 实例方法 `ref.addMenu(...)` / `ref.addComponent(...)` |

---

## 15. 与其它 skill 的分工

| 问题 | 去哪 |
|---|---|
| 依赖、入口、白屏、样式、路由 | `FcDesigner安装助手` |
| `rule` / `option` 写法、联动、校验、序列化语义 | `FormCreate使用助手` |
| 设计器方法、config、菜单/物料扩展、预览 | `FcDesigner使用助手`（本文件所属） |
| 改移植源码、加物料到源码、面板实现、测试 | `FcDesigner二开助手` |
