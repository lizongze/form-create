# 子技能内容地图

> 用途：路由到子技能前后，快速知道「该读哪个文件」以及「这个子技能不该回答什么」。

## 1. 五个子技能一览

| 子技能 | 目录 | 负责 | 不负责 |
| --- | --- | --- | --- |
| FormCreate安装助手 | `../FormCreate安装助手/` | 把模块接进 React 页面：import、依赖、Vite/TS、样式、代理/身份头、白屏与模块找不到 | rule/option 写法、设计器用法、改源码 |
| FormCreate使用助手 | `../FormCreate使用助手/` | 运行态：rule/option、api、联动/校验、远程 options、序列化、保存回显、antd 6 props 差异 | 设计器 ref/config、模块接入、源码二开 |
| FcDesigner安装助手 | `../FcDesigner安装助手/` | `<FcDesigner>` 组件接入：props/config 全表、ref 时序、高度/样式、白屏排查 | rule 语义、菜单/物料扩展、改源码 |
| FcDesigner使用助手 | `../FcDesigner使用助手/` | ref 方法、config 显隐/权限、菜单与物料扩展、面板扩展、预览/设备/撤销重做/SQL 导出 | 页面接入依赖、运行态规则细节、改源码 |
| FcDesigner二开助手 | `../FcDesigner二开助手/` | 改 `web/src/modules/form-create`：物料、面板、默认规则、MobX 响应式、拖拽容器、测试与提交 | 页面接入、运行态使用、外部仓库补丁 |

## 2. 每个目录里有什么

五个目录结构一致（文件数量以实际为准）：

```
<技能>/
├── SKILL.md        # 必读：frontmatter + 何时用 + 快速索引 + 最小示例
├── AGENTS.md       # 全文手册（需要细查时整篇读）
├── rules/*.md      # 单主题（按需 1～2 篇，不要全量加载）
├── references/     # 类型、FAQ、集成、UI 对照等
└── evals/          # 验收样例（prompt + expectations），用于自检回答是否覆盖要点
```

各子技能的专有参考：

| 子技能 | 专有 references |
| --- | --- |
| FormCreate安装助手 | `react-module-integration.md`（导入矩阵/依赖/代理/报错对照） |
| FormCreate使用助手 | `types.md`（React 类型）、`ui-antd6-react.md`（antd 6 组件与差异） |
| FcDesigner安装助手 | `react-integration.md`（组件接入/配置/排障） |
| FcDesigner使用助手 | `types.md`（Props/Ref/Config/rule 类型）、`faq-runtime.md`（15 类排障） |
| FcDesigner二开助手 | `module-map.md`（目录职责/扩展点/不要改的地方） |

## 3. 按症状路由

| 症状 | 先看 | 再深入 |
| --- | --- | --- |
| 页面白屏、`Cannot find module`、`Failed to resolve import` | FormCreate安装助手 → SKILL 排错表 | `react-module-integration.md` |
| 表单不渲染/字段空白 | FormCreate使用助手 → `FormRuntime`/`create()` 章节 | `references/types.md`、`runtime/props.ts` |
| 设计器不出现、高度塌陷、图标方块 | FcDesigner安装助手 → 白屏自查 | `references/react-integration.md` |
| ref 方法报 `null`、首屏 setRule 不生效 | FcDesigner使用助手 → React 版特有 / ref 时序 | `references/faq-runtime.md` |
| 改了状态画布不刷新 | FcDesigner使用助手 → MobX 刷新 | FcDesigner二开助手 → 响应式排查 |
| config 改了没反应 | FcDesigner使用助手 → config 只在首次挂载生效 | FcDesigner安装助手 → config 表 |
| 要加一个左侧物料 | FcDesigner二开助手 → 新增物料六步 | `designer/config/rule/*`、`config/index.ts` |
| 校验/联动/远程 options 不生效 | FormCreate使用助手 → validate/control/computed/fetch | `core/handler/*` 源码 |

## 4. 交叉引用规则

- 一个需求跨多个子技能时，以**主问题**选主技能，其余用一句话指向另一个技能，不复制对方的完整章节。
- 代码示例以本仓库路径为准（`web/src/modules/form-create`），不要写上游 `packages/*` 或 npm 包名。
- 任何「上游 Vue 版是这么写的」都不能直接作为实现依据；必须以本仓库代码/测试为准。

## 5. 验收（子技能产出后自检）

1. 代码是 TSX/TS，能在 `web/` 下通过 `tsc --noEmit`；
2. import 路径存在，导出名与 `web/src/modules/form-create/index.ts` 一致；
3. 设计器相关建议考虑了 MobX 刷新与 `ref` 时序；
4. 数据契约使用 `conf/fields`，接口走 `formDesignerApi`；
5. 若改了源码，附带 `node node_modules/vitest/vitest.mjs run --project=logic` 的验证说明。
