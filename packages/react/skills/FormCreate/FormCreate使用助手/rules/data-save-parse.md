# 保存 / 回显与序列化（data）

本文件回答：规则与配置怎么落库、怎么回显、为什么不能直接 `JSON.parse` / `JSON.stringify`。

---

## 1. 存储契约

后端一行表单两列，与上游完全一致：

```ts
conf:   string      // form-create option 的 JSON 字符串
fields: string[]    // 每个顶层 rule 单独序列化成一个 JSON 字符串（顺序 = 界面顺序）
```

数据行额外带 `schemaVersion`（对应某个发布版本的快照），所以历史单据永远按当时的字段定义渲染。

对应实现：`web/src/modules/form-create/antd/conf.ts`。

---

## 2. 编解码函数（模块已导出）

```ts
import {
  encodeConf, encodeFields, decodeConf, decodeFields,
  buildFormData, parseFormData,
  designerForm,
} from '../modules/form-create';
```

| 函数 | 签名 | 用途 |
| --- | --- | --- |
| `encodeConf(option)` | `object → string` | 保存 `conf` |
| `encodeFields(rules)` | `rule[] → string[]` | 保存 `fields` |
| `decodeConf(conf)` | `string → object` | 读取 option（空串/非法 JSON → `{}`） |
| `decodeFields(fields)` | `(string \| object)[] → rule[]` | 读取规则（非法项丢弃、保持顺序） |
| `buildFormData(rule, option)` | `→ { conf, fields }` | 落库形态 |
| `parseFormData({ conf, fields })` | `→ { rule, option }` | 渲染入参形态 |

运行态里 `<FormRuntime>` 内部调用的是 `buildRuntimeProps(conf, fields)`（多返回一个 `invalidCount` 容错计数）：

```ts
import { buildRuntimeProps } from '../modules/form-create/runtime/props';

const { rule, option, invalidCount } = buildRuntimeProps(conf, fields);
if (invalidCount) console.warn(`${invalidCount} 条规则解析失败，已跳过`);
```

---

## 3. 保存

```tsx
import { RefObject } from 'react';
import { encodeConf, encodeFields, formDesignerApi } from '../modules/form-create';

// 设计器实例（FcDesignerRef）与运行态 fapi 都能给出 option / rule
async function save(id: number, designer: any) {
  const option = designer.getOption();
  const rules = designer.getRule();
  await formDesignerApi.updateForm(id, {
    name: '商品登记表',
    conf: encodeConf(option),
    fields: encodeFields(rules),
  });
}
```

运行态导出的写法：

```ts
const rules = fapi ? [/* 由 getRule 或业务持有 */] : [];
const payload = { conf: encodeConf(option), fields: encodeFields(rules) };
```

**不要**用 `JSON.stringify(designer.getRule())` 直接落 `fields`：那样得到一个**整数组**字符串，与 `string[]` 不同构；`fields` 必须是"每条规则一个字符串"。

---

## 4. 回显

```tsx
import { useEffect, useState } from 'react';
import { FormRuntime, formDesignerApi } from '../modules/form-create';

export function FormDetail({ formId, dataId }: { formId: number; dataId: number }) {
  const [version, setVersion] = useState<any>(null);
  const [row, setRow] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const data = await formDesignerApi.getFormData(dataId);
      setRow(data);
      setVersion(await formDesignerApi.getVersion(data.formId, data.schemaVersion));
    })();
  }, [dataId]);

  if (!version || !row) return null;
  return <FormRuntime conf={version.conf} fields={version.fields} value={row.data} disabled />;
}
```

- 顺序建议：先拿到 `conf` / `fields`，再传值；值的优先级见 `AGENTS.md` §4.3。
- 只读回显加 `disabled`；需要"预览态渲染"再补 `extraProps={{ preview: true }}`。
- 命令式渲染（Modal / 详情弹窗）用 `designerForm.create(rule, { ...option, el: host, submitBtn: false, resetBtn: false }, { modelValue: row.data, disabled: true })`。

---

## 5. 为什么不能直接 `JSON.parse`

规则与 option 里可能有**函数**，也可能有循环引用/特殊结构：

- `on`、`validate.validator`、`validate.beforeValidate`
- `control.handle`、`computed.*`、`update`、`hook.*`
- `effect.fetch.parse` / `onSuccess` / `onError`
- `option.onSubmit` / `beforeSubmit` / `beforeFetch` / `mounted`

`toJson` 会把函数包成 `[[FORM-CREATE-PREFIX-<源码>-FORM-CREATE-SUFFIX]]`，`parseJson` 再用 `new Function` 还原；另有四种快捷字符串：`$FN:`、`$FNX:`（带注入参数）、`$EXEC:`、`$GLOBAL:`（引用全局事件）。

| 方式 | 说明 |
| --- | --- |
| `JSON.parse` / `JSON.stringify` | 函数退化成字符串，回显后联动/校验静默失效 |
| `decodeConf` / `decodeFields` | 契约口径，内置函数恢复 |
| `designerForm.parseJson` / `toJson` | 单个 JSON 值的通用编解码 |
| `designerForm.parseFn` | 只把函数字符串还原成 `Function` |

```ts
// 单个规则字符串
const rule = designerForm.parseJson(fieldJson);

// 只恢复一段函数体
const validator = designerForm.parseFn('function (value, callback) { value ? callback() : callback("必填") }');

// 导出
const json = designerForm.toJson({ rules });
```

> 闭包变量会丢：序列化前的函数只能依赖入参与注入上下文（`inject.api` / `this.api`）。

---

## 6. 三条不变量（改动时必须守住）

- **I1 未知键透传**：不认识的键原样保留（与其它系统交换数据时不丢字段）。
- **I2 只写已知键**：`encode` 不新增上游不会产生的键，不改键名（`$required`、`modelField` 等照抄）。
- **I3 往返等价**：`decode(encode(x))` 深比较相等，数组顺序保持。

自查：

```ts
const round = decodeFields(encodeFields(rules));
expect(round).toEqual(rules);          // I3
expect(decodeConf(encodeConf(option))).toEqual(option);
```

---

## 7. 保存数据的整条链（表单数据，不是规则）

```tsx
import { formDesignerApi } from '../modules/form-create';

// 1) 校验
await fapi.validate();

// 2) 取值（日期转字符串、去掉不需要的字段）
const raw = fapi.formData();
const data = { ...raw, birthday: raw.birthday?.format?.('YYYY-MM-DD') ?? raw.birthday };

// 3) 落库（写 schemaVersion，形成审计锚点）
const saved = await formDesignerApi.saveFormData(formId, { schemaVersion: currentVersion, data });

// 4) 需要时按绑定流程发起实例（先落数据、再起流程）
await formDesignerApi.startFlowInstance({
  bizCode: 'bid_apply',
  title: `商品登记（数据 #${saved.id}）`,
  businessKey: `form_data:${saved.id}`,
  formData: data,
  assignToMe: true,
});
```

参考实现：`web/src/modules/form-create/pages/FormFillPage.tsx`（先落数据再起流程，起流程失败不回滚数据，页面提示"数据已保存、流程未发起"）。

---

## 8. 常见错误

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 回显后联动/校验全失效 | 用了 `JSON.parse` | 改 `decodeFields` / `designerForm.parseJson` |
| `fields` 只有一条但界面有很多字段 | 落库时写成了整数组字符串 | 用 `encodeFields` 逐条序列化 |
| 保存后在设计器里打不开 | `conf` 里混进了 DOM/React 元素 | 只存可序列化键；`el` 之类必须剔除 |
| 日期回显报错 | 传了字符串给 DatePicker | `dayjs(str)` 转成对象 |
| 上传回显空白 | 值是对象而不是 URL | 提交前映射成 URL 字符串数组 |
