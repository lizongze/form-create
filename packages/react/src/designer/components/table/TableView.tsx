/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/table/TableView.vue`（1,057 行，39 KB）。
 *
 * 画布上的表格编辑器（`fcTable` 的 designer 端组件；预览端是 `Table.tsx`）：
 * - 单元格选区（按下拖动成矩形；扩展合并块；右键菜单）；
 * - 合并 / 拆分 / 清空内容 / 批量删行删列 / 左插入列 / 右插入列 / 上插入行 / 下插入行；
 * - 行高列宽拖拽（document 级 mousemove，写回 `rule.style['r:c'].height|width`）；
 * - 双击空格插入文本物料；单元格样式面板（customActive + StyleConfig）；
 * - 单元格内规则列表用 DragBox（`external={false}`，容器内排序，不接入画布跨容器拖拽）。
 *
 * L1 说明：
 * - 结构计算全部在 `lattice.ts`（纯函数、单测覆盖）；本文件只做事件与渲染。
 * - 上游空单元格拖入时的"往前找最近非空格子"插入下标，这里退化为追加到末尾（`computeInsertIndex`），
 *   差异记录在交付说明，D7 收紧。
 * - 上游 `$refs['td_r:c']` 取 DOM 做尺寸测量；React 用 `data-fc-cell` 查询同一元素。
 */
import { useEffect, useMemo, useRef, useState } from 'react';

import DragTool from '../drag/DragTool';
import DragBox from '../drag/DragBox';
import { useDesigner, useDesignerT } from '../../designerState';
import { uniqueId } from '../../../utils';
import {
  buildDesignerLattice,
  computeInsertIndex,
  filterSelectionLayout,
  getSelectionPos,
  selectionRect,
} from './lattice';
import type { DesignerLatticeCell } from './lattice';

export interface TableViewProps {
  mini?: boolean;
  formStyle?: boolean;
  label?: string;
  width?: number | string;
  formCreateInject?: any;
  border?: boolean;
  borderWidth?: string;
  borderColor?: string;
  rule?: any;
  fcSlots?: Record<string, any>;
}

export function TableView(props: TableViewProps) {
  const designer: any = useDesigner();
  const fallbackT = useDesignerT();
  const t = (key: string) => (designer.t ? designer.t(key) : fallbackT(key));

  const rule = props.rule || { row: 1, col: 1 };
  const inject = props.formCreateInject || {};
  const children: any[] = inject.children || [];
  const fcSlots = props.fcSlots || {};

  const [selection, setSelection] = useState<string[]>([]);
  const [selectionPos, setSelectionPos] = useState<any>(null);
  const [visible, setVisible] = useState(false);
  const [menuPos, setMenuPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const [, setTick] = useState(0);
  const isSelecting = useRef<any>(null);
  const oldSelection = useRef<any>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const unique = useRef<Record<string, string>>({});
  const resize = useRef({ isResizing: false, startX: 0, startY: 0, startWidth: 0, startHeight: 0 });

  const refresh = () => setTick((v) => v + 1);

  const getUnique = (key: string) => {
    if (!unique.current[key]) unique.current[key] = uniqueId();
    return unique.current[key];
  };

  const initRule = () => {
    if (!rule.style) rule.style = {};
    if (!rule.class) rule.class = {};
    if (!rule.layout) rule.layout = [];
    if (!rule.row) rule.row = 1;
    if (!rule.col) rule.col = 1;
  };
  initRule();

  const lattice = useMemo<DesignerLatticeCell[][]>(() => {
    return buildDesignerLattice(rule, getUnique);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rule, rule.row, rule.col, JSON.stringify(rule.layout), JSON.stringify(rule.style)]);

  useEffect(() => {
    if (!inject.rule) return;
    if (!inject.rule.props) inject.rule.props = {};
    inject.rule.props.rule = rule;
  }, [rule, inject.rule]);

  const tableColor = () => {
    const border: Record<string, any> = {};
    if (props.border === false) {
      border.border = '0 none';
    } else {
      if (props.borderColor) border.borderColor = props.borderColor;
      if (props.borderWidth) border.borderWidth = props.borderWidth;
    }
    return border;
  };

  const hideMenu = () => setVisible(false);

  useEffect(() => {
    const onDocClick = () => hideMenu();
    document.addEventListener('click', onDocClick, true);
    return () => document.removeEventListener('click', onDocClick, true);
  }, []);

  const clearSelection = () => {
    isSelecting.current = null;
    oldSelection.current = null;
    setSelection([]);
    setSelectionPos(null);
  };

  const updateSelection = (pid: number, idx: number) => {
    const rect = selectionRect(isSelecting.current, { pid, idx });
    const pos = getSelectionPos(lattice, {
      startRow: rect[0].pid,
      startCol: rect[0].idx,
      endRow: rect[rect.length - 1].pid,
      endCol: rect[rect.length - 1].idx,
      selection: rect,
    });
    setSelectionPos(pos);
    setSelection(selectionRect({ pid: pos.startRow, idx: pos.startCol }, { pid: pos.endRow, idx: pos.endCol }, true));
  };

  const cellRules = (slotList: string[]) => children.filter((child: any) => child && slotList.indexOf(child.slot) > -1);

  const onMouseDown = (e: any, pid: number, idx: number) => {
    if (
      e.button === 0 &&
      !e.target.classList.contains('icon-move') &&
      !e.target.classList.contains('_fd-table-row-handle') &&
      !e.target.classList.contains('_fd-table-col-handle')
    ) {
      e.stopPropagation();
      e.preventDefault();
      if (visible) {
        setVisible(false);
      } else {
        isSelecting.current = { pid, idx };
        updateSelection(pid, idx);
      }
    }
  };

  const onMouseMove = (e: any, pid: number, idx: number) => {
    if (isSelecting.current) {
      e.stopPropagation();
      if (!oldSelection.current || oldSelection.current.pid !== pid || oldSelection.current.idx !== idx) {
        updateSelection(pid, idx);
        oldSelection.current = { pid, idx };
      }
    }
  };

  const onMouseUp = () => {
    isSelecting.current = null;
  };

  const onContextMenu = (e: any, pid: number, idx: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (selectionPos) {
      setVisible(true);
      setTimeout(() => {
        const menu = menuRef.current;
        const menuWidth = menu ? menu.offsetWidth : 0;
        const menuHeight = menu ? menu.offsetHeight : 0;
        const edge = 8;
        let left = e.clientX;
        let top = e.clientY;
        if (left + menuWidth + edge > window.innerWidth) left = window.innerWidth - menuWidth - edge;
        if (left < edge) left = edge;
        if (top + menuHeight + edge > window.innerHeight) top = e.clientY - menuHeight;
        if (top + menuHeight + edge > window.innerHeight) top = window.innerHeight - menuHeight - edge;
        if (top < edge) top = edge;
        setMenuPos({ left, top });
      }, 0);
    }
  };

  const onDblClick = (pid: number, idx: number) => {
    const slot = `${pid}:${idx}`;
    const flag = children.some((child: any) => child && child.slot === slot);
    if (!flag && designer.dragMenu) {
      designer.dragMenu({
        menu: designer.dragRuleList.text,
        children,
        index: children.length,
        slot,
      });
      refresh();
    }
  };

  const activeCell = ({ pid, idx }: { pid: number; idx: number }) => {
    const key = `${pid}:${idx}`;
    designer.customActive({
      name: 'fcTableGrid',
      onPaste: (pasteRule: any) => {
        let flag = false;
        children.forEach((child: any) => {
          if (child.slot === key) {
            flag = true;
            child.children.push(pasteRule);
          }
        });
        if (!flag) {
          pasteRule.slot = key;
          children.push(pasteRule);
        }
        refresh();
      },
      style: {
        formData: { style: rule.style[key] || {}, class: rule.class[key] || '' },
        change: (field: string, value: any) => {
          if (!value || Object.keys(value).length === 0) delete rule[field][key];
          else rule[field][key] = value;
          refresh();
        },
      },
    });
  };

  const rmSlot = (slot: Record<string, string>, rmSlotArr: string[]) => {
    const slotKey = Object.keys(slot);
    let del = 0;
    [...children].forEach((child: any, index: number) => {
      if (!child.slot) return;
      let idx;
      if (rmSlotArr.indexOf(child.slot) > -1) {
        children.splice(index - del, 1);
        del++;
      } else if ((idx = slotKey.indexOf(child.slot)) > -1) {
        child.slot = slot[slotKey[idx]];
      }
    });
    rmSlotArr.forEach((v) => {
      delete rule.style[v];
    });
    refresh();
  };

  const selectionStyle = () => {
    const first = selection[0];
    const oldStyle = { ...(rule.style[first] || {}) };
    const tempStyle = selection.reduce((acc: any, cur) => {
      acc[cur] = { ...(rule.style[cur] || {}) };
      return acc;
    }, {});
    designer.customActive({
      name: 'fcTableGrid',
      style: {
        formData: { style: oldStyle, class: rule.class[first] || '' },
        change: (field: string, value: any) => {
          selection.forEach((key) => {
            if (!value || Object.keys(value).length === 0) {
              delete rule[field][key];
            } else if (field === 'style') {
              const newStyle = { ...tempStyle[key] };
              Object.keys(value).forEach((k) => {
                if (value[k] !== oldStyle[k]) newStyle[k] = value[k];
              });
              rule[field][key] = newStyle;
            } else {
              rule[field][key] = value;
            }
          });
          refresh();
        },
      },
    });
  };

  const rmSelectionContent = () => {
    rmSlot({}, selection);
    setVisible(false);
  };

  const mergeSelection = (split: boolean) => {
    let layout = filterSelectionLayout(rule.layout || [], selectionPos);
    if (!split) {
      layout.push({
        top: selectionPos.startRow,
        left: selectionPos.startCol,
        row: selectionPos.endRow - selectionPos.startRow + 1,
        col: selectionPos.endCol - selectionPos.startCol + 1,
      });
      const slot: Record<string, string> = {};
      for (let index = selectionPos.startRow; index <= selectionPos.endRow; index++) {
        for (let idx = selectionPos.startCol; idx <= selectionPos.endCol; idx++) {
          slot[`${index}:${idx}`] = `${selectionPos.startRow}:${selectionPos.startCol}`;
        }
      }
      rmSlot(slot, []);
    }
    rule.layout = layout;
    setVisible(false);
    refresh();
  };

  const rmSelectionCol = () => {
    const len = selectionPos.endCol - selectionPos.startCol + 1;
    const slot: Record<string, string> = {};
    for (let index = 0; index < rule.row; index++) {
      for (let idx = selectionPos.endCol + 1; idx < rule.col; idx++) {
        slot[`${index}:${idx}`] = `${index}:${idx - len}`;
      }
    }
    const layout = filterSelectionLayout(rule.layout || [], selectionPos);
    layout.forEach((v: any) => {
      if (v.left > selectionPos.startCol) v.left -= len;
    });
    rule.layout = layout;
    if (rule.col - len <= 0) {
      children.splice(0, children.length);
    } else {
      rmSlot(
        slot,
        selectionRect({ pid: 0, idx: selectionPos.startCol }, { pid: rule.row, idx: selectionPos.endCol }, true),
      );
    }
    rule.col = Math.max(1, rule.col - len);
    clearSelection();
    setVisible(false);
    refresh();
  };

  const rmSelectionRow = () => {
    const len = selectionPos.endRow - selectionPos.startRow + 1;
    const slot: Record<string, string> = {};
    for (let index = selectionPos.endRow + 1; index < rule.row; index++) {
      for (let idx = 0; idx < rule.col; idx++) {
        slot[`${index}:${idx}`] = `${index - len}:${idx}`;
      }
    }
    const layout = filterSelectionLayout(rule.layout || [], selectionPos);
    layout.forEach((v: any) => {
      if (v.top > selectionPos.startRow) v.top -= len;
    });
    rule.layout = layout;
    if (rule.row - len <= 0) {
      children.splice(0, children.length);
    } else {
      rmSlot(
        slot,
        selectionRect({ pid: selectionPos.startRow, idx: 0 }, { pid: selectionPos.endRow, idx: rule.col }, true),
      );
    }
    rule.row = Math.max(1, rule.row - len);
    clearSelection();
    setVisible(false);
    refresh();
  };

  const addCol = (row: { pid: number; idx: number }, type?: number) => {
    clearSelection();
    rule.col++;
    (rule.layout || []).forEach((v: any) => {
      if (v.left > (type ? row.idx - 1 : row.idx)) v.left++;
    });
    if (type || row.idx < rule.col - 2) {
      const slot: Record<string, string> = {};
      for (let index = 0; index < rule.row; index++) {
        for (let idx = type ? row.idx - 1 : row.idx + 1; idx < rule.col - 1; idx++) {
          slot[`${index}:${idx}`] = `${index}:${idx + 1}`;
        }
      }
      const slotKey = Object.keys(slot);
      children.forEach((child: any) => {
        let idx;
        if (child.slot && (idx = slotKey.indexOf(child.slot)) > -1) child.slot = slot[slotKey[idx]];
      });
      slotKey.forEach((v) => {
        if (rule.style[v]) {
          rule.style[slot[v]] = rule.style[v];
          delete rule.style[v];
        }
      });
    }
    setVisible(false);
    refresh();
  };

  const addRow = (row: { pid: number; idx: number }, type?: number) => {
    clearSelection();
    rule.row++;
    (rule.layout || []).forEach((v: any) => {
      if (v.top > (type ? row.pid - 1 : row.pid)) v.top++;
    });
    if (type || row.pid < rule.row - 2) {
      const slot: Record<string, string> = {};
      for (let index = type ? row.pid - 1 : row.pid + 1; index < rule.row; index++) {
        for (let idx = 0; idx < rule.col; idx++) {
          slot[`${index}:${idx}`] = `${index + 1}:${idx}`;
        }
      }
      const slotKey = Object.keys(slot);
      children.forEach((child: any) => {
        let idx;
        if (child.slot && (idx = slotKey.indexOf(child.slot)) > -1) child.slot = slot[slotKey[idx]];
      });
      slotKey.reverse().forEach((v) => {
        if (rule.style[v]) {
          rule.style[slot[v]] = rule.style[v];
          delete rule.style[v];
        }
      });
    }
    setVisible(false);
    refresh();
  };

  const findCellEl = (key: string) =>
    document.querySelector(`[data-fc-cell="${key}"]`) as HTMLElement | null;

  const rowResize = (e: any, pid: number, idx: number) => {
    e.preventDefault();
    e.stopPropagation();
    let height: number | undefined;
    const cell = lattice[pid][idx];
    let key = `${cell.startRow || pid}:${cell.startCol || 0}`;
    let el = findCellEl(key);
    if (!el || cell.colspan > 1 || cell.rowspan > 1) {
      key = `${pid}:${idx}`;
      el = findCellEl(key);
    }
    if (!el) return;
    const target = el.parentElement as HTMLElement;
    const style = rule.style[key] || {};
    const doResize = (ev: MouseEvent) => {
      if (!resize.current.isResizing) return;
      const dy = ev.clientY - resize.current.startY;
      const newHeight = resize.current.startHeight + dy;
      if (newHeight > 20) {
        target.style.height = `${newHeight}px`;
        height = newHeight;
      }
    };
    const stop = () => {
      if (!resize.current.isResizing) return;
      resize.current.isResizing = false;
      style.height = `${height}px`;
      rule.style[key] = style;
      document.removeEventListener('mousemove', doResize);
      document.removeEventListener('mouseup', stop);
      refresh();
    };
    resize.current.isResizing = true;
    resize.current.startY = e.clientY;
    resize.current.startHeight = target.offsetHeight;
    if (style.height) {
      target.style.height = style.height;
      delete style.height;
    }
    document.addEventListener('mousemove', doResize);
    document.addEventListener('mouseup', stop);
  };

  const colResize = (e: any, pid: number, idx: number) => {
    e.preventDefault();
    e.stopPropagation();
    let width: number | undefined;
    const cell = lattice[pid][idx];
    let key = `${cell.startRow || 0}:${cell.startCol || idx}`;
    let el = findCellEl(key);
    if (!el || cell.colspan > 1 || cell.rowspan > 1) {
      key = `${pid}:${idx}`;
      el = findCellEl(key);
    }
    if (!el) return;
    const style = rule.style[key] || {};
    const doResize = (ev: MouseEvent) => {
      if (!resize.current.isResizing) return;
      const dx = ev.clientX - resize.current.startX;
      const newWidth = resize.current.startWidth + dx;
      if (newWidth > 20) {
        el!.style.width = `${newWidth}px`;
        width = newWidth;
      }
    };
    const stop = () => {
      if (!resize.current.isResizing) return;
      resize.current.isResizing = false;
      style.width = `${width}px`;
      rule.style[key] = style;
      document.removeEventListener('mousemove', doResize);
      document.removeEventListener('mouseup', stop);
      refresh();
    };
    resize.current.isResizing = true;
    resize.current.startX = e.clientX;
    resize.current.startWidth = el.offsetWidth;
    document.addEventListener('mousemove', doResize);
    document.addEventListener('mouseup', stop);
  };

  const rows: any[] = [];
  for (let pid = 0; pid < rule.row; pid++) {
    const cells: any[] = [];
    for (let idx = 0; idx < rule.col; idx++) {
      const cell = lattice[pid][idx];
      if (!cell.show) continue;
      const slot = `${pid}:${idx}`;
      const slotList = [slot, ...cell.slot];
      const list = cellRules(slotList);
      const content = fcSlots[slot] ? fcSlots[slot]() : null;
      cells.push(
        <td
          key={`${pid}:${idx}`}
          data-fc-cell={`${pid}:${idx}`}
          colSpan={cell.colspan}
          rowSpan={cell.rowspan}
          valign="top"
          className={'_fd-table-view-cell' + (selection.indexOf(slot) > -1 ? ' selected' : '')}
          style={{ ...tableColor(), ...((rule.style && rule.style[slot]) || {}) }}
          onContextMenu={(e) => onContextMenu(e, pid, idx)}
          onMouseDown={(e) => onMouseDown(e, pid, idx)}
          onMouseMove={(e) => onMouseMove(e, pid, idx)}
          onDoubleClick={() => onDblClick(pid, idx)}
        >
          {pid !== rule.row - 1 ? (
            <div className="_fd-table-row-handle" onMouseDown={(e) => rowResize(e, pid, idx)} />
          ) : null}
          {idx !== rule.col - 1 ? (
            <div className="_fd-table-col-handle" onMouseDown={(e) => colResize(e, pid, idx)} />
          ) : null}
          <DragTool
            dragBtn={false}
            handleBtn
            formCreateInject={{ id: cell.id, rule: inject.rule }}
            unique={cell.id}
            onActive={() => activeCell({ pid, idx })}
            handle={
              <>
                <div
                  className="_fd-drag-btn _fd-table-view-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    addRow({ pid, idx }, 0);
                  }}
                >
                  <i className="fc-icon icon-add-col" />
                </div>
                <div
                  className="_fd-drag-btn _fd-table-view-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    addCol({ pid, idx }, 0);
                  }}
                >
                  <i className="fc-icon icon-add-col" style={{ transform: 'rotate(90deg)' }} />
                </div>
              </>
            }
          >
            <DragBox
              tag="tableCell"
              list={list}
              insertList={children}
              // `external` 交给共享 DndContext：否则单元格是独立 DndContext，
              // 物料面板/画布里的组件都拖不进来（空单元格还会因为没有 DragBox 完全没有落点）。
              // `slot` 通过 inject.rule 透传给 DragBox 的 getSlot()，落进来的规则才能带上单元格槽位。
              formCreateInject={{ children, rule: { ...(inject.rule || {}), slot } }}
              onStart={() => designer.dragStart && designer.dragStart(children)}
              onUnchoose={(evt: any) => designer.dragUnchoose && designer.dragUnchoose(children, evt)}
              onEnd={(evt: any) => {
                const movedRule = evt && evt.item;
                const oldIdx = children.indexOf(movedRule);
                if (movedRule && oldIdx > -1) {
                  const newIndex = computeInsertIndex(children, list, evt.newIndex);
                  if (newIndex !== oldIdx) {
                    children.splice(oldIdx, 1);
                    children.splice(newIndex, 0, movedRule);
                    movedRule.slot = slot;
                    designer.addOperationRecord && designer.addOperationRecord();
                    refresh();
                  }
                }
              }}
            >
              {content}
            </DragBox>
          </DragTool>
          {cell.slot.length && !content
            ? cell.slot.map((s: string) => (
                <div key={s} className="_fd-fcTable-slot">
                  {fcSlots[s] ? fcSlots[s]() : null}
                </div>
              ))
            : null}
        </td>,
      );
    }
    rows.push(<tr key={pid}>{cells}</tr>);
  }

  const contextMenu = visible ? (
    <div
      ref={menuRef}
      className="_fd-table-context-menu"
      style={{ left: menuPos.left, top: menuPos.top }}
    >
      <div className="_fd-table-context-menuitem" onClick={(e) => { e.stopPropagation(); selectionStyle(); }}>
        {t('props.style')}
      </div>
      <div className="_fd-table-context-menuitem" onClick={(e) => { e.stopPropagation(); rmSelectionContent(); }}>
        {t('props.clear')}
      </div>
      <div className="_fd-table-context-menu-separator" />
      <div className="_fd-table-context-menuitem" onClick={(e) => { e.stopPropagation(); mergeSelection(false); }}>
        {t('tableOptions.batchMerge')}
      </div>
      <div className="_fd-table-context-menuitem" onClick={(e) => { e.stopPropagation(); mergeSelection(true); }}>
        {t('tableOptions.batchSplit')}
      </div>
      <div
        className="_fd-table-context-menuitem"
        onClick={(e) => {
          e.stopPropagation();
          addCol({ pid: selectionPos.startRow, idx: selectionPos.startCol }, 1);
        }}
      >
        {t('tableOptions.addLeft')}
      </div>
      <div
        className="_fd-table-context-menuitem"
        onClick={(e) => {
          e.stopPropagation();
          addCol({ pid: selectionPos.startRow, idx: selectionPos.endCol }, 0);
        }}
      >
        {t('tableOptions.addRight')}
      </div>
      <div
        className="_fd-table-context-menuitem"
        onClick={(e) => {
          e.stopPropagation();
          addRow({ pid: selectionPos.startRow, idx: selectionPos.startCol }, 1);
        }}
      >
        {t('tableOptions.addTop')}
      </div>
      <div
        className="_fd-table-context-menuitem"
        onClick={(e) => {
          e.stopPropagation();
          addRow({ pid: selectionPos.startRow, idx: selectionPos.endCol }, 0);
        }}
      >
        {t('tableOptions.addBottom')}
      </div>
      <div className="_fd-table-context-menu-separator" />
      <div className="_fd-table-context-menuitem" onClick={(e) => { e.stopPropagation(); rmSelectionRow(); }}>
        {t('tableOptions.batchRmRow')}
      </div>
      <div className="_fd-table-context-menuitem" onClick={(e) => { e.stopPropagation(); rmSelectionCol(); }}>
        {t('tableOptions.batchRmCol')}
      </div>
    </div>
  ) : null;

  return (
    <div
      className={'_fd-table-view' + (props.mini ? ' is-mini' : '') + (props.formStyle ? ' is-table-form' : '')}
      onMouseLeave={onMouseUp}
      onMouseUp={onMouseUp}
    >
      <table border={1} cellSpacing={0} cellPadding={0} style={tableColor()}>
        <tbody>{rows}</tbody>
      </table>
      {contextMenu}
    </div>
  );
}

TableView.displayName = 'FcTableView';

export default TableView;
