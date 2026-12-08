# 常用片段（adv，React/TSX）

可直接粘贴的最小片段。所有 import 都是相对路径（本仓库无 `@` 别名），按自己文件位置调整层级。

---

## 1. 最小渲染（组件方式）

```tsx
import { FormRuntime } from '../modules/form-create';

export function Preview({ conf, fields }: { conf: string; fields: string[] }) {
  return <FormRuntime conf={conf} fields={fields} />;
}
```

---

## 2. 拿 api：校验 + 提交（async）

```tsx
import { useRef, useState } from 'react';
import { App } from 'antd';
import { FormRuntime, formDesignerApi } from '../modules/form-create';

export function Fill({ formId, version, conf, fields }: any) {
  const { message } = App.useApp();
  const apiRef = useRef<any>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const api = apiRef.current;
    if (!api) return;
    setSaving(true);
    try {
      await api.validate();
      const data = api.formData();
      const saved = await formDesignerApi.saveFormData(formId, { schemaVersion: version, data });
      message.success(`已保存 #${saved.id}`);
    } catch (e: any) {
      message.error(e?.message || '请检查表单');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <FormRuntime conf={conf} fields={fields} onReady={(api) => { apiRef.current = api; }} />
      <button type="button" disabled={saving} onClick={submit}>提交</button>
    </>
  );
}
```

---

## 3. 命令式挂载 + 卸载（Modal / 详情页）

```tsx
import { useEffect, useRef } from 'react';
import { designerForm, parseFormData } from '../modules/form-create';

export function CommandForm({ conf, fields, value, disabled }: any) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<any>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    host.innerHTML = '';
    const { rule, option } = parseFormData({ conf, fields });
    const api = designerForm.create(
      rule,
      { ...option, el: host, submitBtn: false, resetBtn: false },
      { modelValue: value, disabled },
    );
    apiRef.current = api;
    return () => {
      try { api.__unmount?.(); } catch { /* ignore */ }
      apiRef.current = null;
      host.innerHTML = '';
    };
  }, [conf, fields]);

  return <div ref={hostRef} />;
}
```

---

## 4. 改值 / 读规则 / 显隐

```ts
const api = apiRef.current;

api.setValue('amount', 100);
api.setValue({ amount: 100, currency: 'CNY' });
api.coverValue({ amount: 1 });          // 整体覆盖

const rule = api.getRule('amount');
console.log(rule?.title, rule?.props);

api.hidden(true, 'remark');             // 不渲染
api.display(false, 'remark');           // 渲染但不可见
api.disabled(true, ['amount']);         // 禁用
api.required(true, 'taxNo');            // 改 $required
```

---

## 5. 事件注入（blur 里改别的字段）

```ts
const rules = [
  {
    type: 'input',
    field: 'inputField',
    title: '输入框',
    inject: true,
    on: {
      blur(inject: any) {
        inject.api.setValue('inputField', 'blurred');
      },
    },
  },
];
```

---

## 6. `extendApi`（最小）

```ts
import { designerForm } from '../modules/form-create';

designerForm.extendApi((api: any) => {
  api.log = (msg: string) => console.log(msg);
});
```

---

## 7. 从后端加载并回显

```tsx
import { useEffect, useState } from 'react';
import { FormRuntime, formDesignerApi } from '../modules/form-create';

export function Detail({ dataId }: { dataId: number }) {
  const [version, setVersion] = useState<any>(null);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const row = await formDesignerApi.getFormData(dataId);
      setData(row.data);
      setVersion(await formDesignerApi.getVersion(row.formId, row.schemaVersion));
    })();
  }, [dataId]);

  if (!version) return null;
  return <FormRuntime conf={version.conf} fields={version.fields} value={data} disabled />;
}
```

---

## 8. 三级联动（远程选项 + 清空下级 + 禁用）

```ts
const rules = [
  {
    type: 'select',
    field: 'province',
    title: '省',
    props: { showSearch: { optionFilterProp: 'label' }, allowClear: true },
    effect: {
      fetch: {
        action: '/api/regions/provinces',
        to: 'options',
        parse: (res: any) => res.data.map((p: any) => ({ label: p.name, value: p.code })),
      },
    },
    on: {
      change(inject: any) {
        // 换省就清空市/区
        inject.api.setValue({ city: undefined, district: undefined });
      },
    },
  },
  {
    type: 'select',
    field: 'city',
    title: '市',
    props: { allowClear: true },
    effect: {
      fetch: {
        action: '/api/regions/cities?province={{$form.province}}',
        to: 'options',
        parse: (res: any) => res.data.map((c: any) => ({ label: c.name, value: c.code })),
      },
    },
    computed: {
      // 未选省时禁用
      'props.disabled': (form: any) => !form.province,
    },
    on: {
      change(inject: any) {
        inject.api.setValue('district', undefined);
      },
    },
  },
  {
    type: 'select',
    field: 'district',
    title: '区',
    props: { allowClear: true },
    effect: {
      fetch: {
        action: '/api/regions/districts?city={{$form.city}}',
        to: 'options',
        parse: (res: any) => res.data.map((d: any) => ({ label: d.name, value: d.code })),
      },
    },
    computed: { 'props.disabled': (form: any) => !form.city },
  },
];
```

> 模板变量 `{{$form.xxx}}` 在请求前替换；`setValue` 传 `undefined` 即清空。

---

## 9. 自定义组件（forwardRef + formCreateInject）

```tsx
// Stars.tsx
import { forwardRef } from 'react';

export const Stars = forwardRef(function Stars(props: any, ref: any) {
  const { value = 0, onChange, max = 5, formCreateInject } = props;
  const disabled = props.disabled || formCreateInject?.preview;
  return (
    <span ref={ref}>
      {Array.from({ length: max }).map((_, i) => (
        <button
          key={i}
          type="button"
          disabled={disabled}
          aria-label={`${i + 1} 星`}
          onClick={() => onChange?.(i + 1)}
        >
          {i < value ? '★' : '☆'}
        </button>
      ))}
    </span>
  );
});
```

```ts
import { designerForm } from '../modules/form-create';
import { Stars } from './Stars';

designerForm.component('Stars', Stars);

const rules = [{ type: 'Stars', field: 'score', title: '评分', modelField: 'value' }];
```

---

## 10. 动态显隐 / 动态必填（声明式）

```ts
const rules = [
  {
    type: 'radio',
    field: 'kind',
    title: '类型',
    options: [{ label: '个人', value: 1 }, { label: '企业', value: 2 }],
  },
  {
    type: 'input',
    field: 'company',
    title: '企业名称',
    computed: {
      hidden: (form: any) => form.kind !== 2,
      $required: (form: any) => form.kind === 2,
    },
  },
];
```

---

## 11. 只读详情（命令式 + 禁用）

```tsx
useEffect(() => {
  const host = hostRef.current;
  if (!host || !data) return undefined;
  const { rule, option } = parseFormData({ conf, fields });
  const api = designerForm.create(
    rule,
    { ...option, el: host, submitBtn: false, resetBtn: false },
    { modelValue: data, disabled: true, preview: true },
  );
  return () => {
    api.__unmount?.();
    host.innerHTML = '';
  };
}, [data, conf, fields]);
```

---

## 12. 上传成功后写回 url

```ts
const rules = [
  {
    type: 'upload',
    field: 'attachment',
    title: '附件',
    props: {
      limit: 2,
      listType: 'text',
      customRequest: (opt: any) => {
        const form = new FormData();
        form.append('file', opt.file);
        fetch('/api/upload', { method: 'POST', body: form })
          .then((r) => r.json())
          .then((res) => opt.onSuccess({ url: res.url, name: res.name }))
          .catch((err) => opt.onError(err));
      },
    },
  },
];
```

---

## 13. 序列化片段

```ts
import { designerForm, encodeConf, encodeFields, decodeConf, decodeFields } from '../modules/form-create';

// 落库
const payload = { conf: encodeConf(option), fields: encodeFields(rules) };

// 回显
const option2 = decodeConf(payload.conf);
const rules2 = decodeFields(payload.fields);

// 函数字符串
const fn = designerForm.parseFn('$FN:function(value, callback){ value ? callback() : callback("必填") }');

// 通用 JSON 编解码
const json = designerForm.toJson({ rules: rules2 });
const back = designerForm.parseJson(json);
```
