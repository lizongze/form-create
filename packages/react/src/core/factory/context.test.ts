import { afterEach, describe, expect, it, vi } from 'vitest';

import RuleContext from './context';

function makeHandle(overrides: Record<string, any> = {}) {
  const handle: any = {
    vm: { id: 'vm1', setupState: { renderRule: vi.fn() }, props: { subForm: true } },
    api: { sync: vi.fn() },
    getType: vi.fn((t: string) => 'type:' + t),
    watchCtx: vi.fn(),
    appendLink: vi.fn(),
    noWatch: vi.fn((fn: () => void) => fn()),
    deferSyncValue: vi.fn((fn: () => void) => fn()),
    rmCtx: vi.fn(),
    refresh: vi.fn(),
    loadChildren: vi.fn(),
    updateChildren: vi.fn(),
    $render: { vNode: { marker: 'vnode' } },
    ...overrides,
  };
  return handle;
}

describe('core/factory/context（RuleContext）', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // @cost ~1ms
  it('构造：生成 id/ref/wrapRef、字段标记、默认值深拷贝，并把 __fc__ 绑到 rule 与 origin', () => {
    const h = makeHandle();
    const rule: any = { type: 'input', field: 'a', value: { n: 1 } };
    const ctx: any = new RuleContext(h, rule, { n: 1 });
    expect(ctx.id).toMatch(/^F/);
    expect(ctx.ref).toBe(ctx.id);
    expect(ctx.wrapRef).toBe(ctx.id + 'fi');
    expect(ctx.input).toBe(true);
    expect(ctx.field).toBe('a');
    expect(ctx.defaultValue).toEqual({ n: 1 });
    expect(ctx.defaultValue).not.toBe(rule.value);
    expect(rule.__fc__).toBe(ctx);
    expect(ctx.vm).toBe(h.vm);
    expect(ctx.vNode).toBe(h.$render.vNode);
    expect(h.watchCtx).toHaveBeenCalledWith(ctx);
    expect(h.appendLink).toHaveBeenCalledWith(ctx);
  });

  // @cost ~1ms
  it('无 field 的规则 input=false、defaultValue 为 undefined；subRule 时 group 指向自身', () => {
    const h = makeHandle();
    const ctx: any = new RuleContext(h, { type: 'divider', subRule: true }, 'x');
    expect(ctx.input).toBe(false);
    expect(ctx.defaultValue).toBeUndefined();
    expect(ctx.group).toBe(ctx);
  });

  // @cost ~1ms
  it('getParentGroup 向上找到带 group 的祖先', () => {
    const h = makeHandle();
    const root: any = new RuleContext(h, { type: 'input', field: 'r' });
    const mid: any = new RuleContext(h, { type: 'input', field: 'm' });
    const leaf: any = new RuleContext(h, { type: 'input', field: 'l' });
    leaf.parent = mid;
    mid.parent = root;
    expect(leaf.getParentGroup()).toBeUndefined();
    root.group = root;
    expect(leaf.getParentGroup()).toBe(root);
  });

  // @cost ~1ms
  it('loadChildrenPending：数组直接返回；函数走 loadPending 并触发 onLoad', () => {
    const h = makeHandle();
    const ctx: any = new RuleContext(h, { type: 'input', field: 'a' });
    ctx.rule.children = [{ field: 'c1' }];
    expect(ctx.loadChildrenPending()).toEqual([{ field: 'c1' }]);

    const ctx2: any = new RuleContext(h, { type: 'input', field: 'b' });
    const loader = vi.fn(() => [{ field: 'c2' }]);
    ctx2.rule.children = loader;
    expect(ctx2.loadChildrenPending()).toEqual([{ field: 'c2' }]);
    expect(h.loadChildren).toHaveBeenCalledWith([{ field: 'c2' }], ctx2);
    // 同源再次调用命中缓存
    expect(ctx2.loadChildrenPending()).toEqual([{ field: 'c2' }]);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  // @cost ~1ms
  it('loadPending：异步 origin 先返回默认值，resolve 后写 pending 并 sync', async () => {
    const h = makeHandle();
    const ctx: any = new RuleContext(h, { type: 'input', field: 'a' });
    const value = ctx.loadPending({ key: 'options', origin: () => Promise.resolve([1, 2]), def: [] });
    expect(value).toEqual([]);
    await Promise.resolve();
    await Promise.resolve();
    expect(ctx.getPending('options', [])).toEqual([1, 2]);
    expect(h.api.sync).toHaveBeenCalledWith(ctx.rule);
  });

  // @cost ~1ms
  it('loadPending 的 update/reload 回调会写回 pending 并触发 onUpdate/onReload', () => {
    const h = makeHandle();
    const ctx: any = new RuleContext(h, { type: 'input', field: 'a' });
    const onUpdate = vi.fn();
    const onReload = vi.fn();
    ctx.loadPending({
      key: 'x',
      origin: ({ update }: any) => {
        update(3);
        return 3;
      },
      def: 0,
      onUpdate,
      onReload,
    });
    expect(onUpdate).toHaveBeenCalledWith(3, 0);
  });

  // @cost ~1ms
  it('effectData / clearEffectData（单个与全部）', () => {
    const h = makeHandle();
    const ctx: any = new RuleContext(h, { type: 'input', field: 'a' });
    const data = ctx.effectData('fetch');
    expect(ctx.payload.fetch).toBe(data);
    ctx.effectData('other');
    ctx.clearEffectData('fetch');
    expect(ctx.payload.fetch).toBeUndefined();
    expect(ctx.payload.other).toBeDefined();
    ctx.clearEffectData();
    expect(ctx.payload).toEqual({});
  });

  // @cost ~1ms
  it('updateKey：自身换 key，flag 时向父链递归', () => {
    const h = makeHandle();
    const parent: any = new RuleContext(h, { type: 'input', field: 'p' });
    const child: any = new RuleContext(h, { type: 'input', field: 'c' });
    child.parent = parent;
    const childKey = child.key;
    const parentKey = parent.key;
    child.updateKey(true);
    expect(child.key).not.toBe(childKey);
    expect(parent.key).not.toBe(parentKey);
  });

  // @cost ~1ms
  it('updateType/setParser/check/initNone/hasHidden', () => {
    const h = makeHandle();
    const ctx: any = new RuleContext(h, { type: 'a-input', field: 'a' });
    expect(ctx.originType).toBe('a-input');
    expect(ctx.type).toBe('aInput');
    expect(ctx.trueType).toBe('type:a-input');
    const parser = { init: vi.fn() };
    ctx.setParser(parser);
    expect(parser.init).toHaveBeenCalledWith(ctx);
    expect(ctx.check(h)).toBe(true);
    expect(ctx.check({ vm: {} })).toBe(false);
    ctx.prop.display = false;
    ctx.initNone();
    expect(ctx.none).toBe(true);
    expect(ctx.hasHidden()).toBe(false);
    ctx.rule.hidden = true;
    expect(ctx.hasHidden()).toBe(true);
  });

  // @cost ~1ms
  it('initProp：合并 payload/computed，col.show 兜底，validate 合并 __$validate', () => {
    const h = makeHandle();
    const ctx: any = new RuleContext(h, { type: 'input', field: 'a', value: 1, col: { show: undefined } });
    ctx.payload = { fetch: { options: [1] } };
    ctx.computed = { props: { a: 1 } };
    ctx.refRule.__$validate = { value: [{ required: true }] };
    ctx.initProp();
    expect(ctx.prop.validate).toEqual([{ required: true }]);
    expect(ctx.prop.col.show).toBe(true);
    expect(ctx.prop.children).toBeUndefined();
    expect(ctx.prop.payload).toBeUndefined();
  });

  // @cost ~1ms
  it('unwatch/link：清理侦听与联动，link 先解绑再挂载', () => {
    const h = makeHandle();
    const ctx: any = new RuleContext(h, { type: 'input', field: 'a' });
    const stop = vi.fn();
    ctx.watch.push(stop);
    ctx.refRule.title = {};
    ctx.refRule.__$title = {};
    ctx.unwatch();
    expect(stop).toHaveBeenCalled();
    expect(ctx.watch).toEqual([]);
    expect(ctx.refRule.title).toBeUndefined();
    expect(ctx.refRule.__$title).toBeDefined();

    const unlink = vi.fn();
    ctx.linkOn.push(unlink);
    ctx.link();
    expect(unlink).toHaveBeenCalled();
    expect(h.appendLink).toHaveBeenCalledWith(ctx);
  });

  // @cost ~1ms
  it('delete：清理状态并从父 children 中移除', () => {
    const h = makeHandle();
    const parent: any = new RuleContext(h, { type: 'input', field: 'p' });
    const child: any = new RuleContext(h, { type: 'input', field: 'c' });
    child.parent = parent;
    parent.children = [child];
    child.ctrlRule = [{ __fc__: { rm: vi.fn() } }];
    child.delete();
    expect(child.deleted).toBe(true);
    expect(parent.children).toEqual([]);
    expect(child.parent).toBeNull();
    // ctrlRule 的 ctx 被回收
    expect(child.ctrlRule).toEqual([]);
  });

  // @cost ~1ms
  it('rm：未删除时走 noWatch → deferSyncValue → rmCtx；已删除时只剪 root', () => {
    const h = makeHandle();
    const ctx: any = new RuleContext(h, { type: 'input', field: 'a' });
    ctx.root = [ctx.origin];
    ctx.rm();
    expect(h.noWatch).toHaveBeenCalled();
    expect(h.rmCtx).toHaveBeenCalledWith(ctx);

    const ctx2: any = new RuleContext(h, { type: 'input', field: 'b' });
    ctx2.root = [ctx2.origin];
    ctx2.deleted = true;
    ctx2.rm();
    expect(ctx2.root).toEqual([]);
  });

  // @cost ~1ms
  it('update：非 init 时先 unwatch，再 watchTo/link/updateType', () => {
    const h2 = makeHandle();
    const ctx: any = new RuleContext(h2, { type: 'input', field: 'a' });
    const stop = vi.fn();
    ctx.watch.push(stop);
    h2.watchCtx.mockClear();
    h2.appendLink.mockClear();
    ctx.update(h2);
    expect(stop).toHaveBeenCalled();
    expect(h2.watchCtx).toHaveBeenCalled();
    expect(h2.appendLink).toHaveBeenCalled();
    expect(ctx.deleted).toBe(false);
  });
});
