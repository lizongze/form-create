# 示例代码汇编（React / TSX）

按小节检索，全部是**可运行口径**（路径按你的文件层级调整，仓库无 `@` 别名）。

---

## 1. 模板中心：设计 + 导入导出 + 预览

```tsx
import { useEffect, useRef, useState } from 'react';
import { Button, Input, Space, message } from 'antd';
import { FcDesigner, decodeConf, decodeFields, encodeConf, encodeFields } from '<相对>/modules/form-create';
import type { FcDesignerRef } from '<相对>/modules/form-create';

const config = {
  showSaveBtn: false,
  showInputData: false,
  hiddenItem: ['table', 'tabs', 'collapse'],
  fieldReadonly: false,
  formOptions: { form: { layout: 'vertical' } },
};

export function TemplateCenter() {
  const ref = useRef<FcDesignerRef>(null);
  const [name, setName] = useState('未命名模板');
  const [draft, setDraft] = useState<{ conf: string; fields: string[] } | null>(null);

  // 回显：ref 就绪后写入（setOption 先于 setRule）
  useEffect(() => {
    if (!draft) return;
    const timer = setTimeout(() => {
      const designer = ref.current;
      if (!designer) return;
      designer.setOption(decodeConf(draft.conf));
      designer.setRule(decodeFields(draft.fields));
    }, 0);
    return () => clearTimeout(timer);
  }, [draft]);

  const exportTemplate = () => {
    const designer = ref.current;
    if (!designer) return;
    const payload = {
      name,
      conf: encodeConf(designer.getOption()),
      fields: encodeFields(designer.getRule()),
    };
    setDraft(payload);
    message.success(`已导出 ${payload.fields.length} 个字段`);
    return payload;
  };

  return (
    <div style={{ padding: 12 }}>
      <Space style={{ marginBottom: 8 }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} style={{ width: 220 }} />
        <Button onClick={exportTemplate}>导出模板</Button>
        <Button onClick={() => ref.current?.openPreview()}>预览</Button>
      </Space>
      <FcDesigner ref={ref} height="85vh" config={config} />
    </div>
  );
}
```

---

## 2. 导入模板到设计器（选择已有模板）

```tsx
const importTemplate = async (id: number) => {
  const detail = await formDesignerApi.getForm(id);
  setName(detail.name);
  setDraft({ conf: detail.conf, fields: detail.fields });
};
```

> 也可以直接 `ref.current?.setOption(...)` / `setRule(...)`，不回显时把 `draft` 置空即可。

---

## 3. 权限：按物料锁删除/复制/移动

```tsx
const config = {
  componentPermission: [
    { tag: 'input', permission: { delete: false, copy: false, move: false } },
    { tag: 'group', permission: { delete: false } },
    { field: 'applyNo', permission: { switchType: false, name: false } },
  ],
  beforeRemoveRule: ({ rule }: any) => (rule?.field === 'applyNo' ? false : undefined),
};
```

---

## 4. 菜单扩展 + 运行时物料

```tsx
useEffect(() => {
  const designer = ref.current;
  if (!designer) return;
  designer.addMenu({ name: 'biz', title: '业务组件' });
  designer.appendMenuItem('biz', {
    name: 'bizNote',
    label: '业务说明',
    icon: 'icon-text',
  });
  designer.addComponent({
    name: 'bizNote',
    label: '业务说明',
    icon: 'icon-text',
    menu: 'biz',
    rule: ({ t }: any) => ({ type: 'text', title: t('com.bizNote.name') || '业务说明', props: {} }),
    props: (_: any, { t }: any) => [{ type: 'input', field: 'text', title: '内容' }],
  });
}, []);
```

---

## 5. 预览与设备

```tsx
<Button onClick={() => ref.current?.openPreview()}>预览</Button>
<Button onClick={() => ref.current?.setDevice('mobile')}>移动</Button>
<Button onClick={() => ref.current?.setDevice('pad')}>平板</Button>
<Button onClick={() => ref.current?.setDevice('pc')}>PC</Button>
```

---

## 6. 撤销 / 重做 / 清空

```tsx
<Button onClick={() => ref.current?.undo()}>撤销</Button>
<Button onClick={() => ref.current?.redo()}>重做</Button>
<Popconfirm title="清空当前画布？" onConfirm={() => ref.current?.clearDragRule()}>
  <Button danger>清空</Button>
</Popconfirm>
```

> 操作记录上限 20 条，写操作节流 3s；`undo`/`redo` 会清空当前选中。

---

## 7. 选中、隐藏、加子级

```tsx
const designer = ref.current;
if (!designer) return;

const rule = designer.getRule()[0];
designer.triggerActive(rule);                    // 选中
designer.toolHidden(rule);                       // 切换隐藏
designer.toolHandle(rule, 'copy');               // 复制
designer.toolHandle(rule, 'addChild');           // 给容器加子级
designer.toolHandle(rule, 'delete');             // 删除
```

---

## 8. 结构树（字段映射用）

需要 bundle（不在 ref 上）：

```ts
const bundle = (window as any).__fcDesigner;   // 仅 DEV
const tree = bundle?.getDescription();         // 全部层级
const formTree = bundle?.getFormDescription(); // 只含表单型字段
```

生产态请按 `FcDesigner二开助手` 把这两个方法补进 `FcDesignerRef`。

---

## 9. 命令式渲染（Modal / 抽屉里最稳）

```tsx
import { useEffect, useRef } from 'react';
import { Modal } from 'antd';
import { designerForm } from '<相对>/modules/form-create';

export function PreviewInModal(props: { open: boolean; rule: any[]; option: any; onClose: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<any>(null);

  useEffect(() => {
    if (!props.open) return undefined;
    const host = hostRef.current;
    if (!host) return undefined;
    host.innerHTML = '';
    const timer = setTimeout(() => {
      const api = designerForm.create(props.rule, { ...props.option, el: host, submitBtn: false });
      apiRef.current = api;
    }, 0);
    return () => {
      clearTimeout(timer);
      apiRef.current?.__unmount?.();
      apiRef.current = null;
      if (host) host.innerHTML = '';
    };
  }, [props.open, props.rule, props.option]);

  return (
    <Modal open={props.open} onCancel={props.onClose} footer={null} width="70%" destroyOnHidden>
      <div ref={hostRef} />
    </Modal>
  );
}
```

---

## 10. 只读渲染已存表单（`FormRuntime`）

```tsx
import { FormRuntime } from '<相对>/modules/form-create';

<FormRuntime
  conf={detail.conf}
  fields={detail.fields}
  value={values}
  disabled
  onReady={(api: any) => (apiRef.current = api)}
/>
```

- `conf` / `fields` 就是落库那两列；解码容错由 `buildRuntimeProps` 负责（非法项跳过并计 `invalidCount`）。
- 需要提交/读取数据时：`api.formData()`、`api.validate()`、`api.setValue({...})`、`api.resetFields()`。

---

## 11. 提交并落库（含流程）

```tsx
const submit = async () => {
  const api = apiRef.current;
  await api.validate();
  const data = api.formData();
  const saved = await formDesignerApi.saveFormData(formId, { schemaVersion, data });
  message.success(`已保存 #${saved.id}`);
};
```

顺序固定「先落数据、再起流程」；起流程失败不回滚数据（详见 `doc/technical/动态表单填报与流程触发.md`）。

---

## 12. SQL 导出与差异

```tsx
const sql = ref.current?.getSQL() || [];            // [{ name, sql }]
console.log(sql.map((t) => t.sql).join('\n\n'));

ref.current?.refreshSQL();                          // 记录当前为基线
const diff = ref.current?.getSQLDiff();             // 相对基线的 ALTER
console.log(diff);
```

---

## 13. HTML 导出

```tsx
const html = ref.current?.getHtml() || '';
```

`getHtml()` 由当前规则 + option 生成模板字符串；预览弹窗的「HTML 模式」就是它。

---

## 14. 界面语言

```tsx
import { En, ZhCn } from '<相对>/modules/form-create/designer';

<FcDesigner locale="en" />        // 或 locale={En}
<FcDesigner locale={ZhCn} />
```

---

## 15. 顶部自定义按钮（`footerHandle` + `handle`）

```tsx
<FcDesigner
  ref={ref}
  config={{ showSaveBtn: false }}
  footerHandle={
    <Space>
      <Button size="small" type="primary" onClick={save}>保存</Button>
      <Button size="small" onClick={() => setPublishOpen(true)}>发布</Button>
    </Space>
  }
  handle={[
    { label: '导出 JSON', handle: () => download(ref.current?.getJson()) },
    { label: '清空', handle: () => ref.current?.clearDragRule() },
  ]}
/>
```

> `handle` 渲染成工具条右侧的「更多」下拉（`{ label, handle }`）；`footerHandle` 直接渲染在工具条右侧。

---

## 16. 设计器回调做埋点/校验

```tsx
<FcDesigner
  ref={ref}
  onActive={(rule) => console.log('active', rule.field)}
  onCreate={(rule) => track('create', rule)}
  onDelete={(rule) => track('delete', rule)}
  onDrag={({ item }) => track('drag', item.name)}
  onSave={({ rule, options }) => save({ conf: options, fields: rule })}
/>
```

`onSave` 的 `{ rule, options }` 是两个 **JSON 字符串**：`rule` 是整数组、`options` 是 option 对象——落库仍建议用 `encodeConf` / `encodeFields`。

---

## 17. 组件联动（`control`，运行态规则语义）

```ts
const rule = {
  type: 'input',
  field: 'status',
  control: [
    { value: '1', method: 'if', rule: ['remarkField'] },   // status === '1' 时显示 remarkField
  ],
};
```

设计器右侧「联动」面板写的就是这段结构（`_control` → 导出成 `control`）。

---

## 18. 校验规则（运行态）

```ts
const validate = [
  { required: true, message: '请输入手机号', trigger: 'blur' },
  { pattern: '^1[3-9]\\d{9}$', message: '手机号格式错误', trigger: 'change' },
  {
    validator: (_rule: any, value: any, callback: (e?: Error) => void) => {
      if (!value) return callback(new Error('不能为空'));
      callback();
    },
    trigger: 'submit',
  },
];
```

- `pattern` 用字符串时不要写成 `/.../`。
- 自定义 `validator` 成功失败都要 `callback`。

---

## 19. 上传成功后回填 URL

```ts
// 运行态规则事件：把后端返回的地址写回 file，提交时才有可用地址
const onSuccess = (ctx: any) => {
  const [res, file] = ctx.args;
  file.url = res?.data?.url;
  file.name = res?.data?.name;
  if (res?.data) file.value = res.data;
};
```

---

## 20. 变量读取（运行态）

```ts
api.getData('$form.userName');
api.getData('$cookie.token');
api.getData('$var.var_token');
api.getData('$globalData.merchant');
api.setGlobalData('merchant', { id: 1 });
api.setGlobalVar('var_token', { token: 'abc' });
```

`setGlobalVar` 会把计算型变量覆盖为静态值——原 handle 不再生效。

---

## 21. 业务事件透传

```ts
// 规则里
on: { change: (ctx: any) => ctx.api.emit('biz:change', ctx.api.formData()) }
```

```tsx
// 页面里
<FormRuntime conf={conf} fields={fields} onReady={(api: any) => api.on('biz:change', setData)} />
```

---

## 22. 复用工具函数（面板规则）

```ts
import { localeProps, makeOptionsRule, makeRequiredRule } from '<相对>/modules/form-create/designer/utils';

const props = localeProps(t, 'bizNote.props', [
  makeRequiredRule(),
  makeOptionsRule(t, 'options'),
  { type: 'input', field: 'placeholder' },
]);
```

---

## 索引

| 想做什么 | 小节 |
|---|---|
| 模板中心导入导出 | §1、§2 |
| 权限 | §3 |
| 菜单 / 物料 | §4 |
| 预览 / 设备 | §5 |
| 撤销 / 清空 / 选中 | §6、§7 |
| 结构树 | §8 |
| 弹窗内渲染 | §9 |
| 只读渲染 / 提交 | §10、§11 |
| SQL / HTML 导出 | §12、§13 |
| 语言 | §14 |
| 自定义按钮 / 回调 | §15、§16 |
| 联动 / 校验 / 上传 / 变量 / 事件 | §17–§21 |
| 面板工具函数 | §22 |
