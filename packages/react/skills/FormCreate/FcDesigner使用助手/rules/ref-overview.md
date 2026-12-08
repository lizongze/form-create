# ref 与实例方法总览（React）

## 1. 拿到 ref

```tsx
import { useRef } from 'react';
import { FcDesigner } from '<相对>/modules/form-create/designer';
import type { FcDesignerRef } from '<相对>/modules/form-create/designer';

const designerRef = useRef<FcDesignerRef>(null);

<FcDesigner ref={designerRef} height="90vh" config={config} />;
```

- `FcDesignerRef` 是 `forwardRef` + `useImperativeHandle` 暴露的**全部**对外方法，没有隐藏方法。
- 没有全局单例、没有插件安装、没有 `getInstance()`：**一个 `<FcDesigner>` 对应一个 ref**。

## 2. 调用时机（最容易踩的一条）

| 时机 | `ref.current` | 能否调用 |
|---|---|---|
| render 期间 | `null` | 不能（`useImperativeHandle` 在提交阶段才赋值） |
| `useEffect` 首次执行 | 通常已就绪 | 可以，但要用 `?.` 并容忍为空 |
| 条件渲染 / Modal 内 / 懒加载 | 可能仍为 `null` | 用「`setTimeout` + 重试」等它出现 |
| 事件回调（点击/提交） | 已就绪 | 可以 |

```tsx
useEffect(() => {
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const init = () => {
    const designer = designerRef.current;
    if (!designer) {
      if (tries++ < 40) timer = setTimeout(init, 50);   // 最多等 2s
      return;
    }
    designer.setOption(option);
    designer.setRule(rules);
  };
  timer = setTimeout(init, 0);
  return () => {
    if (timer) clearTimeout(timer);
  };
}, [option, rules]);
```

> 这段就是 `pages/FormDesignerPage.tsx` 的真实写法（它的 demo 分支即用此策略回填示例规则）。

## 3. 高频链路

| 目标 | 调用顺序 |
|---|---|
| 回显 | `setOption(decodeConf(conf))` → `setRule(decodeFields(fields))` |
| 导出到后端 | `encodeConf(getOption())` + `encodeFields(getRule())` |
| 只看 JSON | `getJson()`（整个规则数组）/ `getOption()`（对象） |
| 新增物料 | `addMenu(...)` → `addComponent(dragRule)` → 用户拖入 / `clickMenu` |
| 选中字段 | `triggerActive(rule)`（也可传 `field` / `name` / `_fc_id` 字符串） |
| 隐藏字段 | `toolHidden(rule)` |
| 删除 / 复制 / 新增同款 | `toolHandle(rule, 'delete' \| 'copy' \| 'create' \| 'addChild')` |
| 撤销 / 重做 | `undo()` / `redo()`（记录上限 20 条，写操作节流 3s） |
| 预览 | `openPreview()` |
| 设备 | `setDevice('pc' \| 'pad' \| 'mobile')` |
| 清空 | `clearDragRule()`（会触发 `onClear`） |
| 保存（内置按钮同路径） | `save()` → `onSave({ rule, options })` |
| 导出 SQL | `getSQL()` / `getSQLDiff(oldSql)` / `refreshSQL()` |
| 导出 HTML | `getHtml()` |

## 4. 副作用清单（调用前先知道会改什么）

| 方法 | 副作用 |
|---|---|
| `setRule` | 重建画布根规则、**清空当前选中**、重算结构树（`updateTree` 延迟 300ms） |
| `setOption` | 重写 `formOptions`（与 `config.formOptions` 合并）、重置「录入数据」的 `formData` |
| `setDevice` | 切画布宽度档位 + `emit('changeDevice')` |
| `triggerActive` | 重建右栏面板（`state.activeTab = 'props'`）、把规则写进四个面板的 `api` 映射 |
| `clearDragRule` | `setRule([])` + 记一条操作记录 + `emit('clear')` |
| `undo` / `redo` | 用历史记录里的 `rule` + `formData` 整体替换（等同一次 `setRule`），并清空选中 |
| `addComponent` | 写 `dragRuleList` 并 `appendMenuItem` 到物料声明的 `menu` 分组 |
| `setMenuItem` / `appendMenuItem` / `removeMenuItem` | 直接改左栏 `menuList()`（本地数组，不触发持久化） |

## 5. 不在 ref 上的能力

以下方法在**状态 bundle**上（`createDesignerState()` 的返回值），需要时：

1. 自己 `createDesignerState()`（二开/测试场景），或
2. 开发态用 `window.__fcDesigner`（`FcDesigner` 在 `import.meta.env.DEV` 下挂的调试入口），或
3. 按 `FcDesigner二开助手` 扩 `FcDesignerRef`。

| 能力 | 方法 |
|---|---|
| option 的其它形态 | `getOptions()`、`getOptionsJson()` |
| 结构树 | `getDescription()`、`getFormDescription()` |
| 选中态 | `clearActiveRule()` |
| 录入数据 | `openInputData(flag?)`、`inputSave()`、`inputReset()`、`inputClear()` |
| 预览 | `closePreview()`、`copyCode(text)` |
| 操作记录 | `prevOperationRecord()`、`nextOperationRecord()` |
| 物料点击 | `clickMenu(menu)` |
| 配置 | `getConfig(key, def?)`、`configFormOrderStyle()` |
| 菜单 | `menuList()`、`removeMenu(name)` |
| 画布刷新 | `refreshCanvas()`、`refreshCanvasTree()` |
| 快捷键 / 粘贴 | `bindHotkey(event)`、`bindPaste(content)`（**未接线**，需自行调用） |

完整清单与签名见 **`references/types.md`** §3、§10。

## 6. `getJson` 与 `getOptionsJson` 别混用

| 方法 | 返回 | 落库形态 |
|---|---|---|
| `getJson()` | 整个规则**数组**的 JSON 字符串 | 与 `fields: string[]` **不同构** |
| `encodeFields(getRule())` | `string[]`（每个顶层 rule 一个字符串） | 就是 `fields` |
| `getOption()` | option 对象 | 交给 `encodeConf` |
| `getOptionsJson()` | option **对象**的 JSON 字符串 | 与 `conf` 同构（但只有 bundle 上有） |

保存到后端请统一用 `encodeConf` / `encodeFields`（见 `data-save-parse.md`）。

## 7. 排障

- 报 `Cannot read properties of null`：没判空就调方法 → 全部改 `designerRef.current?.xxx()` 或提前 `return`。
- 调了没反应：先确认拿到的是**当前**实例（热更新/条件渲染后旧 ref 可能已失效）。
- `setRule` 后画布没变：见 `references/faq-runtime.md` §5（MobX 刷新）。

## 关联

- 方法签名与配置键：`references/types.md`
- 显隐/权限/面板扩展：`config-*.md`、`panel-base-component-rule.md`
- 保存回显：`data-save-parse.md`
- 刷新与白屏：`references/faq-runtime.md`
