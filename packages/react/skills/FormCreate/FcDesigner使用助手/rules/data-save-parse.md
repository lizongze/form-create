# 保存、回显与 JSON

## 1. 存储契约（先记这两列）

```ts
conf:   string     // 表单级配置（option）的 JSON 字符串
fields: string[]   // 每个顶层规则一个 JSON 字符串
```

对应四个编解码函数（`antd/conf.ts`，模块顶层 `index.ts` 直接导出）：

```ts
import { encodeConf, encodeFields, decodeConf, decodeFields } from '<相对>/modules/form-create';
```

| 函数 | 输入 → 输出 | 说明 |
|---|---|---|
| `encodeConf(option)` | option 对象 → 字符串 | 就是 `toJson(option)` |
| `encodeFields(rules)` | 规则数组 → `string[]` | 逐条 `toJson`，**顺序即界面顺序** |
| `decodeConf(conf)` | 字符串 → option 对象 | 空值返回 `{}`；**非法 JSON 会抛错** |
| `decodeFields(fields)` | `string[]` → 规则数组 | 逐项解码、过滤 `null`；**非法项会抛错** |

> 运行时侧（`runtime/props.ts` 的 `buildRuntimeProps`）才做「脏数据不炸整页」的容错：`conf` 解析失败退化为 `{}`，`fields` 非法项跳过并计入 `invalidCount`。设计器回显要保持严格，出问题要能看到。

## 2. 保存（设计器 → 后端）

```tsx
import { useRef } from 'react';
import { FcDesigner } from '<相对>/modules/form-create/designer';
import type { FcDesignerRef } from '<相对>/modules/form-create/designer';
import { encodeConf, encodeFields, formDesignerApi } from '<相对>/modules/form-create';

export function Designer() {
  const ref = useRef<FcDesignerRef>(null);

  const save = async (name: string) => {
    const designer = ref.current;
    if (!designer) return;
    const payload = {
      name,
      conf: encodeConf(designer.getOption()),      // string
      fields: encodeFields(designer.getRule()),    // string[]
    };
    await formDesignerApi.createForm(payload);
  };

  return <FcDesigner ref={ref} height="90vh" />;
}
```

- 真实页面（`pages/FormDesignerPage.tsx`）就是这条链路：`updateForm` / `createForm` + 可选 `publishForm`。
- **不要**用 `JSON.stringify(getRule())` 代替 `encodeFields`：`getJson()` 返回的是**整个数组**的字符串，与 `fields: string[]` 不同构；只有 `encodeFields` 才给出「每条一个字符串」。
- **不要**手写 `JSON.stringify(state.children)`：会把 `DragTool` / `_menu` / `_fc_id` 等设计态壳带进库。

## 3. 回显（后端 → 设计器）

```tsx
const detail = await formDesignerApi.getForm(id);

const designer = ref.current;
if (designer) {
  designer.setOption(decodeConf(detail.conf));
  designer.setRule(decodeFields(detail.fields));
}
```

顺序建议 `setOption` → `setRule`：

- `setOption` 会重置 `formOptions`（与 `config.formOptions` 合并）与「录入数据」的 `formData`；
- `setRule` 会重建画布、清空选中、重算结构树（延迟 300ms）。

两者都放在 `ref` 就绪之后（见 `ref-overview.md` §2 的重试写法）。

## 4. 只在页面内往返（不进后端）

```tsx
// 暂存
const json = ref.current!.getJson();          // string（整数组）
localStorage.setItem('draft', json);

// 恢复
const rules = JSON.parse(localStorage.getItem('draft')!);   // 规则数组
ref.current!.setRule(rules);
```

- `getJson()` 里的函数是 `[[FORM-CREATE-PREFIX-…]]` 形态，`JSON.parse` 只会得到字符串——**要复活函数必须走 `parseJson`**：

```tsx
import { parseJson } from '<相对>/modules/form-create';   // 模块 utils 的具名导出

ref.current!.setRule(parseJson(localStorage.getItem('draft')!));
```

## 5. 函数与序列化

| 形态 | 说明 |
|---|---|
| `[[FORM-CREATE-PREFIX-<源码>-FORM-CREATE-SUFFIX]]` | `toJson` 对函数的标准包装；`parseJson` 用 `new Function` 还原 |
| `$FN:function(a){...}` | 函数表达式快捷写法 |
| `$FNX: ...` | 函数体快捷写法（自动包成「单参数（上下文对象）」的函数） |
| `$EXEC: ...` | 立即执行表达式 |
| `$GLOBAL: 事件名` | 引用全局事件实现 |

约束：

- 闭包变量**不会**被序列化 → 还原后拿不到外部变量，改用 `api.getData` 或把值写进 `option`。
- DOM 节点、React 元素、循环引用会让 `toJson` 抛 `Converting circular structure to JSON`。
- `option.el` 只在 `designerForm.create(rule, { el })` 里用，**不要**放进 `setOption` 的数据。

## 6. 版本与发布（本仓库后端）

| 动作 | 接口 |
|---|---|
| 存草稿 | `PUT /forms/{id}`（`conf` + `fields`） |
| 发布 | `POST /forms/{id}/publish` → 写「整版字段快照」，返回 `schemaVersion` / `fieldCount` |
| 填报 | `POST /forms/{id}/data`（带 `schemaVersion`） |

- 发布是**快照**语义：改草稿不会改已发布版本；填报页读的是 `currentVersion`。
- 详见 `doc/technical/动态表单填报与流程触发.md`。

## 7. 自检

| 现象 | 原因 |
|---|---|
| 回显后字段顺序变了 | 用了 `JSON.parse` + 自己排序；`fields` 数组顺序就是界面顺序 |
| 回显后右侧面板空了 | `_fc_drag_tag` 被剥掉了（自行 `JSON.stringify` 了 `getRule()` 之外的内部数组），或物料没注册 |
| 回显后事件不触发 | 函数没走 `parseJson`（只 `JSON.parse`） |
| 保存后 JSON 报错 | 数据里有 DOM/元素/循环引用 |
| 发布后填报页还是旧字段 | 只保存了草稿，没发布 |

## 关联

- 方法签名：`ref-overview.md`、`references/types.md`
- 数据契约字段：`references/types.md` §5、§6
- 排障：`references/faq-runtime.md` §7
