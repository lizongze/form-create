# FcDesigner二开助手 · 本地模块二开手册

**版本** 2.0.0（React 移植版源码二开）
维护范围：`skills/FormCreate/FcDesigner二开助手/**`。二开对象：`web/src/modules/form-create/**`。

> 本文档供 Agent 一次性加载「改本仓库 React 移植源码」的完整口径：目录职责、物料六步、面板与视图、MobX 排查、拖拽容器、测试与提交。`SKILL.md` 是入口与分流，`references/module-map.md` 是符号级索引。

---

## 0. 一句话结论

设计器 = **物料配置（`designer/config/rule/*.ts`）** + **状态与规则装配（`designer/state.ts`）** + **面板（`designer/panels.tsx` + `designer/components/*`）** + **画布拖拽（`designer/components/drag/*`）** + **运行时渲染（`antd/*` + 自定义组件）**。绝大多数需求是「加一份物料配置 + 确认运行态怎么画 + 可能加一个面板控件 + 一条 logic 测试」，不需要碰 `core/**`。

本模块是上游移植版（来源 commit 与逐批映射见 `web/src/modules/form-create/README.md`、`doc/technical/form-create库移植计划.md`）：规则/面板语义与上游 Vue 版一致，但插件安装、模板语法、UI 库分支都不适用。

---

## 1. 事实基线

| 项 | 值（写文档/回答时必须与此一致） |
|---|---|
| 模块根 | `web/src/modules/form-create/`，唯一出口 `index.ts`（另有 `designer/index.ts` 设计器子出口） |
| 栈 | React 18.3 + antd 6.x + TypeScript 5.6 + Vite 5；`mobx` 7.1.8 + `mobx-react-lite` 5.1.4 |
| 包管理 | pnpm，命令在 `web/` 下执行 |
| 状态层 | `designer/state.ts` 的 `createDesignerState(config, { t, locale, emit })`；`observable(obj, {}, { deep: false })` |
| 两个表单实例 | `designer/utils/form.ts`：`viewForm`（预览/运行）、`designerForm = viewForm.factory()`（画布与属性面板） |
| 物料数 | 44 个（43 个上游 + 1 个业务「表单项」`fcFormItem`），`config.test.tsx` 与 `state.test.ts` 用 44 卡住 |
| 数据契约 | `conf`（option JSON 字符串）+ `fields`（每个顶层 rule 一个 JSON 字符串）；编解码 `antd/conf.ts` |
| 后端存储 | `form_designer_form`（草稿）/ `form_designer_version`（发布快照）/ `form_designer_field` / `form_designer_data`；填报链路见 `doc/technical/动态表单填报与流程触发.md` |
| 测试 | vitest 四档（logic / dom / slow / integration），档位由 `web/vitest.config.ts` 的 `test.projects` 定义 |
| 许可 | 上游 MIT；改代码保留文件头来源注释，不删版权信息 |

---

## 2. 目录地图与文件职责

```
web/src/modules/form-create/
├── index.ts                     唯一出口：utils/core/antd/designer 命名空间、FormRuntime、
│                                conf 编解码、formDesignerApi、5 个业务页面、designerForm
├── README.md                    来源、批次、转译约定、已确认的上游怪行为（保留不修）
├── utils/                       纯函数：deepExtend/deepSet/mergeProps/toCase/json(parseFn/toJson)/uniqueId/mitt…
├── core/
│   ├── reactivity.ts            MobX → reactive/ref/computed/watch/effect/nextTick/markRaw 适配
│   ├── factory/                 parser / creator / maker / node / manager / context（规则 ↔ 节点）
│   ├── frame/                   FormCreate 工厂、表单实例与 63 个 API、fetch、语言、attrs
│   ├── handler/                 装载 / 取值 / 校验 / 联动 / 生命周期 / 注入 / 输入
│   ├── render/                  ctx → React 元素（缓存、插槽、wrap、modelField）
│   └── components/              FcForm 外壳 + fragment
├── antd/
│   ├── alias.ts                 type → 组件名（aInput / aSelect / fcUpload / fcFrame / fcGroup / fcSubForm）
│   ├── components.ts            antd 组件表 + antdCompat props 清洗
│   ├── parsers/                 取值转换器（input/checkbox/radio/select/date/time/range/tree/transfer/upload/hidden/row；radio、select 与 checkbox 共用实现）
│   ├── manager.ts / maker.ts / api.ts / config.ts / modelFields.ts
│   ├── conf.ts                  encodeConf/encodeFields/decodeConf/decodeFields/parseFormData/buildFormData
│   └── components/              FcUpload / FcFrame / FcSubForm / FcGroup / FcFormItem / AntdFormShell
├── designer/
│   ├── FcDesigner.tsx           主壳：observer + forwardRef，uiSnapshot，对外 FcDesignerRef
│   ├── state.ts                 createDesignerState：全部设计器状态与行为（2,200 行）
│   ├── designerState.tsx        面板上下文 useDesigner/useDesignerT，字段值适配 fieldValue/emitFieldValue
│   ├── panels.tsx               PanelForm + Base/Props/Style/Validate/Form/Event + PANEL_COMPONENTS
│   ├── config/
│   │   ├── index.ts             ruleList（注册顺序）+ defaultDrag（未知 type 兜底）
│   │   ├── menu.ts              4 个左栏分组 main/subform/aide/layout
│   │   ├── rule/*.ts            44 个物料配置
│   │   └── base/{field,form,style,validate}.ts   右侧四个默认面板的规则
│   ├── components/
│   │   ├── index.ts             registerDesignerComponents()、addComponent(id, runtime, canvasView)
│   │   ├── *.tsx                面板内控件（FieldInput/TypeSelect/Struct/Fn*/EventConfig/FetchConfig/…）
│   │   ├── style/*.tsx          样式面板控件（13 个）
│   │   ├── table|tableForm|tree/*  表格视图、表格表单、结构树
│   │   └── drag/               拖拽：容器与条目（DragBox）、画布外壳（DragTool）、纯逻辑（util）、画布级上下文
│   ├── shell/{LeftModuleBar,MenuPanel,CanvasToolbar,RightPanel,PreviewModal}.tsx
│   ├── utils/                   localeProps/localeOptions/makeOptionsRule、规则树、SQL、模板、message
│   ├── locale/{zh-cn,en}.ts     设计器界面文案（纯数据）
│   └── style/{index.css,icon.css,fonts/fc-icons.woff}
├── runtime/                     FormRuntime（conf + fields → 表单）+ buildRuntimeProps 纯函数
├── pages/                       FormDesignerPage / FormListPage / FormFillPage / FormFillListPage / FormDataDetailPage
└── api/                         http.ts + formDesigner.ts（模块内自带，不 import web/src/api）
```

---

## 3. 改任何东西前必须知道的 6 件事

### 3.1 规则的运行时键（会落库）

`type`、`field`、`title`、`info`、`name`、`$required`、`props`、`children`、`effect`、`options`、`validate`、`control`、`on`、`computed`、`hidden`、`display`、`wrap`、`style`、`class`、`id`、`slot`、`modelField`。其中 `$required`（不是 `required`）、`modelField` 是契约键，**不许改名**。

### 3.2 设计态标记（只在设计器内部活着，导出前会被剥掉）

| 标记 | 含义 | 谁写 |
|---|---|---|
| `_fc_drag_tag` | 物料名；`setRule` 靠它反查 `dragRuleList`，从而恢复右侧面板 | `makeRule` |
| `_fc_id` | 规则实例 id（`id_` + uniqueId），选中态与面板 key 用它 | `makeRule` |
| `_menu` | 物料配置快照 + `_menu._get()` 取回规则 | `makeRule` |
| `_config` | 拖拽壳（`DragBox`）上的物料配置引用 | `makeRule` |
| `DragTool` / `DragBox` | 画布外壳规则 | `makeRule` / `makeDragRule` |
| `_control` / `_hidden` / `_display` / `_on` / `_computed` / `_hook` | 面板编辑中的镜像字段，导出时还原成无下划线键 | `loadRule` / `handleChange` |
| `__fc__` | 运行时上下文（parent/children/api），**不进 `fields`** | 渲染层 |
| `__json` / `__origin` / `__emit` / `_clone` / `__ctrl` | 函数序列化与深拷贝的内部约定 | `utils/json.ts`、`utils/deepExtend.ts` |

### 3.3 `makeRule()` 做了什么（`state.ts`）

1. `let rule = _rule || config.rule({ t })`；
2. `config.updateDefaultRule[config.name]` **只在 `!_rule` 时**生效：函数则 `updateRule(rule)`，对象则 `mergeProps([rule, 深拷贝])`（先删 `children`/`component`）；
3. `rule._menu = { ...config }`，并挂 `_menu._get = () => rule`；
4. 补 `_fc_id`、`name`；
5. `config.component` → `rule.component`；补 `_computed`、`effect`；
6. `config.input === true` 且无 `field` → `field = uniqueId()`；
7. `config.languageKey` → `mergeOptions({ languageKey })`（写进 `formOptions.language` 空位）；
8. 补 `display: true` / `hidden: false` / `children: []`，清理空的 `wrap.labelCol`；
9. `_fc_drag_tag = config.name`；
10. `config.drag` → `children = [DragBox(...)]`（容器内列表）；`config.children` + `childrenLen`（默认 1）→ 自动造子规则；
11. `config.inside` → 把自身塞进 `DragTool` 外壳；`config.tool === false` → 原样返回；否则整体包一层 `DragTool`。

### 3.4 载入与导出

- `setRule(rules)`：字符串走 `parseJson`，否则深拷贝 → `loadRule(list)` → 重置 `activeRule` → `setTopChildren` → `updateTree()`。
- `loadRule(rules, pConfig, template)`：字符串规则原样保留（文本节点）；按 `_fc_drag_tag` → `type` 找配置，找不到用 `defaultDrag(rule)` 并把 `_fc_drag_tag` 置 `'_'`；**依次调用 `config.loadRule(rule)`（历史数据迁移点）**、递归 `children`、把 `control/computed/on/hidden/display/hook` 挪到 `_` 前缀、处理 `slot`，最后 `makeRule(config, rule)`。
- `getRule()`：取 `state.dragForm.rule[0].children` → `parseRule`：剥 `DragBox`/`DragTool`，还原 `_` 前缀键，删 `key`/`component`/`_menu`、`__` 前缀键、空数组空对象、`props` 里的 `null`；`_fc_drag_tag === '_'`（未知物料）才删除，真实物料的 `_fc_drag_tag` **保留**——这是二次编辑能找回物料配置的依据。
- `getJson()`：`designerForm.toJson(getRule())`；函数被包成 `[[FORM-CREATE-PREFIX-…-FORM-CREATE-SUFFIX]]`，并有 `$FN:` / `$FNX:` / `$EXEC:` / `$GLOBAL:` 四种快捷写法（`utils/json.ts`）。
- **导出统一走 `getRule()` / `getJson()`**，不要手写 `JSON.stringify(state.children)`（会把 `DragTool`/`_menu`/`_fc_id` 带进库）。

### 3.5 数据契约

`encodeConf(getOption())` + `encodeFields(getRule())` 落库；回显 `setOption(decodeConf(conf))` + `setRule(decodeFields(fields))`（`pages/FormDesignerPage.tsx:98-129` 就是这条链路）。三条不变量（`doc/technical/表单设计器移植计划.md` §4.3）：I1 未知键透传、I2 只写已知键、I3 往返等价。改 `parseRule`/`encode*` 会直接动到存量数据，必须同时跑 `antd/integration.test.tsx` 与 `designer/golden.test.ts`。

### 3.6 两条注册通道（最容易漏）

| 通道 | 注册什么 | 入口 |
|---|---|---|
| **设计态** | 物料进左栏与 `dragRuleList`（可拖、可选中、有右侧面板） | `designer/config/index.ts` 的 `ruleList`（`createDesignerState` 初始化时 `ruleList.forEach(registerComponent)`），或运行时 `ref.addComponent(config)` / `designer.addComponent(...)` |
| **运行态** | `type` 能渲染出真实组件 | `antd/alias.ts` + `antd/components.ts`（antd 组件），或 `designer/components/index.ts` 的 `addComponent(id, runtime, canvasView)`（自定义 React 组件，同时注册进 `viewForm` 与 `designerForm`） |

`component(name)` 会同时注册 `name` 与首字母小写形式（`toCase`），并 `delete aliasMap[name]`；所以**不要用与内置别名同名的裸名**（例：注册 `Upload` 会删掉 `upload → fcUpload` 别名，`components.ts` 因此统一用 `aUpload` / `fcUpload`）。

---

## 4. 新增一个物料：完整六步

### 4.1 建配置文件 `designer/config/rule/<name>.ts`

最小模板（照 `input.ts` / `formItem.ts` 的写法，路径层级必须与实际目录一致）：

```ts
/**
 * 业务物料：评分说明（`scoreNote`）。
 * 与 input 的区别：拖入即带 maxlength=50 与固定 placeholder。
 */
import { uniqueId } from '../../../utils';        // form-create/utils
import { localeProps } from '../../utils';        // designer/utils

const name = 'scoreNote';
const label = '评分说明';

export default {
  menu: 'main',                 // 左栏分组：main / subform / aide / layout
  icon: 'icon-input',           // designer/style/icon.css 里的类名
  label,
  name,
  input: true,                  // 是输入型物料：无 field 时自动分配 field，且出现在基础面板
  event: ['change', 'blur'],    // 事件面板候选
  validate: ['string'],         // 校验面板候选
  sqlType: 'string',            // 供 SQL 导出；也可以是 (rule) => ...
  rule({ t }: any) {
    return {
      type: name,               // 运行态靠它找组件（见 4.6）
      field: uniqueId(),
      title: t('com.scoreNote.name') || label,
      info: '',
      $required: false,
      props: { maxlength: 50, placeholder: '' },
    };
  },
  props(_: any, { t }: any) {
    return localeProps(t, name + '.props', [
      { type: 'switch', field: 'disabled' },
      { type: 'inputNumber', field: 'maxlength', props: { min: 0 } },
      { type: 'input', field: 'placeholder' },
    ]);
  },
};
```

配置对象可用字段（按 `state.ts` 实际读取顺序）：

| 字段 | 类型 | 作用 |
|---|---|---|
| `name` | string | 物料唯一名，同时是 `_fc_drag_tag` |
| `label` / `icon` / `menu` | string | 左栏显示（`menu` 缺省则不进左栏，只作为子级被父容器吸入，如 `col`/`tabPane`/`tableFormColumn`） |
| `rule({ t })` | fn | 拖入时的默认规则 |
| `props(rule, { t, api })` | fn | 右侧属性面板的编辑器规则数组 |
| `input` | bool | 输入型物料（自动 `field`、参与基础面板/校验面板） |
| `event` / `validate` / `sqlType` | array / array / string\|fn | 事件候选、校验候选、SQL 类型 |
| `watch` | `{ [字段]: ({ field, value, api, rule, ctx }) => void }` | 面板字段变化后的联动（例：`select.ts` 的 `multiple` 重设 `rule.key`） |
| `drag` / `inside` / `dragBtn` / `mask` / `handleBtn` | bool | 容器与外壳行为（见 §7） |
| `children` / `childrenLen` | string / number | 容器默认子物料与个数 |
| `only` / `maxChildren` / `allowDragTo` / `allowDrag` / `denyDrag` | bool / number / … | 拖拽与数量限制 |
| `tool` | bool | `false` = 不要 `DragTool` 外壳（纯装饰物料） |
| `component` | any | 规则上写死 `component`（高级） |
| `languageKey` | string[] | 多语言键，自动写进 `formOptions.language` |
| `loadRule(rule)` / `parseRule(rule)` | fn | 载入迁移 / 导出改写（成对出现） |
| `subForm` | `'array' \| 'object'` | 声明为子表单容器（`group.ts` / `subForm.ts` / `tableForm.ts`） |
| `hiddenBaseField` | string[] | 基础面板里额外隐藏的字段名 |

### 4.2 写 `rule()`

- 必须有 `type`（运行态组件名）、`field`（用 `uniqueId()`，不要 `Date.now()`）、`title`、`$required`、`props`。
- `props` 里放**拖入即生效**的默认值（`input` 的 `maxlength`、`select` 的 `options`）。
- 子表单/容器要带 `children: []`。
- `rule()` 里不要读 `state`；需要上下文时用入参 `{ t }`。

### 4.3 写 `props()`

- 返回「编辑器规则数组」，每项 `{ type, field, title, value?, props?, options?, control?, children? }`。
- 用 `localeProps(t, name + '.props', [...])` 包一层，标题自动取 `com.<name>.props.<field>`，缺文案时回落 `title`。
- 选项类用 `localeOptions(t, [...])`；下拉/多选的数据源直接复用 `makeOptionsRule(t, 'options')` / `makeTreeOptionsRule(...)`（不要自己写一套）。
- 必填项用 `makeRequiredRule()`（`field: 'formCreate$required'`），不要自己拼 `$required` 面板。
- **面板字段名必须与运行态组件消费的 props 同名**，否则「面板能改、运行态没反应」。
- 面板字段变化后的联动写在物料 `watch`，不要塞进面板 `onChange`。

### 4.4 左栏分组与图标

- 分组固定 4 个（`designer/config/menu.ts`）：`main`（基础组件）、`subform`（子表单组件）、`aide`（辅助组件）、`layout`（布局组件）。新增分组要在 `menu.ts` 加一项并在物料 `menu` 里引用，同时检查 `designer/locale/zh-cn.ts` 的 `menu.<name>` 文案（缺文案会回落 `group.title`）。
- 图标是 `designer/style/icon.css` 的类名（`icon-input` / `icon-select` / `icon-form-item` …），没有对应图标就先复用同类图标，不要改 `icon.css`。
- 左栏顺序 = `ruleList` 中同组物料的先后顺序；要调整顺序就调 `config/index.ts` 的数组，不要排序 `menu.list`（它由注册顺序 push 出来）。

### 4.5 默认规则的三层，别混用

| 改动位置 | 生效范围 | 说明 |
|---|---|---|
| 物料 `rule()` | 新拖入 + 新建 | 最常用的「默认值」入口 |
| `config.updateDefaultRule[name]` | 新拖入（`makeRule` 的 `_rule` 为空时才走） | 业务侧不改源码的覆盖手段；函数式或对象式（对象会 `mergeProps`，且忽略 `children`/`component`） |
| 物料 `loadRule(rule)` | 每次 `setRule` 载入历史 `fields` | **唯一能补历史数据的源码位置**；只补缺省值，不要改语义 |
| 运行态 `option.global` / `parser` | 每次渲染 | 兜底手段，不写库；优先级低于规则自身 `props` |

结论：**「改了默认规则但历史表单没变」是设计如此**，不是 bug。回答时必须先说明生效范围，再给迁移方案。

### 4.6 让运行态能画出来（三选一）

1. **复用已有 `type`**（最省事）：`rule()` 返回 `type: 'input'`，物料只是「预设了属性的输入框」。`_fc_drag_tag` 仍是本物料名，二次编辑不会丢配置。
2. **新 `type` 映射到 antd 组件**：在 `antd/alias.ts` 加 `scoreNote: 'aScoreNote'`，再在 `antd/components.ts` 的 `RAW_COMPONENTS` 里加 `aScoreNote`（antd 组件会自动过 `antdCompat` 的 props 清洗）。
3. **自定义 React 组件**：在 `designer/components/index.ts` 的 `registerDesignerComponents()` 里
   ```ts
   addComponent('ScoreNote', ScoreNoteRuntime, ScoreNoteCanvasView);
   // 实际效果：viewForm 用第 2 参（预览/填报），designerForm 用第 3 参（画布）；
   // 省略第 3 参时画布也用运行态组件。
   ```
   然后 `rule()` 的 `type` 用 `'ScoreNote'`。需要独立取值/显示时，运行态组件从 props 拿 `value`/`onChange`（或表单给的 `modelValue`/`onUpdateValue`），用 `designerState.tsx` 的 `fieldValue` / `emitFieldValue` 兼容两种绑定。

### 4.7 注册与验收

1. `designer/config/index.ts`：`import scoreNote from './rule/scoreNote';` 并加入 `ruleList`（放同组物料附近，决定左栏顺序）。
2. 若要出现在运行态预览：完成 §4.6 的第 2/3 步。
3. 更新计数断言：`designer/config/config.test.tsx` 断言 `ruleList` 长度 44 且 name 唯一，`designer/state.test.ts` 断言 `dragRuleList` 44 —— 新增物料后同步改成 45（并确认没有同名）。
4. 跑：`node node_modules/vitest/vitest.mjs run --project=logic src/modules/form-create`，再按需 `--project=dom`。
5. 手验路径：拖入 → 右侧面板出现新字段 → 改属性 → 画布即时变化 → `getJson()` 里 `type`/`props` 正确 → `setRule(getJson())` 回显后面板仍是新物料（不是兜底 `defaultDrag`）。

---

## 5. 新增 / 改写面板与设计器视图

### 5.1 右侧面板骨架（`designer/panels.tsx`）

- `PanelForm` 是唯一渲染入口：`designerForm.create(rule, { ...option, el: host }, { value, disabled, onChange, onUpdateModelValue, onRemoveField, onReady })`，把 api 写回 `state[formKey].api`。
- 重建条件：`[formKey, ruleCount, activeId, JSON.stringify(props.option)]`；值同步走 `api.setValue(props.value)`（依赖 `JSON.stringify(props.value)`）。**同一物料换选中项时规则条数不变**，所以必须靠 `activeId`（当前 `activeRule._fc_id`）触发重建——删掉它就会出现「换选中项后右栏还是上一个组件」。
- 六个区块由 `PANEL_COMPONENTS` 暴露：`base` / `props` / `style` / `validate` / `form` / `event`，`RightPanel` 按 `state.activeTab` 与 `configFormOrderStyle()` 决定挂载。
- 面板字段值如何落到规则：`handleChange(key, field, value)`（`propChange` → `key='props'`，`baseChange` → `key=''`）。字段路径约定：

| 面板 `field` | 写入位置 |
|---|---|
| `field` / `title` / `_control` | `rule.field` / `rule.title` / `rule._control`（导出时还原为 `control`） |
| `formCreateXxx` | `rule.xxx`（首字母小写） |
| `formCreateProps>xxx` / `formCreateStyle>xxx` / `formCreateWrap>labelCol>style>width` | `rule.props.xxx` / `rule.style.xxx` / `rule.wrap.labelCol.style.width` |
| `formCreateChild` | `rule.children[0]`（子规则宿主） |
| `_submitBtn>show` / `formCreateFormName` | `formOptions._submitBtn.show` / `formOptions.form.*`（表单面板） |

### 5.2 新增面板内控件

1. 写 `designer/components/Xxx.tsx`：函数组件，props 支持 `value` + `onChange`（antd 绑定）与 `modelValue` + `onUpdateValue`（单独渲染），取/写值用 `designerState.tsx` 的 `fieldValue(props, def)` / `emitFieldValue(props, value)`；文案用 `useDesignerT()`。
2. 在 `designer/components/index.ts` 的 `registerDesignerComponents()` 里 `designerForm.component('Xxx', Xxx);`（只在画布/面板用，不进运行态）。
3. 在物料 `props()` 里用 `{ type: 'Xxx', field: 'foo' }` 引用。
4. 需要设计师上下文（`activeRule`、`getConfig`、`toolActive`）时用 `useDesigner()`，不要层层传 props。
5. 组件若还会被预览用到，改用 `addComponent`（同时注册 `viewForm`）。

### 5.3 画布视图 vs 运行态组件

- 画布上的物料外观由 `designerForm` 渲染：默认直接用 `rule.type` 对应的 antd 组件；要专门的外观就 `addComponent(id, runtime, canvasView)` 传第 3 参（例：`addComponent('FcTable', FcTable, TableView)`）。
- 画布外壳（选中框、遮罩、移动把手、复制/删除/加子级按钮）由 `DragTool` 提供，物料不需要自己实现；需要额外按钮时给物料配置 `handleBtn` 或权限，而不是在视图里硬塞。
- 预览/填报由 `viewForm` 渲染（`FcDesigner` 里 `ViewForm`），`runtime/FormRuntime.tsx` 也是这条线。

### 5.4 面板扩展的 config 入口（不改源码就能加字段）

| 入口 | 作用 | 位置 |
|---|---|---|
| `config.baseRule` / `formRule` / `validateRule` | 给基础/表单/校验面板加规则（`{ rule, append }`） | `state.setBaseRuleConfig` 等 |
| `config.componentRule[name]` / `componentRule.default` | 给指定物料 / 全部物料的属性面板加规则 | `getPropsRule` |
| `config.appendConfigData` | 函数 `(rule) => data` 或字段路径数组：让面板拿到非标准字段的值 | `updateRuleFormData` |
| `config.hiddenItemConfig` / `disabledItemConfig` / `hiddenFormConfig` / `disabledFormConfig` | 面板字段批量隐藏/禁用 | `toolActive` / `formMounted` |

---

## 6. MobX、响应式与「画布不刷新」

### 6.1 三条硬约定

1. 设计器状态是 `observable(obj, {}, { deep: false })`：**第一层属性**可观察，嵌套对象内部字段**不会**被追踪。改嵌套要整体替换：`state.propsForm = { ...state.propsForm, value }`、`state.children = observable.array(next, { deep: false })`。
2. 列表一律 `observable.array(list, { deep: false })`（`makeChildren`）：只有 observable 数组的 `splice/push` 才会通知。普通数组改了不会重渲染。
3. 渲染由 `designer/FcDesigner.tsx` 的 `observer` 驱动，它渲染时**读过**的 observable 才会触发重渲染；子组件（`MenuPanel` / `RightPanel` / `panels.tsx`）没有各自包 `observer`，靠父级重渲染。因此新增「应该驱动界面」的状态必须进 `uiSnapshot`：

```ts
const uiSnapshot = [
  state.activeMenuTab, state.activeTab, state.activeModule,
  state.preview.state, state.inputForm.state,
  state.hiddenLeft, state.hiddenRight, state.device,
  state.activeRule, state.activeId, state.version,
];
```

### 6.2 排查顺序（照着走，别猜）

| 步 | 检查 | 现象与结论 |
|---|---|---|
| 1 | 读状态的地方在哪个组件？该组件是 `observer` 吗？父级 `uiSnapshot` 读到这个字段了吗？ | 都没读 → 值变了但没人订阅，加进 `uiSnapshot` 或把子组件包成 `observer` |
| 2 | 改的是嵌套字段还是整体替换？ | `state.a.b = x` 不通知（`deep: false`）→ 改成 `state.a = { ...state.a, b: x }` |
| 3 | 改的是普通数组还是 `observable.array`？ | `menuList()` 返回普通数组（`deepCopy(menus)`），改 `group.hidden` 不会刷新——`MenuPanel` 的折叠因此放在组件本地 `useState` |
| 4 | 画布列表变了没有 `refreshCanvas()` / `refreshCanvasTree()`？ | 缺 `state.version++` 与 `dragForm.api.refresh()`，画布保持旧 vnode |
| 5 | 变化发生在容器内层列表？ | 内层 `DragBox` 复用旧 ctx → 用 `refreshCanvasTree()`，或 `setRule(getJson())` 重建整棵树（新规则对象 → 新 ctx） |

`refreshCanvas()` = `state.version = (state.version || 0) + 1` + `state.dragForm.api.refresh()`（未就绪时静默忽略）。
`refreshCanvasTree()` = `setTopChildren(state.children)` + `refreshCanvas()`（重建 `dragForm.rule` 根规则）。

### 6.3 四个已确认的踩坑（都在源码注释里记着）

| 踩坑 | 根因 | 正确做法 |
|---|---|---|
| 换选中组件后右栏仍显示上一个 | `PanelForm` 重建依赖里只有 `ruleCount`，同类物料条数相同 | 保留 `activeId = activeRule._fc_id` 依赖 |
| 左侧分组折叠不动 | `menuList()` 是普通数组，MobX 不追踪 `group.hidden` | 组件本地 `useState`（`MenuPanel` 现状） |
| 拖进容器不显示 | 内层列表是普通数组，且容器 `DragBox` 缓存了 ctx | `setTopChildren` 重建根规则 / `refreshCanvasTree()` |
| 跨容器搬完内层容器空白 | `updateTree` 只更新树，不重建 vnode | `setRule(getJson())`（跨容器分支就是这么做的） |

### 6.4 写状态的反例与正例

```ts
// 错：嵌套字段赋值，deep:false 不通知
state.formOptions.form = { ...state.formOptions.form, layout: 'vertical' }; // 整体替换才对，但还要看有没有人读
state.propsForm.value.field = 1;

// 对：整体替换 + 走既有入口
state.propsForm = { ...state.propsForm, value: { ...state.propsForm.value, field: 1 } };
state.children = observable.array(next, { deep: false });
bundle.refreshCanvasTree();
```

> 改规则的 `props` 时不需要手写替换：走 `handleChange` / `propChange`（面板）或 `state.dragForm.api.sync(rule)`（`propRemoveField` 已有先例），它们负责写规则与操作记录。

---

## 7. 拖拽容器扩展

### 7.1 容器物料的字段

| 字段 | 含义 |
|---|---|
| `drag: true` | 容器内有可排序列表（`makeRule` 生成 `DragBox`，`children` 变成画布列表） |
| `inside: true` | 容器自身被包进 `DragTool`（`col`、`tabPane`、`collapseItem` 这类「格子」） |
| `inside: false` + `drag: true` | 独立容器块（`group`、`subForm`、`tableForm`、`fcFormItem`、`card`、`table`） |
| `dragBtn: false` | 不显示移动把手（`col` 用） |
| `mask: false` | 不显示遮罩 |
| `children` | 默认子物料名（`row → col`、`tabs → aTabPane`、`collapse → aCollapsePanel`、`tableForm → tableFormColumn`） |
| `childrenLen` | 默认造几个子规则（缺省 1） |
| `only: true` | 整张表单只允许一个（`checkOnly` 扫 `treeInfo`） |
| `maxChildren` | 容器容量上限（跨容器拖入时由拖拽入口拦截） |
| `allowDragTo` / `allowDrag` / `denyDrag` | 落点/来源限制，统一走 `checkAllowDrag` |

### 7.2 单一 `DndContext` 的注册协议（`designer/components/drag/`）

- 画布只有一个 `DndContext`（`DesignerDragProvider`），`DragBox` 不自己造上下文（`external === false` 时除外，表格单元格用）。
- `DragBox` 通过 `useDragDroppable(containerId, { kind: 'container', length })` 声明落区，并向 `DragRegistry` 注册句柄：
  `getList()`（返回**最新**列表引用，内部用 `itemsRef` 保证 `setRule` 重建后不落到旧数组）、`getMenu()`、`getSlot()`、`getEl()`（按指针位置判定最深容器）、`moveWithin(from, to)`、`onStart`、`onUnchoose`。
- 条目用 `useSortable`，`data = { kind: 'item', containerId, index }`；物料面板用 `useDraggable`，`data = { kind: 'menu', menu }`。
- 落点：`DesignerDragProvider.onDragEnd` 分三支——物料 → 容器（`designer.dragMenu`）、容器内排序（`resolveDropIndex` + `splice` + `refreshCanvasTree`）、跨容器（`checkAllowDrag` + `maxChildren` + 两侧 `splice` + `setRule(getJson())`）。
- 纯逻辑都在 `drag/util.ts`：`normalizeHandleBtn` / `isBtnVisible` / `dragItemId` / `moveItem` / `resolveDropIndex`，改行为优先改这里并补 logic 测试。

### 7.3 新增一个拖拽容器的检查清单

1. `drag: true`（有列表）与 `inside` 选对；`rule()` 返回 `children: []`。
2. 容器内默认子物料要么给 `children`（自动造），要么留空由用户拖入。
3. 子物料的 `allowDragTo` 与新容器名对齐（否则 `checkAllowDrag` 直接拒）。
4. 容量限制用 `maxChildren`，不要自己在 `watch` 里数。
5. 跨容器搬完后必须让画布重建（`setRule(getJson())` 或 `refreshCanvasTree()`），否则内层 `DragBox` 还挂在旧 ctx 上。
6. 加一条 logic 测试固定「允许/拒绝」判定（`checkAllowDrag` / `checkDrag` 是纯函数，可直接调 `createDesignerState()` 后调）。

### 7.4 常见故障

| 现象 | 先查 |
|---|---|
| 拖到容器里没反应 | 容器没注册（`getEl()` 为空 / `external === false`）、`checkAllowDrag` 拒了、指针落在 `_fd-form-item-design` 宿主外 |
| 排序位置差一位 | `resolveDropIndex` 的前/后半区判定；`onDragEnd` 的 `targetIndex > activeIndex ? -1` 修正 |
| 拖完数据没了 | 跨容器分支只改了列表没写操作记录/没 `updateTree` |
| 移动把手拖不动 | `dragBtn === false`、`hiddenDragBtn` 配置、`permission.move === false` |

---

## 8. 测试：logic 档与断言强度

### 8.1 命令（在 `web/` 下）

```bash
node node_modules/vitest/vitest.mjs run --project=logic      # 默认档，AI 每次改完都跑
node node_modules/vitest/vitest.mjs run --project=logic src/modules/form-create   # 只跑本模块
node node_modules/vitest/vitest.mjs run --project=dom         # 触及组件/页面渲染
node node_modules/vitest/vitest.mjs run --project=slow        # 只在改到慢路径
node node_modules/vitest/vitest.mjs run --project=integration # 只在改到请求层/预览协议
node node_modules/vitest/vitest.mjs run                      # 四档全量（交付前）
node node_modules/typescript/bin/tsc --noEmit                 # 类型检查
node scripts/test-audit.mjs                                   # 提交前自检
```

- 单档必须带 `--project`；不带会跑四档。
- **禁止修改 `web/vitest.config.ts` 的 `isolate`**（logic / integration 为 `true`，dom / slow 为 `false`）。

### 8.2 文件放哪（后缀即档位）

| 文件 | 档位 | 本模块例子 |
|---|---|---|
| `*.test.ts` | logic | `designer/state.test.ts`、`designer/panels.test.ts`、`designer/components/drag/util.test.ts`、`designer/utils/sql.test.ts`、`core/reactivity.test.ts` |
| `*.test.tsx` | dom（SSR 冒烟） | `designer/config/config.test.tsx`、`designer/integration.test.tsx`、`antd/antd.test.tsx`、`antd/integration.test.tsx` |
| `*.slow.test.ts(x)` | slow | 单用例实测 > 1s（本模块目前无） |
| `*.integration.test.ts(x)` | integration | 需要真实请求层（本模块目前无） |

二开最常写的是 `state.test.ts` 这一类：`createDesignerState({}, { t: (k: string) => k })` 之后直接调 `makeRule` / `setRule` / `getJson` / `checkAllowDrag` / `dragMenu`，断言规则结构与导出 JSON。

### 8.3 断言强度与红线

- 断言到「能区分对错的最小集合」：精确值（`toBe` / `toEqual`）、关键字段（`toMatchObject`），单个 `it` 的 `expect` ≤ 5 条。
- 禁止：只有 `toBeTruthy()` / `not.toThrow()`（等于没测）、快照（`toMatchSnapshot`）、断言 `className`/`style`/像素、断言私有函数或内部调用顺序、用例间共享可变状态、`sleep`。
- 时间/随机/ID 必须可预测：`uniqueId()` 是递增计数器（`utils/uniqueId.ts`），断言用 `toMatch(/^id_/)` 或只比结构，不要断言具体值。
- 导出契约类改动优先断言 **JSON 字符串包含/不包含**：如 `getJson()` 含 `"_fc_drag_tag":"input"`、不含 `"_menu"`（`state.test.ts` 已有先例）。

### 8.4 `// @cost`

每个 `it` 上方写预估，跑过回填实测：

```ts
// @cost ~10ms
it('makeRule：补齐 _fc_id/name/_fc_drag_tag 与 _menu', () => { ... });
```

预估与实测相差 2 倍以上要修正；超 1s 迁 `*.slow.test.ts` 并写慢因；没有 `@cost` 视为未完成。

### 8.5 二开典型用例清单

| 改动 | 必测 |
|---|---|
| 新增/改物料 | `ruleList` 数量与唯一性；`rule()` 结构；`props()` 返回数组；新 `type` 能渲染（dom 档 `renderToStaticMarkup` 断言 `ant-*` 类名） |
| 改默认规则 | 新拖入拿到新默认值；`updateDefaultRule` 只在新建生效；`loadRule` 能补历史 |
| 改面板 | `buildPanelOptions`；面板字段 → `rule` 的落点（`formCreateProps>x` 等）；`PANEL_COMPONENTS` 键不变 |
| 改 MobX/画布 | `setRule(JSON.parse(getJson()))` 往返；`refreshCanvasTree` 后 `dragForm.rule[0].type === 'DragBox'`；嵌套容器导出后子规则仍在 `props.rule` |
| 改拖拽 | `resolveDropIndex` / `moveItem` / `checkAllowDrag` 的纯逻辑；跨容器后的列表内容 |

---

## 9. 提交约定

- 提交信息 `<type>: <中文说明>`，`type ∈ {feat, fix, refactor, docs, test, chore}`；一个任务一次提交，独立改动分开提交。
- 只 `git add -- <本次明确路径>`；禁止 `git add -A` / `git add .` / `git commit -a`。提交前 `git status --short` 自查。
- 不提交 `node_modules`、`dist`、截图、日志、临时脚本。
- 推送、改写历史、rebase 由用户执行。
- 改到共享文件（`web/package.json`、路由、权限清单、`doc/**`、`AGENTS.md`）时，由主智能体单点修改，二开任务只动 `web/src/modules/form-create/**`。

---

## 10. 已知差异与不要改的地方

### 10.1 明确不做 / 已知降级（写结论时不要说成「缺失」）

| 项 | 现状 |
|---|---|
| AI 面板 | 上游约 2,200 行，**不移植**；主壳里没有入口 |
| 图表物料 | 上游本就没有，不新增、不引依赖 |
| 其它 UI 适配线 | 只保留 antd 一条 |
| 代码编辑器 | `FnEditor` / `HtmlEditor` 用 antd 输入组件替代上游代码编辑器（差异已记录） |
| 预览源码高亮 | 不引高亮库，预览用 `<pre>` 显示源码文本 |
| 英文语言包 | 有 `locale/en.ts`，但业务文案以中文为主 |
| 移动端设计 | 桌面端项目，不提供移动端预览 |

### 10.2 不要改的地方

| 位置 | 原因 |
|---|---|
| `core/**` 的既有语义（`render` 缓存、`wrap`、`handler` 生命周期、63 个 API 签名） | 运行时契约，改一处要跑全量 + 类型检查 |
| `antd/alias.ts` 的既有键与 `a`/`fc` 前缀 | `component()` 会 `delete aliasMap[name]`，裸名会删别名 |
| `designer/style/index.css`、`icon.css` 的类名 | 视觉契约（`_fc-*` / `_fd-*`）；改类名等于重做视觉 |
| `_fc_*` / `__*` 内部标记命名 | 落库数据与函数序列化依赖 |
| `index.ts` 的导出面 | 其他模块只依赖它；新增导出要评估兼容 |
| `web/vitest.config.ts` 的 `isolate`、四档划分 | 测试基础设施约定 |
| `designer/config/index.ts` 的物料顺序 | 决定左栏顺序；改顺序要同批调整测试计数 |

### 10.3 上游怪行为（保留，不修，已用测试固定）

- `handler/page.ts`：自动翻页是死路径（无人 emit 对应事件），只加载首批。
- `frame/util.toProps`：带横线的事件名取不到值。
- `handler` 里的事件名解析（`parseEmit`）：嵌套数组参数会抛错。

改这些等于改契约：先确认用户要的是「修 bug」而不是「保持移植一致」，并在回答里写明影响范围。

---

## 11. 输出模板

```md
## 目标与改动点
- `web/src/modules/form-create/designer/config/rule/x.ts`：新增物料 X（rule/props）
- `web/src/modules/form-create/designer/config/index.ts`：注册进 ruleList
- `.../antd/alias.ts`：type → 组件名（若需要）

## 生效范围
- 新拖入：…
- 已存 fields：…（是否要 loadRule 迁移）
- 运行态：…
- 导出形态：getRule() 里多/少什么键

## 验证
- `node node_modules/vitest/vitest.mjs run --project=logic src/modules/form-create`
- 新增用例：`designer/config/config.test.tsx`「44 个物料…」→ 45
- 手验：拖入 → 改属性 → getJson() → setRule() 回显

## 风险与回滚
- 风险：…
- 回滚：删除/还原上述 N 个文件（无数据迁移时不需要回滚脚本）
```

---

## 12. 维护约定

- 事实来源优先级：`web/src/modules/form-create` 源码与测试 > `doc/technical/form-create库移植计划.md` > 本文档。冲突时先改文档，不要在回答里「按印象」写。
- 上游升版时按目录映射跟 diff（`doc/technical/form-create库移植计划.md` §8），不要重写结构。
- 本文档只描述本仓库模块；不再记录外部仓库的克隆、分支、打包与 dist 相关内容（这些已随 React 移植版作废）。
