# 消息提示与确认（antd 6）

## 1. 先说事实：运行态 api 里没有 `message` / `confirm`

本移植版的表单 api（`core/frame/api.ts` + `antd/api.ts`）**没有** `api.message()` / `api.confirm()`。上游设计器里那条「规则事件里直接弹提示」的链路在这里不成立。

替代方案按场景分三种：

| 场景 | 用什么 |
|---|---|
| 页面级提示/确认（保存、删除、发布） | antd 6 的 `message` / `Modal.confirm`（命令式），或 antd `App` 组件提供的上下文 `message` / `modal` |
| 运行态规则事件里要提示 | 通过 `api.emit('biz:xxx', payload)` 抛给页面，由页面弹 |
| 设计器内部控件（面板字段校验失败等） | `designer/utils/message.ts`：默认导出 = 错误提示，另有具名 `message(msg, type)` |

## 2. 页面级：命令式 `message` / `Modal.confirm`

本仓库 `designer/utils/message.ts` 用的就是这条（`import { message } from 'antd'` + `message[type](msg)`），页面里同样可用：

```tsx
import { Button, Modal, message } from 'antd';

export function Actions() {
  return (
    <>
      <Button onClick={() => message.success('已保存')}>提示</Button>
      <Button
        onClick={() =>
          Modal.confirm({
            title: '确认删除？',
            content: '删除后不可恢复',
            okText: '删除',
            cancelText: '取消',
            onOk: async () => {
              await doDelete();
              message.success('已删除');
            },
          })
        }
      >
        确认
      </Button>
    </>
  );
}
```

需要「提示跟随主题与界面语言」时，改用 antd 6 的 `App` 组件：入口用 `<App>` 包一层，页面里通过它提供的 `useApp()` 取 `message` / `modal`（仓库 `pages/FormDesignerPage.tsx` 就是这种方式）。

> 两种都能工作：命令式省事、无需外层容器；上下文式能继承主题与国际化设置。同一页面里选一种，不要混用。

## 3. 运行态事件里要提示：`api.emit` + 页面监听

```tsx
// 规则里的按钮事件（运行态）
const rule = {
  type: 'button',
  field: 'checkBtn',
  title: '校验',
  on: {
    click: (ctx: any) => {
      ctx.api
        .validate()
        .then(() => ctx.api.emit('biz:valid'))
        .catch(() => ctx.api.emit('biz:invalid'));
    },
  },
};

// 页面：顶部 import { message } from 'antd'；拿到 api 后监听
<FormRuntime
  conf={conf}
  fields={fields}
  onReady={(api: any) => {
    api.on('biz:valid', () => message.success('校验通过'));
    api.on('biz:invalid', () => message.error('请检查必填项'));
  }}
/>
```

- `api.emit` / `api.on` / `api.once` / `api.off` 都是运行态 api 的能力。
- 自定义事件名别用 `submit` / `change` / `validate-fail` 这类内置名。

## 4. 设计器内部用的提示工具

```ts
import errorMessage, { message } from '<相对>/modules/form-create/designer/utils/message';

errorMessage('字段名重复');          // = message(msg, 'error')
message('已复制', 'success');        // type: success | info | warning | error
```

它内部就是 `antd` 的 `message[type](msg)`（命令式），用于面板控件的轻量反馈；**业务代码不要用它**，用页面自己的提示（见 §2）。

## 5. antd 6 与旧写法的差异（避免抄旧代码）

| 旧写法 | antd 6 写法 |
|---|---|
| `Modal` 的 `destroyOnClose` | `destroyOnHidden` |
| `Input` 的 `bordered={false}` | `variant="borderless"`（`bordered` 已弃用） |
| `Dropdown overlay={...}` | `menu={{ items }}` |
| `Tabs` 的 `TabPane` 子节点 | `items={[{ key, label, children }]}` |
| `message.xxx()` 静态调用 | 仍可用；要继承主题/国际化时改用 antd `App` 组件的上下文钩子 |
| `Modal.confirm` 静态调用 | 同上 |

设计器内部已经全部按 antd 6 写（`destroyOnHidden`、`menu={{items}}`、`items` 形式的 `Tabs`），业务侧保持一致即可。

## 6. 自检

- [ ] 报 `message is not a function` → 你调的是表单 api 的 `message`，本移植版没有。
- [ ] 上下文式 `modal.confirm` 不显示 → 入口没包 antd 的 `<App>`。
- [ ] 提示重复弹出 → 事件名与内置事件冲突（`submit`/`change`）。

## 关联

- 设计器回调与运行态事件：`event-designer.md`
- antd 6 属性总表：`stack-element-antd.md`
