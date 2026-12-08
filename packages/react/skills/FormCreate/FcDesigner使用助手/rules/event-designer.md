# 设计器事件与回调

设计器侧有**两层**「事件」，不要混：

| 层 | 形态 | 消费方 |
|---|---|---|
| 设计器回调 | `<FcDesigner onXxx={...} />` 的 props | 业务页面（保存、联动、埋点） |
| 规则事件 | 规则里的 `on.click` / `on.change` 等 | 运行态表单（预览、填报页） |

## 1. 设计器回调（props）

```tsx
<FcDesigner
  ref={ref}
  onSave={({ rule, options }) => save({ conf: options, fields: rule })}
  onClear={() => console.log('画布被清空')}
  onChangeDevice={(device) => console.log(device)}   // 'pc' | 'pad' | 'mobile'
  onActive={(rule) => console.log('选中', rule.field)}
  onCreate={(rule) => console.log('新增', rule.field)}
  onCopy={(rule) => console.log('复制', rule.field)}
  onDelete={(rule) => console.log('删除', rule.field)}
  onDrag={({ item, dragRule }) => console.log('拖入', item.name)}
  onInputData={(data) => console.log('录入数据', data)}
/>
```

| 回调 | 触发点 | 载荷 |
|---|---|---|
| `onSave` | 内置保存按钮（`config.showSaveBtn: true`）或 `ref.save()` | `{ rule: string, options: string }`（两个 **JSON 字符串**） |
| `onClear` | 工具条「清空」确认 / `ref.clearDragRule()` | 无 |
| `onChangeDevice` | 工具条设备切换 / `ref.setDevice()` | `'pc' \| 'pad' \| 'mobile'` |
| `onActive` | 选中字段（画布点击、`triggerActive`） | 规则对象 |
| `onCreate` / `onCopy` / `onDelete` | 画布字段工具条按钮 | 规则对象 |
| `onDrag` | 点击物料 / 拖入画布 | `{ item, dragRule }` |
| `onInputData` | 「录入数据」保存 | 表单数据对象 |

**不是所有声明的回调都会触发**（以代码为准）：

| 回调 | 现状 |
|---|---|
| `onCopyRule` / `onPasteRule` / `onSortUp` / `onSortDown` | 实现只在 `bundle.bindHotkey()` / `bundle.bindPaste()` 里 `emit`；这两个方法当前没有挂键盘/粘贴监听，仓库内无调用点 → **默认不触发** |
| `onPreviewSubmit` / `onPreviewReset` | 状态层有 `previewSubmit/previewReset`，预览弹窗未调用 → **不触发** |
| `onChangeField` | 字段控件会 `emit('changeField')`，但设计器上下文未提供 `emit` → **不触发** |

需要「复制/粘贴/上下移」的业务通知时，两种做法：

1. 自己调 `bundle.bindHotkey(event)`（需要拿到 bundle，见 `ref-overview.md` §5），或
2. 用 `onCreate` / `onDelete` / `onDrag` 等已接通的回调推断，或
3. 按 `FcDesigner二开助手` 在页面挂 `keydown` 并调 `ref` 的 `toolHandle`。

## 2. 规则事件（运行态）

规则里的 `on` 是**运行态**表单的事件表，`getJson()` / `encodeFields()` 时函数会被序列化（`[[FORM-CREATE-PREFIX-…]]`），`parseJson` 时用 `new Function` 还原 → **闭包变量会丢**。

```tsx
const rule = {
  type: 'button',
  field: 'submitBtn',
  title: '提交',
  on: {
    click: (ctx: any) => {
      // ctx.api 是表单 api；ctx.rule 是当前规则；ctx.args 是原始事件参数
      ctx.api.submit();
    },
  },
};
```

- 事件首参是上下文对象，可用键：`api`（= `$f`）、`rule`、`self`、`option`、`args`（另有内部键，勿依赖）。
- 需要「页面级」处理时，优先把逻辑放在页面的 React 回调里（`onSubmit` / `onReady` 拿到的 api），而不是塞进规则。
- 需要事件里调用页面能力时，用 `$FNX:` 之外的办法：把函数挂到 `option.global` 之外的做法都不持久，推荐**在页面里**通过 `api.on(...)` 监听或直接用 React 状态。

### 2.1 业务事件透传

```tsx
// 规则里抛出（运行态）
on: {
  change: (ctx: any) => ctx.api.emit('biz:change', ctx.api.formData()),
}

// 页面里监听（拿到 api 之后）
api.on('biz:change', (payload: any) => setBiz(payload));
```

- `api.emit` / `api.on` / `api.once` / `api.off` 是运行态表单 api 的能力（`core/frame/api.ts`）。
- 避免用 `submit` / `change` / `validate-fail` 等内置事件名做自定义名。

## 3. 全局数据与变量（运行态）

| 能力 | 方法 |
|---|---|
| 读数据 | `api.getData(id, def?)`（支持 `$form.x` / `$cookie.x` / `$var.x` / `$globalData.x`） |
| 写全局数据源 | `api.setGlobalData(id, value)` |
| 写全局变量 | `api.setGlobalVar(id, value)` |
| 读全局数据源 | `await api.getGlobalData(id)` |
| 触发全局事件 | `api.emitGlobalEvent(name, ...args)` |

`setGlobalVar` 会把「计算型变量」覆盖成静态值，原 `handle` 不再生效——这是语义，不是 bug。

## 4. 设计器内部的 `bus`

`state.bus` 是设计器内部事件通道（`{ $on, $off, $emit }` 形态），用于 `dragenter` / `dragleave` / `drop` / `dragEnd` 等画布内部通知。**业务代码不要依赖它**；要业务事件请用 `FcDesignerProps` 回调或运行态 `api.emit`。

## 5. 自检

- [ ] 点了保存没触发 `onSave` → 是否用了 `footerHandle` 自定义按钮（那条路径不 emit `save`，要自己读 `getOption()` / `getRule()`）。
- [ ] 快捷键相关回调没触发 → 见 §1 的「不触发」表。
- [ ] 规则事件里闭包变量 `undefined` → 函数被序列化重建了，改用 `api.getData` 或把值写进 `option`。

## 关联

- 消息提示与确认：`api-message.md`
- 保存回显：`data-save-parse.md`
- 运行态 api 与 antd 差异：`stack-element-antd.md`、`references/faq-runtime.md`
