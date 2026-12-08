import { describe, expect, it } from 'vitest';

import {
  beforeDropAllowed,
  canInnerDrop,
  collectExpandableKeys,
  filterTreeList,
  pruneExpandableKeys,
  resolveDropType,
  resolveMoveIndex,
} from './treeUtils';

const tree = [
  {
    id: 'g',
    rule: { _fc_id: 'g', field: 'g' },
    children: [
      { id: 'a', rule: { _fc_id: 'a', field: 'a', title: '姓名' } },
      { id: 'b', rule: { _fc_id: 'b', field: 'b', title: '电话' } },
    ],
  },
];

describe('designer/tree/treeUtils（D4c 纯逻辑）', () => {
  // @cost ~1ms
  it('filterTreeList：无关键字返回原数组；命中子级保留父级并只带命中的子级', () => {
    expect(filterTreeList(tree, '')).toBe(tree);
    const out = filterTreeList(tree, '姓名');
    expect(out).toHaveLength(1);
    expect(out[0].children).toHaveLength(1);
    expect(out[0].children[0].id).toBe('a');
    // 原树不被污染
    expect(tree[0].children).toHaveLength(2);
  });

  // @cost ~1ms
  it('filterTreeList：自定义 filterNodeMethod 抛错时按命中处理', () => {
    const out = filterTreeList(tree, 'x', {
      filterNodeMethod: () => {
        throw new Error('boom');
      },
    });
    expect(out).toHaveLength(1);
  });

  // @cost ~1ms
  it('collectExpandableKeys / pruneExpandableKeys：有子级的节点才进集合，数据变化后剔除失效 key', () => {
    const keys = collectExpandableKeys(tree);
    expect(keys.has('g')).toBe(true);
    expect(keys.has('a')).toBe(false);
    const next = pruneExpandableKeys(new Set(['g', 'gone']), tree);
    expect([...next]).toEqual(['g']);
  });

  // @cost ~1ms
  it('canInnerDrop：drag=true 或定义 children 的菜单可内放', () => {
    expect(canInnerDrop(null)).toBe(true);
    expect(canInnerDrop({ drag: true })).toBe(true);
    expect(canInnerDrop({ children: 'group' })).toBe(true);
    expect(canInnerDrop({ name: 'input' })).toBe(false);
  });

  // @cost ~2ms
  it('resolveDropType：上 25% before、下 25% after、中间 inner（不允许内放时按中线折算）', () => {
    const rect = { top: 100, height: 40 };
    expect(resolveDropType(rect, 105, true)).toBe('before');
    expect(resolveDropType(rect, 135, true)).toBe('after');
    expect(resolveDropType(rect, 120, true)).toBe('inner');
    expect(resolveDropType(rect, 115, false)).toBe('before');
    expect(resolveDropType(rect, 125, false)).toBe('after');
  });

  // @cost ~2ms
  it('beforeDropAllowed：目标必须能容纳；children 限定要与子物料名匹配', () => {
    const input = { _menu: { name: 'input', menu: 'main' }, __fc__: { parent: { rule: { type: 'DragTool' } } } };
    expect(beforeDropAllowed(input, { _menu: { name: 'input' } })).toBe(false);
    expect(beforeDropAllowed(input, { _menu: { name: 'group', children: 'input' } })).toBe(true);
    expect(beforeDropAllowed(input, { _menu: { name: 'group', children: 'select' } })).toBe(false);
    expect(beforeDropAllowed(input, { _menu: { name: 'group', drag: true } })).toBe(true);
    expect(beforeDropAllowed(input, null)).toBe(true);
  });

  // @cost ~1ms
  it('resolveMoveIndex：同列表内向后移动要减一，落原位视为无操作', () => {
    const list = ['a', 'b', 'c'];
    const moveB = 'b';
    // b 移到 c 之后（含自身插入位 3）
    expect(resolveMoveIndex(list, list, moveB, 3)).toEqual({ index: 2, noop: false });
    // b 落在原位（插入位 2、自身下标 1 → normalized 1 === oldIndex）
    expect(resolveMoveIndex(list, list, moveB, 2)).toEqual({ index: -1, noop: true });
    // 不同列表直接插入
    const other: any[] = ['x'];
    expect(resolveMoveIndex(list, other, moveB, 1)).toEqual({ index: 1, noop: false });
  });
});
