# FcDesigner使用助手 · 文档结构说明

本文件说明本技能目录的组织方式与「按需加载」约定。它不描述任何安装/发行内容——本仓库的 FcDesigner 是 `web/src/modules/form-create/designer` 里的 React 组件。

---

## 1. 目标结构

```text
FcDesigner使用助手/
├── SKILL.md                 # 薄入口：何时用、Quick Reference、最小 TSX、必记六条
├── AGENTS.md                # 全量手册（一次性加载）：props/ref/config/扩展/React 特有点
├── SPLIT-PLAN.md            # 本文件：结构说明与维护约定
├── references/
│   ├── types.md             # 签名与字段权威口径（TS 声明 + 表）
│   └── faq-runtime.md       # 排障：白屏、ref、MobX、antd 6、create 时序
└── rules/
    ├── ref-overview.md                 # ref 方法、时机、副作用
    ├── config-visibility.md            # showXxx / hiddenMenu / hiddenItem
    ├── config-drag-perm.md             # allowDrag / denyDrag / componentPermission
    ├── config-form-meta.md             # 面板项显隐、formOptions、字段 ID
    ├── extend-menu-component.md        # addMenu 系列、物料、两种 addComponent
    ├── panel-base-component-rule.md    # baseRule / componentRule / appendConfigData
    ├── default-rule-global.md          # updateDefaultRule / option.global / parser
    ├── event-designer.md               # 设计器回调、规则事件
    ├── api-message.md                  # antd 6 提示与确认
    ├── stack-element-antd.md           # antd 6 属性与 type→组件映射
    ├── data-save-parse.md              # conf/fields 编解码
    ├── proto-global.md                 # designerForm、工具函数、多语言、全局数据
    └── adv-code-snippets.md            # 22 段示例汇编
```

---

## 2. 命名前缀（便于检索）

| 前缀 | 含义 | 文件 |
|---|---|---|
| `ref-` | 实例方法与调用时机 | `ref-overview` |
| `config-` | `config` 行为（显隐/权限/面板项） | `config-visibility`、`config-drag-perm`、`config-form-meta` |
| `extend-` | 菜单与物料扩展 | `extend-menu-component` |
| `panel-` | 右侧面板扩展 | `panel-base-component-rule` |
| `default-` | 默认值与运行时兜底 | `default-rule-global` |
| `event-` | 事件与回调 | `event-designer` |
| `api-` | 运行态 api 相关 | `api-message` |
| `stack-` | UI 栈（只有 antd 6） | `stack-element-antd` |
| `data-` | 序列化与保存 | `data-save-parse` |
| `proto-` | 全局入口 | `proto-global` |
| `adv-` | 示例汇编 | `adv-code-snippets` |

---

## 3. 加载顺序约定

1. 先读 `SKILL.md`：判断是否命中本技能、拿 Quick Reference。
2. 要写代码：查 `references/types.md` 对应签名，再取 1～2 个 `rules/*.md`。
3. 要解释「为什么没反应」：先 `references/faq-runtime.md`，再回 `AGENTS.md` 对应章节。
4. 需要完整上下文：直接读 `AGENTS.md`（约 30KB，结构与上面 rules 一一对应）。

**冲突时的优先级**：`web/src/modules/form-create` 代码与测试 > `references/types.md` > `AGENTS.md` > `rules/*.md` > 本文件。

---

## 4. 单一事实来源

| 主题 | 权威位置 |
|---|---|
| props / ref 方法签名 | `designer/FcDesigner.tsx` |
| config 键与默认值 | `designer/state.ts` 的 `DesignerConfig` / `getConfigDefault` |
| 面板控件读取的键 | `designer/shell/*`、`designer/components/*` |
| 数据契约 | `antd/conf.ts` + `doc/technical/表单设计器移植计划.md` §4 |
| 物料与菜单 | `designer/config/rule/*.ts`、`config/index.ts`、`config/menu.ts` |
| 运行时渲染 | `runtime/FormRuntime.tsx`、`antd/*` |

`rules/` 与 `AGENTS.md` 是**并行**材料（同一事实的两种粒度），修改时两处同步；如只改一处，以 `AGENTS.md` 为准并在下轮补齐 rules。

---

## 5. 维护约定

- **只写使用态**：源码级改动、物料文件、面板实现、测试约定归 `FcDesigner二开助手`。
- **不写安装态**：依赖、发行目录、CDN、路由挂载归 `FcDesigner安装助手`。
- **键名必须来自代码**：新增/删除 config 键、ref 方法时，同步 `references/types.md`、`AGENTS.md` 的表、以及 `SKILL.md` 的触发词。
- **「未接线」要显式写**：声明存在于类型、但实现没有读取点的键/属性/回调，必须在 `AGENTS.md`（§3.3、§5.7）与 `references/faq-runtime.md`（§12）保留，避免把不存在的能力教给用户。
- **示例必须能跑**：TSX 片段遵循仓库约定（相对路径、`useRef<FcDesignerRef>`、antd 6 属性），不出现其它框架写法。
- **evals 与文档同步**：`evals/evals.json` 的每条 expectation 都应能在文档里找到依据；改文档时抽查对应 eval。

---

## 6. 验收清单

- [x] 只看 `SKILL.md` 能在 1 分钟内定位到该读哪个 rule 文件。
- [x] 任意使用类问题可 1～2 个 rule + `types.md` 解决，或直接读 `AGENTS.md`。
- [x] `references/types.md` 的签名与 `FcDesigner.tsx` / `state.ts` 一致。
- [x] 文档中的示例全部是 TSX/TS，可直接粘进仓库。
- [x] 「未接线」的能力有清单，不会在示例里被当成可用能力。
- [x] `evals/evals.json` 为合法 JSON，覆盖导入导出、权限、菜单扩展、预览、ref 方法、MobX 刷新、antd 6、命令式渲染。
