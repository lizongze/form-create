import { describe, expect, it } from 'vitest';

import { dragItemId, isBtnVisible, moveItem, normalizeHandleBtn, resolveActiveRule, resolveDropIndex } from './util';

describe('designer/drag util（D6a 纯逻辑）', () => {
  // @cost ~1ms
  it('normalizeHandleBtn：true/false/空数组/名单', () => {
    expect(normalizeHandleBtn(true)).toBe(true);
    expect(normalizeHandleBtn(false)).toBe(false);
    expect(normalizeHandleBtn(undefined)).toBe(true);
    expect(normalizeHandleBtn([])).toBe(false);
    expect(normalizeHandleBtn(['copy'])).toEqual(['copy']);
  });

  // @cost ~1ms
  it('isBtnVisible：true 全开、名单过滤、permission 否决、condition 否决', () => {
    expect(isBtnVisible('copy', true, true, {})).toBe(true);
    expect(isBtnVisible('copy', true, false, {})).toBe(false);
    expect(isBtnVisible('copy', ['copy'], true, {})).toBe(true);
    expect(isBtnVisible('delete', ['copy'], true, {})).toBe(false);
    expect(isBtnVisible('copy', true, true, { copy: false })).toBe(false);
    expect(isBtnVisible('copy', false, true, {})).toBe(false);
  });

  // @cost ~1ms
  it('dragItemId：_fc_id > ctx.key > 下标', () => {
    expect(dragItemId({ _fc_id: 'a' }, 3)).toBe('a');
    expect(dragItemId({ __fc__: { key: 'k1' } }, 3)).toBe('k1');
    expect(dragItemId({}, 3)).toBe('fc-idx-3');
    expect(dragItemId(null, 0)).toBe('fc-idx-0');
  });

  // @cost ~1ms
  it('moveItem：正常移动、同位置/越界不动', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 0, 2)).toBe(true);
    expect(list).toEqual(['b', 'c', 'a']);
    expect(moveItem(list, 1, 1)).toBe(false);
    expect(moveItem(list, -1, 0)).toBe(false);
    expect(moveItem(list, 0, 9)).toBe(false);
    expect(list).toEqual(['b', 'c', 'a']);
  });
  // @cost ~2ms
  it('resolveDropIndex：条目按指针前后决定插入位，容器落末尾，无落点 -1', () => {
    const overItem: any = { data: { current: { kind: 'item', index: 2 } }, rect: { top: 100, height: 40 } };
    // 指针在下半区 → 落在该条目之后；上半区 → 之前
    expect(resolveDropIndex(overItem, 130, 0)).toBe(3);
    expect(resolveDropIndex(overItem, 110, 0)).toBe(2);
    const noRect: any = { data: { current: { kind: 'item', index: 1 } } };
    expect(resolveDropIndex(noRect, 999, 0)).toBe(1);
    const container: any = { data: { current: { kind: 'container', length: 5 } } };
    expect(resolveDropIndex(container, 10, 0)).toBe(5);
    expect(resolveDropIndex(null, 10, 3)).toBe(-1);
  });
});

describe('designer/drag util：resolveActiveRule（激活时选哪条规则）', () => {
  // @cost ~1ms
  it('普通 canvas 规则：DragTool 壳 → children[0]', () => {
    const inner = { type: 'input', _menu: {} };
    expect(resolveActiveRule({ type: 'DragTool', children: [inner] })).toBe(inner);
  });

  // @cost ~1ms
  it('多层 DragTool 壳逐层剥开（容器 inside 变体）', () => {
    const inner = { type: 'fcRow', _menu: {} };
    expect(resolveActiveRule({ type: 'DragTool', children: [{ type: 'DragTool', children: [inner] }] })).toBe(inner);
  });

  // @cost ~1ms
  it('业务规则本身（TableView 自绘 DragTool）：保持原样，不误取子规则', () => {
    const table = { type: 'fcTable', _menu: {}, children: [{ type: 'DragTool', children: [{ type: 'text' }] }] };
    expect(resolveActiveRule(table)).toBe(table);
  });

  // @cost ~1ms
  it('空/无 children 的壳原样返回，交给调用方判断 _menu', () => {
    expect(resolveActiveRule({ type: 'DragTool', children: [] })).toEqual({ type: 'DragTool', children: [] });
    expect(resolveActiveRule(undefined)).toBeUndefined();
  });
});
