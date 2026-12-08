/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/table/Table.vue`。
 *
 * 画布上的表格物料（`fcTable`）：按 `rule.row × rule.col` 生成格点，再用 `rule.layout` 里的
 * `{top,left,row,col}` 把相邻格点合并（rowspan/colspan），被合并的格点 `show=false`。
 * 每个格点渲染 `fcSlots['行:列']` 的内容，合并块的其余格点按 `slot` 列表依次追加。
 *
 * `buildLattice` 是纯函数（与上游 `loadRule` 逐行对应），单独导出便于 L1 对照：
 * - 越界/被占用的 layout 会被剔除；
 * - `row/col` 超出边界时截断到边界；
 * - 最后计算每个格点的 `right/bottom`（是否贴到合并块边界），供样式层画边线。
 *
 * React 差异：Vue 的具名插槽 `<slot :name="'0:0'">` → `props.fcSlots[name]()`（由渲染层挂到
 * `props.fcSlots`）。
 */
import { Col } from 'antd';
import type { ReactNode } from 'react';

export interface TableLayoutItem {
  top: number;
  left: number;
  row?: number;
  col?: number;
}

export interface TableLatticeCell {
  rowspan: number;
  colspan: number;
  slot: string[];
  show: boolean;
  layout?: TableLayoutItem;
  right?: boolean;
  bottom?: boolean;
}

export interface FcTableProps {
  rule?: { row?: number; col?: number; layout?: TableLayoutItem[]; style?: any; class?: any };
  mini?: boolean;
  formStyle?: boolean;
  label?: string;
  width?: number | string;
  border?: boolean;
  borderWidth?: string;
  borderColor?: string;
  fcSlots?: Record<string, any>;
  [key: string]: any;
}

export function buildLattice(rule: any): TableLatticeCell[][] {
  const r = rule || { row: 1, col: 1 };
  if (!r.style) r.style = {};
  if (!r.layout) r.layout = [];
  if (!r.row) r.row = 1;
  if (!r.col) r.col = 1;

  const lattice: TableLatticeCell[][] = [];
  for (let index = 0; index < r.row; index++) {
    const sub: TableLatticeCell[] = [];
    lattice.push(sub);
    for (let idx = 0; idx < r.col; idx++) {
      sub.push({ rowspan: 1, colspan: 1, slot: [], show: true });
    }
  }

  [...(r.layout || [])].forEach((v: TableLayoutItem, i: number) => {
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
            }
            data.slot.push(`${v.top + index}:${v.left + idx}`);
          }
        }
      }
    }
  });

  const checkCol = (col?: TableLatticeCell) => !!(!col || col.layout || !col.show);

  lattice.forEach((v, index) => {
    v.forEach((item, idx) => {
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
        right = checkCol(v[idx + 1]);
        bottom = lattice[index + 1] ? checkCol(lattice[index + 1][idx]) : true;
      }
      item.right = right;
      item.bottom = bottom;
    });
  });

  return lattice;
}

export function tableColorStyle(props: FcTableProps): Record<string, any> {
  const border: Record<string, any> = {};
  if (props.border === false) {
    border.border = '0 none';
  } else {
    if (props.borderColor) border.borderColor = props.borderColor;
    if (props.borderWidth) border.borderWidth = props.borderWidth;
  }
  return border;
}

export function FcTable(props: FcTableProps) {
  const rule = props.rule || { row: 1, col: 1 };
  const lattice = buildLattice(rule);
  const tableColor = tableColorStyle(props);
  const tdStyle = rule.style || {};
  const tdClass = rule.class || {};
  const fcSlots = props.fcSlots || {};

  const renderSlot = (name: string): ReactNode => {
    const slot = fcSlots[name];
    return typeof slot === 'function' ? slot() : null;
  };

  const rows: ReactNode[] = [];
  for (let pid = 0; pid < (rule.row as number); pid++) {
    const cells: ReactNode[] = [];
    for (let idx = 0; idx < (rule.col as number); idx++) {
      const cell = lattice[pid][idx];
      if (cell.show) {
        cells.push(
          <td
            key={`${pid}:${idx}`}
            colSpan={cell.colspan}
            rowSpan={cell.rowspan}
            valign="top"
            className={tdClass[`${pid}:${idx}`] || ''}
            style={{ ...tableColor, ...(tdStyle[`${pid}:${idx}`] || {}) }}
          >
            {renderSlot(`${pid}:${idx}`)}
            {cell.slot.map((name) => (
              <span key={name}>{renderSlot(name)}</span>
            ))}
          </td>,
        );
      }
    }
    rows.push(<tr key={pid}>{cells}</tr>);
  }

  return (
    <Col span={24}>
      <div
        className={['_fc-table', props.mini ? 'is-mini' : '', props.formStyle ? 'is-table-form' : '']
          .filter(Boolean)
          .join(' ')}
      >
        <table border={1} cellSpacing={0} cellPadding={0} style={tableColor}>
          <tbody>{rows}</tbody>
        </table>
      </div>
    </Col>
  );
}

FcTable.displayName = 'FcTable';

export default FcTable;
