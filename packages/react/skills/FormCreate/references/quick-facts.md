# 硬事实速查（回答前对齐）

## 1. 版本与技术栈

| 项 | 值 |
| --- | --- |
| React / ReactDOM | `18.3.1` |
| antd | `^6.7.2`（@ant-design/icons `^6.3.4`） |
| TypeScript | `5.6.3`（`strict`、`jsx: react-jsx`、`moduleResolution: bundler`） |
| Vite | `5.4.11`（dev proxy `/api` → `127.0.0.1:8080`） |
| 状态/响应式 | `mobx ^7.1.8` + `mobx-react-lite ^5.1.4` |
| 拖拽 | `@dnd-kit/core ^6.3.1`、`@dnd-kit/sortable ^10.0.0`、`@dnd-kit/utilities ^3.2.2` |
| 路由（仅 pages） | `react-router-dom ^6.28.0` |
| 日期 | `dayjs ^1.11.13` |
| 测试 | vitest；AI 默认 `node node_modules/vitest/vitest.mjs run --project=logic` |

## 2. 模块位置与出口

- 源码：`web/src/modules/form-create`
- 根出口 `index.ts` 暴露：
  - 组件：`FcDesigner`、`FormRuntime`
  - 类型：`FcDesignerProps`、`FcDesignerRef`、`FormRuntimeProps`
  - 工厂：`designerForm`（已装 antd 适配层）
  - 编解码：`decodeConf/decodeFields/encodeConf/encodeFields/parseFormData/buildFormData`
  - HTTP：`formDesignerApi`（表单/数据/流程）
  - 页面：`FormListPage/FormDesignerPage/FormFillListPage/FormFillPage/FormDataDetailPage`
  - 命名空间：`designer`（内含 `FcDesigner`、`designerForm` 等）
- 设计器子出口：`web/src/modules/form-create/designer`（具名 `FcDesigner`/`FcDesignerRef`，不连带 pages）
- **无 `@` 别名**：按文件层级写相对路径。

## 3. 数据契约

| 概念 | 形态 | 说明 |
| --- | --- | --- |
| `conf` | JSON 字符串 | form-create option；`decodeConf` 解析失败会抛（`runtime/props.ts` 才做容错） |
| `fields` | `string[]` | 每个顶层 rule 一个 JSON 字符串；也接受对象数组 |
| 数据行 | `data: Record<field, unknown>` | 键是 `rule.field`，不是中文名 |
| 版本 | `schemaVersion`（`v1/v2/...`） | 数据行按 `form_id + schema_version` 锁定字段定义 |

后端接口基址 `/api/v1/form-designer`；身份头 `X-Dev-User`（`?user=` → `localStorage['zb.devUser']` → `zhangmin`）。

## 4. 两条渲染路径

```tsx
// A. 声明式（普通页面）
<FormRuntime conf={conf} fields={fields} onReady={(api) => (apiRef.current = api)} />

// B. 命令式（Modal/预览/详情页，避开挂载时序）
const api = designerForm.create(rule, { ...option, el: host, submitBtn: false, resetBtn: false }, {
  modelValue: values,
  disabled: true,
});
api.__unmount(); // 卸载
```

- `create(rules, option, extraProps)` 同步 `createRoot + flushSync` 挂载，返回 fapi；
- 常用 fapi：`formData()`、`validate()`（Promise）、`setValue()`、`resetFields()`、`hidden()`、`display()`、`disabled()`、`required()`。

## 5. 设计器要点

- `useRef<FcDesignerRef>(null)` + `<FcDesigner ref={ref} height="90vh" config={config} />`；
- **config 只在首次挂载读取**：`createDesignerState(config)` 之后改 config 不生效，需要重建组件；
- 状态是 MobX（`observable(..., { deep: false })`）；`setRule` 后画布偶发不刷新时：
  `ref.current?.setRule(JSON.parse(ref.current.getJson()))`，或 `refreshCanvasTree()`；
- `option` 里不能放函数/DOM 等不可序列化值（会触发 `Converting circular structure to JSON`）；
- 设计器自带 CSS（`import './styles'`），不要额外引设计器样式；antd 样式由宿主提供。

## 6. antd 6 差异（写 props 时）

| antd 5 / Vue 生态 | antd 6（本仓库） |
| --- | --- |
| `addonAfter` | 多数组件用 `suffix`（已迁移） |
| `destroyOnClose` | `destroyOnHidden` |
| Modal 点遮罩关闭 | `mask={{ closable: false }}` |
| `showSearch` 布尔 | 对象形态（`showSearch={{ filterOption }}`） |
| `Form` label 对齐 | `labelAlign: 'left' \| 'right'`（内部映射 `start/end`） |
| 受控/事件 | React 受控 props + `onChange`；`onUpdate*` 会被清洗 |

## 7. 常见错误对照

| 报错/现象 | 真实原因 | 处理 |
| --- | --- | --- |
| `Failed to resolve import` / `Cannot find module` | 相对层级错 / 用了不存在的 `@/` | 按文件位置算层级 |
| `does not provide an export named 'Fcdesigner'` | 大小写/拼写错（应为 `FcDesigner`） | 对照根出口清单 |
| `does not provide an export named 'default'` | 根出口/子出口是具名导出；只有 `designer/FcDesigner.tsx` 有 default | 用具名导入 |
| 页面白屏、控制台无报错 | `ref` 未就绪就 setRule / option 含不可序列化值 | effect + `setTimeout(0)`，清理 `option.el/函数` |
| 改了状态画布不刷新 | MobX 浅观察 + 规则对象复用 | 重建规则对象 / `refreshCanvasTree()` |
| `Converting circular structure to JSON` | option 里塞了 DOM/组件实例 | 保存前剔除 `el`、函数、实例 |

## 8. 验证命令（在 `web/` 下）

```bash
node node_modules/typescript/bin/tsc --noEmit
node node_modules/vitest/vitest.mjs run --project=logic
node node_modules/vitest/vitest.mjs run --project=dom      # 改组件/交互时
node node_modules/vitest/vitest.mjs run                    # 里程碑全量
```

后端（`server/`）改动按模块跑：`./mvnw -Dtest=XxxApiTest test`；跑集成测试前先 `pwsh ./scripts/check-db.ps1`。
