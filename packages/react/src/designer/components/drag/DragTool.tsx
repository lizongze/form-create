/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/DragTool.vue`（235 行）。
 *
 * 画布上每个规则的"操作外壳"：
 * - 选中态（`fcx.active === id`），点击外壳把 active 设为当前 id；
 * - 左侧移动把手（`._fd-drag-btn`，`dragBtn !== false` 时显示，仅 active 可见）；
 * - 右侧操作按钮：新增（`create`，仅子容器有 children 时）、复制（`copy`）、加子级（`addChild`）、
 *   删除（`delete`），受 `handleBtn`（true/数组/false）与 `designer.getPermission(rule)` 双重约束；
 * - `mask` 显示遮罩、`hidden` 显示"隐藏"标记；
 * - 嵌套 `dragTool` 上下文让子工具知道父级是否有 children（决定是否显示 create 按钮）。
 *
 * React 差异：`slot name="handle"/default` → `handle`/`children` 两个 props；`provide/inject` →
 * 两层 context（`DragToolContext` 父工具、`FcxContext` 选中态）；`$emit` → 回调 props。
 * 拖拽把手的 listeners 由外层 `DragBox` 通过 `DragItemContext` 注入（保持"只能拖把手"的语义）。
 */
import { createContext, forwardRef, useContext } from 'react';
import type { ReactNode } from 'react';

import { useDesigner, useDesignerT } from '../../designerState';
import { useDragItem } from './DragBox';
import { isBtnVisible, normalizeHandleBtn, resolveActiveRule } from './util';

export interface DragToolContextValue {
  hasChildren?: boolean;
}

export const DragToolContext = createContext<DragToolContextValue | null>(null);

export interface FcxContextValue {
  active: string;
  setActive: (id: string) => void;
}

export const FcxContext = createContext<FcxContextValue | null>(null);

export interface DragToolProps {
  dragBtn?: boolean;
  children?: ReactNode;
  mask?: boolean;
  hidden?: boolean;
  handleBtn?: boolean | string[];
  formCreateInject?: any;
  unique?: string;
  only?: boolean;
  handle?: ReactNode;
  onActive?: (payload?: any) => void;
  onCreate?: () => void;
  onCopy?: () => void;
  onAddChild?: () => void;
  onDelete?: () => void;
  className?: string;
}


export const DragTool = forwardRef<HTMLDivElement, DragToolProps>(function DragTool(props, ref) {
  const designer = useDesigner();
  const t = useDesignerT();
  const parentTool = useContext(DragToolContext);
  const fcx = useContext(FcxContext);
  const dragItem = useDragItem();

  const id = props.unique || (props.formCreateInject && props.formCreateInject.id) || '';
  const isCreate = parentTool ? !!props.children : false;
  const btns = normalizeHandleBtn(props.handleBtn);
  const hiddenMenu = designer.hiddenDragMenu;
  const hiddenBtn = designer.hiddenDragBtn;

  const rule = props.formCreateInject && props.formCreateInject.rule;
  const permission: any =
    rule && designer.getPermission ? designer.getPermission(rule) || {} : {};

  const show = (key: string, condition: boolean) => isBtnVisible(key, btns, condition, permission);

  const active = () => {
    if (!fcx) return;
    if (fcx.active === id) return;
    fcx.setActive(id);
    const wrapperRule = props.formCreateInject && props.formCreateInject.rule;
    // 激活交给规则自己的 on.active：canvas 规则由 makeRule 注入处理器（inside 变体选父规则、
    // 普通变体选 children[0]），TableView 这类自绘容器用它做单元格选中。
    // 直接替它调 toolActive 会取错规则 —— children[0] 可能是 DragTool/DragBox 包装规则（没有 _menu），
    // 非法值写进 activeRule 后右侧面板读 `_menu.*` 崩溃（「表格布局」双击后点另一格可复现）。
    if (typeof props.onActive === 'function') {
      props.onActive({ self: wrapperRule });
      return;
    }
    const target = resolveActiveRule(wrapperRule);
    if (target && target._menu && designer.toolActive) {
      designer.toolActive(target);
    }
  };

  const isActive = fcx ? fcx.active === id : false;

  return (
    <div
      ref={(node) => {
        if (typeof ref === 'function') ref(node);
        else if (ref) (ref as any).current = node;
      }}
      className={'_fd-drag-tool' + (isActive ? ' active' : '') + (props.className ? ' ' + props.className : '')}
      onClick={(e) => {
        e.stopPropagation();
        active();
      }}
    >
      {props.mask ? <div className="_fd-drag-mask" /> : null}
      {props.hidden ? (
        <div className="_fd-drag-hidden">
          <i className="fc-icon icon-eye-close" /> {t('props.hide')}
        </div>
      ) : null}
      {!hiddenBtn && permission.move !== false ? (
        <div className="_fd-drag-l" onClick={(e) => e.stopPropagation()}>
          {props.dragBtn !== false ? (
            <div
              className="_fd-drag-btn"
              ref={dragItem ? dragItem.setActivatorNodeRef : undefined}
              style={{ cursor: 'move', display: isActive ? undefined : 'none' }}
              {...(dragItem ? dragItem.attributes : {})}
              {...(dragItem ? dragItem.listeners : {})}
            >
              <i className="fc-icon icon-move" />
            </div>
          ) : null}
        </div>
      ) : null}
      {btns !== false && !hiddenMenu && permission.dragMenu !== false ? (
        <div className="_fd-drag-r">
          {props.handle !== undefined && props.handle !== null ? (
            props.handle
          ) : (
            <>
              {props.formCreateInject && isCreate && show('create', !!props.children) ? (
                <div className="_fd-drag-btn" onClick={(e) => { e.stopPropagation(); props.onCreate && props.onCreate(); }}>
                  <i className="fc-icon icon-add" />
                </div>
              ) : null}
              {!props.only && show('copy', true) ? (
                <div className="_fd-drag-btn" onClick={(e) => { e.stopPropagation(); props.onCopy && props.onCopy(); }}>
                  <i className="fc-icon icon-copy" />
                </div>
              ) : null}
              {props.formCreateInject && show('addChild', !!(props.formCreateInject && props.children)) ? (
                <div className="_fd-drag-btn" onClick={(e) => { e.stopPropagation(); props.onAddChild && props.onAddChild(); }}>
                  <i className="fc-icon icon-add-child" />
                </div>
              ) : null}
              {show('delete', true) ? (
                <div className="_fd-drag-btn _fd-drag-danger" onClick={(e) => { e.stopPropagation(); props.onDelete && props.onDelete(); }}>
                  <i className="fc-icon icon-delete" />
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
      <DragToolContext.Provider value={{ hasChildren: !!props.children }}>
        {props.children}
      </DragToolContext.Provider>
    </div>
  );
});

DragTool.displayName = 'DragTool';

export default DragTool;
