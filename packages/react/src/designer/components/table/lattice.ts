/**
 * 表格编辑器（TableView）的纯逻辑（L1 对照 `TableView.vue` 的 `loadRule` / `selectionRect` /
 * `getSelectionPos` / `filterSelectionLayout` / `dragAdd` 下标计算）。
 *
 * 抽成独立模块的原因：这些是"结构计算"，可脱离 DOM 与 React 直接测；组件层只负责事件与渲染。
 */

export interface DesignerLatticeCell {
  rowspan: number;
  colspan: number;
  slot: string[];
  show: boolean;
  id?: string;
  startRow?: number;
  startCol?: number;
  layout?: any;
  right?: boolean;
  bottom?: boolean;
}

export interface Lattice {
  rule: any;
  lattice: DesignerLatticeCell[][];
}

/**
 * 与上游 `loadRule` 逐行对应：生成格点 → 应用 layout 合并（越界/被占用则剔除）→
 * 记录被合并格点的 startRow/startCol → 计算 right/bottom。
 *
 * 注意：上游会直接 `rule.layout.splice(i,1)` 剔除非法项（就地修改规则），这里保持同样行为。
 */
export function buildDesignerLattice(rule: any, idOf?: (key: string) => string): DesignerLatticeCell[][] {
  const r = rule || { row: 1, col: 1 };
  if (!r.style) r.style = {};
  if (!r.class) r.class = {};
  if (!r.layout) r.layout = [];
  if (!r.row) r.row = 1;
  if (!r.col) r.col = 1;

  const lattice: DesignerLatticeCell[][] = [];
  for (let index = 0; index < r.row; index++) {
    const sub: DesignerLatticeCell[] = [];
    lattice.push(sub);
    for (let idx = 0; idx < r.col; idx++) {
      sub.push({
        rowspan: 1,
        colspan: 1,
        slot: [],
        show: true,
        id: idOf ? idOf(`${index}${idx}`) : `${index}:${idx}`,
      });
    }
  }

  [...(r.layout || [])].forEach((v: any, i: number) => {
    if (
      ((!v.row || v.row <= 0) && (!v.col || v.col <= 0)) ||
      !lattice[v.top] ||
      !lattice[v.top][v.left] ||
      !lattice[v.top][v.left].show
    ) {
      r.layout.splice(i, 1);
      return;
    }
    const data = lattice[v.top][v.left];
    data.layout = v;
    let col = 1;
    let row = 1;
    if (v.col) {
      col = v.col + v.left > r.col ? r.col - v.left : v.col;
      data.colspan = col;
    }
    if (v.row) {
      row = v.row + v.top > r.row ? r.row - v.top : v.row;
      data.rowspan = row;
    }
    if (row && col) {
      for (let index = 0; index < row; index++) {
        const rowCells = lattice[v.top + index];
        if (rowCells) {
          for (let idx = 0; idx < col; idx++) {
            if (!idx && !index) continue;
            if (rowCells[v.left + idx]) {
              rowCells[v.left + idx].show = false;
              rowCells[v.left + idx].startRow = v.top;
              rowCells[v.left + idx].startCol = v.left;
            }
            data.slot.push(`${v.top + index}:${v.left + idx}`);
          }
        }
      }
    }
  });

  const checkCol = (col?: DesignerLatticeCell) => !!(!col || col.layout || !col.show);

  lattice.forEach((rowCells, index) => {
    rowCells.forEach((item, idx) => {
      let right = false;
      let bottom = false;
      if (item.layout) {
        const col = item.layout.col || 1;
        const row = item.layout.row || 1;
        for (let i = 0; i < col; i++) {
          if (!lattice[index + row] || checkCol(lattice[index + row][idx + i])) {
            bottom = true;
            continue;
          }
        }
        for (let i = 0; i < row; i++) {
          if (!lattice[index + i] || checkCol(lattice[index + i][idx + col])) {
            right = true;
            continue;
          }
        }
      } else {
        right = checkCol(rowCells[idx + 1]);
        bottom = lattice[index + 1] ? checkCol(lattice[index + 1][idx]) : true;
      }
      item.right = right;
      item.bottom = bottom;
    });
  });

  return lattice;
}

/** 矩形选区：`flag=true` 返回 `'row:col'` 字符串数组，否则返回 `{pid,idx}` 数组 */
export function selectionRect(
  start: { pid: number; idx: number },
  end: { pid: number; idx: number },
  flag?: boolean,
): any[] {
  const minRow = Math.min(start.pid, end.pid);
  const maxRow = Math.max(start.pid, end.pid);
  const minCol = Math.min(start.idx, end.idx);
  const maxCol = Math.max(start.idx, end.idx);
  const selection: any[] = [];
  for (let i = minRow; i <= maxRow; i++) {
    for (let j = minCol; j <= maxCol; j++) {
      selection.push(flag ? `${i}:${j}` : { pid: i, idx: j });
    }
  }
  return selection;
}

/**
 * 把选区扩展到完整合并块（选中合并块的一部分时自动扩到整块）。
 * 与上游 `getSelectionPos` 的递归收敛逻辑一致。
 */
export function getSelectionPos(
  lattice: DesignerLatticeCell[][],
  data: {
    startRow: number;
    startCol: number;
    endRow: number;
    endCol: number;
    selection?: any[];
  },
): { startRow: number; startCol: number; endRow: number; endCol: number } {
  let { startRow, startCol, endRow, endCol } = data;
  const selection =
    data.selection ||
    selectionRect({ pid: startRow, idx: startCol }, { pid: endRow, idx: endCol });
  selection.forEach((item: any) => {
    const cell = lattice[item.pid] && lattice[item.pid][item.idx];
    if (!cell) return;
    if (!cell.show) {
      const startCell = lattice[cell.startRow as number][cell.startCol as number];
      startRow = Math.min(startRow, cell.startRow as number);
      startCol = Math.min(startCol, cell.startCol as number);
      endRow = Math.max(endRow, (cell.startRow as number) + startCell.rowspan - 1);
      endCol = Math.max(endCol, (cell.startCol as number) + startCell.colspan - 1);
    } else {
      if (cell.rowspan > 1) {
        endRow = Math.max(endRow, item.pid + cell.rowspan - 1);
      }
      if (cell.colspan > 1) {
        endCol = Math.max(endCol, item.idx + cell.colspan - 1);
      }
    }
  });
  if (
    data.startRow !== startRow ||
    data.endRow !== endRow ||
    data.startCol !== startCol ||
    data.endCol !== endCol
  ) {
    return getSelectionPos(lattice, { startRow, startCol, endRow, endCol });
  }
  return { startRow, startCol, endRow, endCol };
}

/** 过滤掉与选区相交的 layout（合并块），用于「先拆后并」与删行删列 */
export function filterSelectionLayout(
  layout: any[],
  pos: { startRow: number; startCol: number; endRow: number; endCol: number },
): any[] {
  return (layout || []).filter(
    (item: any) =>
      item.top < pos.startRow ||
      item.top > pos.endRow ||
      item.left < pos.startCol ||
      item.left > pos.endCol,
  );
}

/**
 * 单元格内拖拽的插入下标（对齐上游 `dragAdd`）：
 * - 目标格有内容：插到 `newIndex` 之前的条目相邻位置；
 * - 目标格为空：上游会往前找最近的非空格子；这里退化为「追加到末尾」，
 *   差异已在 D4b-3 交付说明中记录（D7 收紧）。
 */
export function computeInsertIndex(children: any[], list: any[], newIndex: number | undefined): number {
  if (list && list.length) {
    const beforeRule = list[!newIndex ? 0 : newIndex - 1];
    const idx = children.indexOf(beforeRule);
    return idx > -1 ? idx + (newIndex ? 1 : 0) : children.length;
  }
  return children.length;
}
