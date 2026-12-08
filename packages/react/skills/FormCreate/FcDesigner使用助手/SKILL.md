---
name: FcDesigner使用助手
description: 本仓库 React 移植版 FcDesigner（web/src/modules/form-create/designer）的使用手册：用 useRef<FcDesignerRef> + <FcDesigner /> 在设计态读写规则（setRule/getRule/getJson/getOption）、用 config 控显隐与权限（hiddenMenu/hiddenItem/allowDrag/componentPermission/showXxx）、扩展菜单与物料（addMenu/appendMenuItem/addComponent）、扩右侧面板（baseRule/componentRule/appendConfigData）、打开预览与切设备（openPreview/setDevice）、撤销重做与 SQL/HTML 导出。适用于 React 18 + antd 6 + TypeScript 页面里接入设计器、调用 ref 方法、配 config、加业务菜单/物料、排查 MobX 画布不刷新与 ref 时序问题。触发词：React、TSX、FcDesigner、FcDesignerRef、useRef、setRule、getRule、getJson、config、addComponent、addMenu、hiddenMenu、hiddenItem、allowDrag、componentPermission、openPreview、setDevice。不负责装依赖（FcDesigner安装助手）、改移植源码（FcDesigner二开助手）、运行态 rule/option 写法（FormCreate使用助手）。
metadata:
  version: "2.0.0"
  domain: form-create-designer-react
---

# FcDesigner使用助手

`<FcDesigner>` 是 `web/src/modules/form-create/designer` 里的 **React 组件**，对外只有两样东西：**props**（含 `config`）和 **`ref`**（`FcDesignerRef`）。本技能就讲这两样怎么用、能改什么、边界在哪。

- 全量手册：`AGENTS.md`（一次性加载）。
- 单主题：`rules/*.md`（按 Quick Reference 取 1～2 个）。
- 签名权威口径：`references/types.md`。
- 排障：`references/faq-runtime.md`。

## 何时应用

命中以下任一项就用本技能：

- 页面里要放设计器：`useRef<FcDesignerRef>` + `<FcDesigner ref={ref} height config footerHandle />`。
- 用 `ref` 做导入导出：`setRule` / `getRule` / `getJson` / `setOption` / `getOption`。
- 用 `config` 改行为：显隐、权限、拖拽限制、面板项、默认值。
- 加业务菜单或物料：`addMenu` / `appendMenuItem` / `addComponent`。
- 扩右侧面板：`baseRule` / `componentRule` / `validateRule` / `formRule` / `appendConfigData`。
- 预览、设备切换、撤销重做、清空、SQL/HTML 导出。
- 「`ref` 是 null」「`setRule` 后画布不刷新」「改了 config 没反应」这类使用态排障。

**不适用**（交给兄弟技能）：

| 问题 | 去哪 |
|---|---|
| 依赖、入口、白屏、样式、路由、antd 版本 | `FcDesigner安装助手` |
| 运行态 `rule` / `option` 写法、联动、校验、序列化语义 | `FormCreate使用助手` |
| 改移植源码：加物料文件、改面板实现、改默认规则、测试 | `FcDesigner二开助手` |

## 最小可运行示例

```tsx
import { useEffect, useRef } from 'react';
import { Button } from 'antd';
import { FcDesigner, decodeConf, decodeFields, encodeConf, encodeFields } from '../../modules/form-create';
import type { FcDesignerRef } from '../../modules/form-create';

const config = {
  showSaveBtn: false,        // 用 footerHandle 自己的保存按钮
  fieldReadonly: false,      // 字段 ID 可编辑（默认只读）
  hiddenItem: ['table', 'tabs'],
  formOptions: { form: { layout: 'vertical' } },
};

export function DesignerPage(props: { conf?: string; fields?: string[] }) {
  const ref = useRef<FcDesignerRef>(null);

  // 回显：等 ref 就绪（setOption 先于 setRule）
  useEffect(() => {
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const init = () => {
      const designer = ref.current;
      if (!designer) {
        if (tries++ < 40) timer = setTimeout(init, 50);
        return;
      }
      if (props.conf) designer.setOption(decodeConf(props.conf));
      if (props.fields) designer.setRule(decodeFields(props.fields));
    };
    timer = setTimeout(init, 0);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [props.conf, props.fields]);

  const save = () => {
    const designer = ref.current;
    if (!designer) return;
    const payload = {
      conf: encodeConf(designer.getOption()),     // string
      fields: encodeFields(designer.getRule()),   // string[]
    };
    console.log(payload);
  };

  return (
    <FcDesigner
      ref={ref}
      height="90vh"
      config={config}
      footerHandle={<Button size="small" type="primary" onClick={save}>保存</Button>}
      onSave={({ rule, options }) => console.log(rule, options)}
    />
  );
}
```

> 仓库无 `@` 别名；`'../../modules/...'` 按你文件所在层级调整。

## Quick Reference（按需加载）

| 文件 | 一句话 |
|---|---|
| `rules/ref-overview.md` | ref 方法全表、调用时机、副作用、bundle-only 方法 |
| `rules/config-visibility.md` | `showXxx` / `hiddenMenu` / `hiddenItem` 与未消费键清单 |
| `rules/config-drag-perm.md` | `allowDrag` / `denyDrag` / `checkDrag` / `componentPermission` / 拦截钩子 |
| `rules/config-form-meta.md` | 面板项显隐、`formOptions`、字段 ID 与 `switchType` |
| `rules/extend-menu-component.md` | `addMenu` 系列、物料形态、两种 `addComponent` |
| `rules/panel-base-component-rule.md` | `baseRule` / `componentRule` / `appendConfigData` / 字段路径 |
| `rules/default-rule-global.md` | `updateDefaultRule` / `option.global` / `parser` 的四层边界 |
| `rules/event-designer.md` | 设计器回调、规则事件、哪些回调不触发 |
| `rules/api-message.md` | 消息/确认（antd 6 上下文提示；运行态无 `api.message`） |
| `rules/stack-element-antd.md` | antd 6 属性差异与 `type → 组件` 映射 |
| `rules/data-save-parse.md` | `conf` / `fields`、编解码、函数序列化 |
| `rules/proto-global.md` | 全局入口：`designerForm`、工具函数、多语言、全局数据 |
| `rules/adv-code-snippets.md` | 22 段可运行示例（模板中心、权限、菜单、预览、命令式渲染…） |
| `references/types.md` | `FcDesignerProps` / `FcDesignerRef` / rule / option / config 类型 |
| `references/faq-runtime.md` | 白屏、ref 未就绪、MobX 不刷新、antd 6、create 时序 |

## 必须记住的六条

1. **导入点**：**推荐模块根出口** `.../modules/form-create`（已导出 `FcDesigner`、`FcDesignerProps`、`FcDesignerRef`、`FormRuntime`、`designerForm` 与编解码函数）；`.../designer` 与 `.../designer/FcDesigner` 是等价写法。三者都是**具名导出**（只有直连组件文件另带 `default`）。
2. **调用时机**：render 期 `ref.current` 一定是 `null`；用 `useEffect` + `setTimeout` 重试 + `?.`。
3. **config 只读一次**：挂载后再传新 `config` 不生效 → 换 `key` 重挂（会丢编辑内容）。
4. **落库用 `encodeConf` + `encodeFields`**：`getJson()` 是整数组字符串，与 `fields: string[]` 不同构。
5. **画布不刷新**：先 `setRule(JSON.parse(getJson()))` 重建规则对象（新对象 → 新 ctx）；`refreshCanvasTree()` 在 bundle 上。
6. **默认值分层**：`updateDefaultRule` 只影响新拖入；老数据靠 `loadRule`（二开）或 `option.global` 兜底。

## 默认值与显隐的默认值（最容易配错的两个）

| 键 | 默认 | 想要相反效果 |
|---|---|---|
| `showSaveBtn` | **`false`**（隐藏） | 传 `true` 用内置保存按钮 |
| `fieldReadonly` | **只读** | 传 `false` 让字段 ID 可编辑 |
| `nameReadonly` | **只读** | 传 `false` 让组件名可编辑 |
| `showPreviewBtn` / `showDevice` / `showInputData` | `true` | 传 `false` 隐藏 |
| `hiddenDragMenu` / `hiddenDragBtn` | `false` | 传 `true` 隐藏拖拽操作区/把手 |

## 标准工作流

1. **归类**：使用类（导入导出/预览/设备） / 管控类（config 显隐权限） / 扩展类（菜单、物料、面板）。
2. **核对签名**：`references/types.md`（方法名与键名以代码为准，别按印象写）。
3. **写最小示例**：先给可运行 TSX，再解释原理；配置类必须给完整 `config` 对象与默认值说明。
4. **说清边界**：生效范围（新拖入 / 历史数据 / 运行态）、副作用（清空选中、重建面板、丢编辑内容）。
5. **给验证步骤**：`getJson()` 结构 → `setRule` 回显 → `openPreview()` 打开并提交。

## 输出模板（回答时使用）

1. **目标确认**：要改的是 `props` / `ref` / `config` / 扩展点中的哪一个。
2. **改动方案**：文件 + 关键代码位置 + 调用顺序。
3. **代码片段**：TSX，含 `useRef` 与空值兜底。
4. **验证步骤**：具体到点哪里、看什么。
5. **风险与回滚**：是否影响历史 `fields`、是否会丢编辑内容。

## 完整文档

- 全量：`AGENTS.md`
- 类型：`references/types.md`
- 排障：`references/faq-runtime.md`
- 主题：`rules/*.md`
