---
name: FcDesigner安装助手
description: 把本仓库的 FcDesigner（React + antd 6 移植版可视化表单设计器，web/src/modules/form-create/designer）接进 React/TSX 页面的接入与排障手册。覆盖：模块 import 路径、antd 6 先决条件、最小接入（FcDesigner + useRef<FcDesignerRef>）、config 常用项与默认值、ref 首屏时序、白屏/空白/样式不生效排错、验证清单。触发词：React、antd 6、FcDesigner、TSX、白屏、config、ref、web/src/modules/form-create、设计器接入。
metadata:
  version: "2.0.0"
  domain: fc-designer
---

# FcDesigner安装助手

把 `web/src/modules/form-create/designer` 里的 **React 组件版 FcDesigner** 接进业务页面的单一入口说明。

- 完整语义（props / config 全表 / ref 方法 / 时序 / 排障）见同目录 `AGENTS.md`。
- 依赖、Vite/TS、代理与身份头、路由、样式、报错对照见 `references/react-integration.md`。

## 何时应用

- 在 React + antd 6 项目里**第一次**渲染设计器：import 从哪来、props 怎么传、高度给多少。
- 设计器**白屏 / 画布空白 / 高度塌陷 / 图标变方块**。
- `ref.current` 为 `null`；`setRule` / `setOption` 不生效；首屏回显丢字段。
- 要加保存按钮、自定义工具条项、限制面板与物料、按需隐藏预览或设备切换。
- 设计器要放进弹窗 / 懒加载路由 / 受 loading 遮挡的容器（挂载时序敏感）。

不适用（转其它 skill）：

| 你的问题 | 去哪 |
| --- | --- |
| 写 `rule` / `option`、联动、校验、序列化语义 | `FormCreate使用助手` |
| 设计器方法细节、菜单与物料二次扩展、预览导出 | `FcDesigner使用助手` |
| 改移植源码（加物料、改面板、改默认规则） | `FcDesigner二开助手` |
| 运行时渲染（`conf` + `fields` → 可填报表单）、填报页 | `FormCreate安装助手` / `FormCreate使用助手` |

## 先决条件（缺一条就会出问题）

| 项 | 要求 | 说明 |
| --- | --- | --- |
| React | 18.3 | 组件用 `forwardRef` + `useImperativeHandle`，core 内部用 `createRoot` / `flushSync` |
| antd | **6.x**（本仓库 `^6.7.2`） | 模块直接用 6.x 属性（如 `destroyOnHidden`）；宿主是 5.x 会告警或渲染异常 |
| TS | 5.6，`strict: true` | `useRef<FcDesignerRef>(null)` 必须带类型参数 |
| 构建 | Vite 5 | 设计器 CSS 与图标字体按相对 `url()` 由 Vite 处理 |
| 依赖 | `mobx` + `mobx-react-lite`、`@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities`、`@ant-design/icons`、`dayjs` | 宿主已有；缺任何一个都会编译或渲染失败 |
| 路由 | `react-router-dom` 6.x | **仅当从根出口导入**（会连带加载 `pages/*`）；用 designer 子出口则不需要 |
| 样式 | 宿主入口引 `antd/dist/reset.css` | 设计器只自带自己的 CSS，不含 antd 样式 |
| 路径别名 | **无** `@` 别名 | 示例统一相对路径，按文件位置调整层级 |
| 不要装 | `@form-create/*`、`form-create`、`form-create-designer` | 本移植版不依赖上游包，装了也不会被用到 |

## 最小接入

放在 `web/src/pages/FormDesignerDemo.tsx`（从 `web/src/pages/` 到模块是 `../modules/form-create`）：

```tsx
import { useRef } from 'react';
import { Button } from 'antd';

import { FcDesigner, type FcDesignerRef } from '../modules/form-create';

export function FormDesignerDemo() {
  const designerRef = useRef<FcDesignerRef>(null);

  return (
    <FcDesigner
      ref={designerRef}
      height="90vh"
      footerHandle={
        <Button size="small" onClick={() => console.log(designerRef.current?.getJson())}>
          导出
        </Button>
      }
    />
  );
}
```

要点：

- **导入路径（三条都成立）**：根出口 `../modules/form-create`、designer 子出口 `../modules/form-create/designer`、直连文件 `.../designer/FcDesigner`。根出口会连带加载 `pages/*`，因此宿主需已装 `react-router-dom`；只接设计器时用子出口可完全避开。前两条都是**具名导出**（`import { FcDesigner, type FcDesignerRef }`，没有 default），只有直连的 `.../designer/FcDesigner` 文件带 default。
- **不需要**任何插件安装/全局注册；`<FcDesigner />` 就是普通 React 组件。
- **不需要**额外引 CSS：`FcDesigner.tsx` 内部 `import './styles'`，样式随组件加载。
- **不需要**手动装配 antd 适配层：`designer/utils/form.ts` 里已经用 `antdFormCreate()` 建好 `designerForm` / `viewForm`。

### 带首屏回显与保存的最小闭环

```tsx
import { useEffect, useRef } from 'react';
import { Button } from 'antd';

import {
  FcDesigner,
  type FcDesignerRef,
  decodeConf,
  decodeFields,
  encodeConf,
  encodeFields,
  formDesignerApi,
} from '../modules/form-create';

export function FormDesignerEdit({ formId }: { formId: number }) {
  const designerRef = useRef<FcDesignerRef>(null);

  useEffect(() => {
    let alive = true;
    formDesignerApi.getForm(formId).then((detail) => {
      if (!alive) return;
      // ref 可能还没挂上：放到宏任务里，并允许一次重试
      const apply = () => {
        const designer = designerRef.current;
        if (!designer) return false;
        designer.setOption(decodeConf(detail.conf || '{}'));
        designer.setRule(decodeFields(Array.isArray(detail.fields) ? detail.fields : []));
        return true;
      };
      if (!apply()) setTimeout(apply, 0);
    }).catch((e) => console.error('[form-designer] 加载失败', e));
    return () => { alive = false; };
  }, [formId]);

  const save = async () => {
    const designer = designerRef.current;
    if (!designer) return;
    await formDesignerApi.updateForm(formId, {
      name: '示例表单',
      conf: encodeConf(designer.getOption()),
      fields: encodeFields(designer.getRule()),
    });
  };

  return (
    <FcDesigner
      ref={designerRef}
      height="90vh"
      config={{ showSaveBtn: false }}
      footerHandle={<Button size="small" type="primary" onClick={save}>保存</Button>}
    />
  );
}
```

> 需要 toast 提示时用宿主已有的 antd `message`（本仓页面从 antd 的 `App` 上下文取上下文实例，见 `FormDesignerPage.tsx`）。

> 真实页面的写法见 `web/src/modules/form-create/pages/FormDesignerPage.tsx`：`setTimeout(init, 0)` 起手，`ref` 仍为空时按 50ms 重试（最多 40 次），保存走「弹窗填名称/代号 → `updateForm` → 可选 `publishForm`」。

## props 速查（以 `FcDesignerProps` 为准）

| prop | 类型 | 是否生效 | 说明 |
| --- | --- | --- | --- |
| `height` | `number \| string` | ✅ | 数字转 `Npx`，字符串原样；不传则 CSS `height:100%; min-height:500px` |
| `config` | `DesignerConfig` | ✅ | 面板/工具栏/默认规则的开关集合，**只在首次挂载时读取** |
| `footerHandle` | `ReactNode` | ✅ | 渲染在画布工具条右侧（放保存按钮的位置） |
| `handle` | `any[]` | ✅ | 工具条「更多」下拉项：`[{ label, handle }]`，点击调 `designer.triggerHandle(item)` |
| `locale` | `any` | ✅ | `'en'` / `{ name: 'en' }` / 带 `t(path, option)` 的对象；每次渲染通过 ref 生效 |
| `onActive` `onCreate` `onCopy` `onDelete` `onDrag` `onSave` `onClear` `onChangeDevice` `onCopyRule` `onPasteRule` `onSortUp` `onSortDown` `onPreviewSubmit` `onPreviewReset` `onInputData` | 回调 | ✅ | 设计器内部这些事件有真实触发点 |
| `header` `previewSlots` `menu` `mask` `onChangeField` | — | ⚠️ 未接线 | 类型里有、当前实现未渲染/未触发，不要依赖 |

## config 常用项

`config` 的键名与默认值以 `designer/state.ts`（`getConfigDefault`）与各组件的 `getConfig(...)` 为准：

| 分组 | 键 | 默认 | 效果 |
| --- | --- | --- | --- |
| 工具条 | `showSaveBtn` | `false` | 显示内置「保存」按钮（点击触发 `onSave`） |
| 工具条 | `showPreviewBtn` | `true` | 显示「预览」按钮（表单/组件/HTML/SQL 四页签） |
| 工具条 | `showDevice` | `true` | 显示 PC / 平板 / 移动 设备切换 |
| 工具条 | `showInputData` | `true` | 显示「录入数据」开关（右上角） |
| 左栏 | `showMenuBar` | `true` | 左侧模块条（组件 / 语言 / JSON） |
| 左栏 | `showLanguage` / `showJsonPreview` | `true` / `true` | 语言配置页、JSON 预览页 |
| 左栏 | `hiddenMenu` / `hiddenItem` | `[]` | 按名称隐藏菜单分组 / 物料 |
| 右栏 | `showConfig` | `true` | 整块右侧配置区 |
| 右栏 | `showFormConfig` | `true` | 「表单」页签（设为 `false` 只剩组件属性） |
| 右栏 | `showComponentName` | `true` | 组件名称输入框 |
| 右栏 | `nameReadonly` | `true`（传 `false` 才可编辑） | 组件名是否只读 |
| 右栏 | `fieldReadonly` | `true`（传 `false` 才可编辑） | 字段名（field）是否只读 |
| 右栏 | `showBaseForm` / `showPropsForm` / `showStyleForm` / `showEventForm` / `showValidateForm` / `showControl` | 均为 `true` | 五个分区块与联动配置 |
| 右栏 | `configFormOrder` | 上游默认顺序 | 右栏区块顺序（`base/props/style/event/validate`） |
| 行为 | `autoActive` | `true` | 拖入/新增后自动选中 |
| 行为 | `checkFieldUnique` | `true` | 字段名唯一性校验 |
| 行为 | `updateConfigOnBlur` | `true` | 属性面板失焦即写回（`false` 时改为即时） |
| 表单级 | `formOptions` | `{ form: { layout:'horizontal', labelAlign:'right', size:'middle', colon:false, labelCol:{style:{width:'125px'}}, wrapperCol:{span:24} } }` | 表单默认配置，保存/回显时与 `setOption` 合并 |
| 表单级 | `baseRule` / `componentRule` / `validateRule` / `formRule` | 无 | 覆盖默认规则（函数或数组） |
| 高级 | `allowDrag` / `denyDrag` / `componentPermission` / `beforeActiveRule` | 无 | 拖拽白名单、组件权限、激活前拦截 |
| 高级 | `localeOptions` / `fontFamily` / `previewTabs` | 内置中英文、8 个字体族、四页签 | 多语言选项、字体下拉、预览页签 |

三条硬约束：

1. **config 只在首次挂载读取**：`createDesignerState` 只在组件第一次渲染时执行，后续换 `config` 对象不会重建状态。要换配置就重新挂载（改 `key`）。
2. **config 里可以放函数**（`beforeActiveRule`、`checkDrag`、`baseRule` 等），但 `setRule` / `setOption` 传入的数据会被 JSON 序列化——那里不要放 DOM 节点、React 元素或循环引用。
3. **本仓库页面的默认口径**（`FormDesignerPage.tsx`）：`showSaveBtn: false` + `footerHandle` 放自己的保存按钮，`fieldReadonly: false` 允许改字段名，`formOptions` 把标签宽度改成 100px。

## ref 方法（`FcDesignerRef`）

| 类别 | 方法 |
| --- | --- |
| 读取 | `getOption()`、`getRule()`、`getJson()`、`getHtml()`、`getSQL()`、`getFormData()`、`getSQLDiff(oldSql?)` |
| 写入 | `setOption(opt)`、`setRule(rules)`、`setFormData(data)`、`setDevice(device)` |
| 规则操作 | `addComponent(component)`、`addDragRule(component)`、`undo()`、`redo()`、`clearDragRule()`、`triggerActive(rule)`、`toolHandle(rule, event)`、`toolHidden(rule)` |
| 菜单/物料 | `addMenu(menu)`、`setMenuItem(name, list)`、`appendMenuItem(name, item)`、`removeMenuItem(item)` |
| 面板/配置 | `setBaseRuleConfig(...)`、`setComponentRuleConfig(...)`、`setValidateRuleConfig(...)`、`setFormRuleConfig(...)` |
| 动作 | `save()`、`openPreview()`、`refreshSQL()` |

常见组合：

```tsx
// 存储（走后端契约）
const conf = encodeConf(designerRef.current!.getOption());   // JSON 字符串
const fields = encodeFields(designerRef.current!.getRule()); // 每字段一个 JSON 字符串

// 回显
designerRef.current!.setOption(decodeConf(conf));
designerRef.current!.setRule(decodeFields(fields));

// 导出 / 预览 / 撤销
designerRef.current?.getJson();        // 整个规则数组的 JSON 字符串
designerRef.current?.openPreview();
designerRef.current?.undo();
```

## 首屏与 ref 时序（最重要）

1. **ref 在首次 render 之后才可用**：`useImperativeHandle` 在提交阶段挂载，渲染期间 `designerRef.current` 一定是 `null`。不要在 render 体里调用任何方法。
2. **effect 里也可能为 `null`**：设计器被条件渲染（Modal 未打开、`loading` 遮罩、懒加载路由、`Suspense`）时，effect 先于子树挂载执行。
3. **推荐写法**：`setTimeout(fn, 0)` + 重试；真实页面用「最多 40 次 × 50ms」的轮询：

```tsx
useEffect(() => {
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const init = () => {
    const designer = designerRef.current;
    if (!designer) {
      if (tries++ < 40) timer = setTimeout(init, 50);
      return;
    }
    designer.setOption({ form: { layout: 'vertical' } });
    designer.setRule([{ type: 'input', field: 'name', title: '姓名', $required: true, props: {} }]);
  };
  timer = setTimeout(init, 0);
  return () => { if (timer) clearTimeout(timer); };
}, []);
```

4. **弹窗 / 预览里不要同步创建表单**：`designerForm.create()`（从 `../modules/form-create/designer/utils/form` 导入）内部用 `createRoot` + `flushSync` 同步渲染，直接在 effect 里调用会触发 React 告警甚至抛错。正确姿势是 `setTimeout(0)`，卸载时调 `api.__unmount()`：

```tsx
useEffect(() => {
  const host = hostRef.current;
  if (!host) return;
  host.innerHTML = '';
  // rule / option 由 decodeFields(fields) / decodeConf(conf) 得到
  const timer = setTimeout(() => {
    const api = designerForm.create(rule, { ...option, el: host, submitBtn: false });
    apiRef.current = api;
  }, 0);
  return () => {
    clearTimeout(timer);
    apiRef.current?.__unmount?.();
    host.innerHTML = '';
  };
}, [rule, option]);
```

参考实现：`designer/shell/PreviewModal.tsx`（预览弹窗）、`pages/FormDataDetailPage.tsx`（只读单据）、`pages/FormFillPage.tsx`（填报）。

5. **画布不刷新时**：`setRule` 之后若画布没变，用 `JSON.parse(getJson())` 重建一次规则对象再 `setRule`（设计器内部是 MobX observable，复用同一批对象可能不触发重绘）。

## 白屏 / 空白自查（按出现频率排序）

1. **antd 不是 6.x** → 组件属性不认、样式错位，控制台有 antd 版本相关告警。
2. **高度没给** → 父容器 `auto` 且没传 `height`，只剩 `min-height:500px`，看起来像"没渲染"。
3. **ref 未就绪就调方法** → 抛错后整块区域中断渲染；一律 `ref.current?.` 或先判空。
4. **`setRule` / `setOption` 里带了不可序列化值** → DOM、React 元素、循环引用在编码/深拷贝阶段丢字段或抛错。
5. **在 React 生命周期里同步 `designerForm.create()`** → `flushSync` 与提交阶段冲突，弹窗内表单空白。
6. **照搬上游发行版示例**（插件安装、从发行包 import、额外引 CSS、`<fc-designer>` 标签）→ 这些在本移植版全部不成立。

## 验证清单

- [ ] 页面能渲染：左侧模块条 + 物料面板、中间画布（空态提示）、右侧配置区三块都在。
- [ ] `height` 生效：设计器高度 = 传入值；不传时填充有高度的父容器。
- [ ] 无控制台报错：没有 antd 版本告警、没有 `flushSync` 告警、没有 CSS/字体 404。
- [ ] 点击左侧物料能在画布生成字段，右侧配置能改标题/属性。
- [ ] `setRule` 回显：字段顺序、标题、必填（`$required`）与存储数据一致。
- [ ] `getOption()` + `getRule()` 经 `encodeConf` / `encodeFields` 后能原样存回并再次回显。
- [ ] 保存按钮在工具条右侧（`footerHandle`），点击能拿到最新 `getOption()` / `getRule()`。
- [ ] 预览弹窗能打开，「表单」页签能真实渲染当前规则。
- [ ] 图标是字体图标而非方块；`_fc-designer` 类名在 DOM 上存在（说明样式已加载）。
- [ ] 弹窗/懒加载场景下重复打开-关闭不残留（`__unmount` 被调用、宿主 `innerHTML` 清空）。

## 排错表

| 现象 | 最可能原因 | 处理 |
| --- | --- | --- |
| 整块区域空白 | antd 版本不对 / CSS 没加载 / 父容器高度为 0 | 核对 `antd@^6`、确认 `_fc-designer` 在 DOM、给 `height` |
| 只有 500px 高 | 没传 `height`，父容器无高度 | 传 `height="90vh"` 或让父容器有确定高度 |
| `Failed to resolve import` / `Cannot find module` | 相对路径层级不对（如从 `web/src/pages/` 写成 `../form-create`） | 按文件位置调整：`web/src/pages/x.tsx` → `../modules/form-create` |
| `does not provide an export named 'Fcdesigner'` | 导出名拼错（大小写 / 少字母） | 用 `FcDesigner`（区分大小写）、类型用 `FcDesignerRef` |
| `does not provide an export named 'default'` | 用默认导入取组件（根出口与子出口都只有具名导出） | `import { FcDesigner } from '../modules/form-create'`；只有直连 `.../designer/FcDesigner` 才有 default |
| `Cannot read properties of null` | `ref.current` 为空 | 判空 + `setTimeout` 重试（见时序） |
| 弹窗里表单空白 | `create()` 在 effect 里同步调用 | `setTimeout(0)`，卸载 `__unmount()` |
| 保存后少字段 / 报循环引用 | rule/option 里有 DOM/元素/循环引用 | 只存可 JSON 化数据；`el` 交给 `create()` |
| 改了 `config` 没反应 | config 首次挂载后不再读取 | 改 `key` 重新挂载 |
| 字段名 / 组件名输入框是灰的 | `fieldReadonly` / `nameReadonly` 默认 `true` | 显式传 `{ fieldReadonly: false, nameReadonly: false }` |
| 拖拽物料没反应 | 缺 `@dnd-kit/*` 或物料被 `hiddenMenu` / `hiddenItem` 隐藏 | 补依赖、检查 config |
| 图标显示成方块 | 图标字体未打包（手工搬 CSS、静态 HTML 直开） | 用 Vite 从模块路径引组件 |
| 接口 401/403 | 缺 `X-Dev-User` 或身份无 `op:form-designer:*` | 看请求头与身份权限 |
| 控制台告警 `destroyOnClose` | 宿主 antd 5.x | 统一升到 `antd@^6.7.2` |

## 与上游 Vue 版官方 skill 的差异

- **接入形态**：上游是"安装 npm 包 / 拷贝发行目录 + 应用启动时注册设计器"，这里是**一个 React 组件**，`import` 后直接渲染，没有安装步骤。
- **UI 栈唯一**：只有 antd 6（React）；上游按 UI 库分支的那套写法在本仓库一律不适用。
- **方法调用**：上游示例用模板 ref 字符串（`this.$refs.designer`），这里用 `useRef<FcDesignerRef>(null)` + `ref.current?.xxx()`。
- **样式**：上游需要单独引发行包 CSS，这里 CSS 随组件自动加载。
- **数据契约不变**：`conf`（option JSON 字符串）+ `fields`（每字段一个 JSON 字符串）与上游一致，上游文档里 `rule` / `option` / `api` 的语义仍然成立。

## 本目录文件

| 文件 | 用途 |
| --- | --- |
| `SKILL.md` | 本文件：何时用、先决条件、最小接入、config 速查、验证清单、排错表 |
| `AGENTS.md` | 完整手册：props/config/ref 全表、生命周期、数据契约、路由、样式、排障 |
| `references/react-integration.md` | 接入细节：模块导入、peer 依赖、Vite/TS、代理与 `X-Dev-User`、路由、样式、报错对照 |
| `evals/evals.json` | React 场景评测用例（最小接入、config 限制、ref 时序、样式、保存闭环…） |
