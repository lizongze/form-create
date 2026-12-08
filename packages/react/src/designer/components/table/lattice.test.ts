import { describe, expect, it } from 'vitest';

import {
  buildDesignerLattice,
  computeInsertIndex,
  filterSelectionLayout,
  getSelectionPos,
  selectionRect,
} from './lattice';

describe('designer/table/lattice（D4b-3 纯逻辑）', () => {
  // @cost ~2ms
  it('buildDesignerLattice：默认 1×1、补齐 style/class/layout，并写回 rule.props.rule', () => {
    const rule: any = {};
    const lattice = buildDesignerLattice(rule);
    expect(lattice).toHaveLength(1);
    expect(lattice[0][0].show).toBe(true);
    expect(rule.row).toBe(1);
    expect(rule.col).toBe(1);
    expect(rule.style).toEqual({});
    expect(rule.layout).toEqual([]);
  });

  // @cost ~2ms
  it('buildDesignerLattice：合并块记录 slot 列表与被覆盖格点的 startRow/startCol', () => {
    const rule: any = { row: 2, col: 2, layout: [{ top: 0, left: 0, row: 2, col: 2 }] };
    const lattice = buildDesignerLattice(rule);
    expect(lattice[0][0].rowspan).toBe(2);
    expect(lattice[0][0].colspan).toBe(2);
    expect(lattice[0][0].slot).toEqual(['0:1', '1:0', '1:1']);
    expect(lattice[1][1].show).toBe(false);
    expect(lattice[1][1].startRow).toBe(0);
    expect(lattice[1][1].startCol).toBe(0);
    expect(lattice[0][0].right).toBe(true);
    expect(lattice[0][0].bottom).toBe(true);
  });

  // @cost ~1ms
  it('buildDesignerLattice：越界 layout 被剔除；零宽高项因上游 splice 下标偏移而残留（L1 保真）', () => {
    const rule: any = {
      row: 2,
      col: 2,
      layout: [
        { top: 5, left: 0, row: 1, col: 1 },
        { top: 0, left: 0, row: 0, col: 0 },
      ],
    };
    const lattice = buildDesignerLattice(rule);
    // 上游用 [...layout].forEach + splice(i,1)，删除后下标前移，第二项不会被删；这里照抄该行为。
    expect(rule.layout).toHaveLength(1);
    expect(rule.layout[0]).toEqual({ top: 0, left: 0, row: 0, col: 0 });
    expect(lattice[0][0].show).toBe(true);
    expect(lattice[0][0].rowspan).toBe(1);
    expect(lattice[0][0].colspan).toBe(1);
  });

  // @cost ~1ms
  it('selectionRect：矩形展开（两种返回形态）', () => {
    expect(selectionRect({ pid: 0, idx: 0 }, { pid: 1, idx: 1 }, true)).toEqual([
      '0:0',
      '0:1',
      '1:0',
      '1:1',
    ]);
    expect(selectionRect({ pid: 1, idx: 1 }, { pid: 0, idx: 0 })).toEqual([
      { pid: 0, idx: 0 },
      { pid: 0, idx: 1 },
      { pid: 1, idx: 0 },
      { pid: 1, idx: 1 },
    ]);
  });

  // @cost ~2ms
  it('getSelectionPos：选中合并块的一部分时扩展到整块', () => {
    const rule: any = { row: 3, col: 3, layout: [{ top: 0, left: 0, row: 2, col: 2 }] };
    const lattice = buildDesignerLattice(rule);
    const pos = getSelectionPos(lattice, { startRow: 1, startCol: 1, endRow: 1, endCol: 1 });
    expect(pos).toEqual({ startRow: 0, startCol: 0, endRow: 1, endCol: 1 });
  });

  // @cost ~1ms
  it('getSelectionPos：普通多格选区按 rowspan/colspan 扩展边界', () => {
    const rule: any = { row: 2, col: 2, layout: [{ top: 0, left: 1, row: 2, col: 1 }] };
    const lattice = buildDesignerLattice(rule);
    const pos = getSelectionPos(lattice, { startRow: 0, startCol: 0, endRow: 0, endCol: 1 });
    expect(pos.endRow).toBe(1);
    expect(pos.endCol).toBe(1);
  });

  // @cost ~1ms
  it('filterSelectionLayout：只保留与选区不相交的合并块', () => {
    const layout = [
      { top: 0, left: 0, row: 1, col: 2 },
      { top: 2, left: 2, row: 1, col: 1 },
    ];
    const kept = filterSelectionLayout(layout, { startRow: 0, startCol: 0, endRow: 1, endCol: 1 });
    expect(kept).toEqual([{ top: 2, left: 2, row: 1, col: 1 }]);
  });

  // @cost ~1ms
  it('computeInsertIndex：目标格有内容时按 newIndex 前后插入，空格追加到末尾', () => {
    const children = [{ slot: '0:0' }, { slot: '0:0' }, { slot: '0:1' }];
    const list = children.filter((c) => c.slot === '0:0');
    expect(computeInsertIndex(children, list, 0)).toBe(0);
    expect(computeInsertIndex(children, list, 2)).toBe(2);
    expect(computeInsertIndex(children, [], 0)).toBe(3);
  });
});
