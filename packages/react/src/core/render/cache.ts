/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/render/cache.ts`（上游 `cache.js`，47 行）。
 *
 * 渲染缓存的语义要逐条保留：
 * - `setCache(ctx, vn, parent)` 记录"该 ctx 的渲染产物（或 thunk）+ 父 ctx + slot 名"；
 * - `getCache` 命中即标记 `use = true`（供 `clearCache` 判断是否需要刷新）；
 * - `clearCache` 从 ctx 向上找第一个有缓存的祖先，命中 `use` 或带 `parent` 时触发一次 `refresh()`，
 *   然后清掉自身缓存；`rule.cache` 的规则不参与清理。
 *
 * React 侧：缓存里放的是"返回 React 元素的函数"，与上游一致；`stable()` 的 vnode 稳定标记不需要。
 */
import { extend } from '../../utils';

export default function useCache(Render: any): void {
  const proto: Record<string, any> = {
    initCache() {
      this.clearCacheAll();
    },
    clearCache(ctx: any) {
      if (ctx.rule.cache) {
        return;
      }
      if (!this.cache[ctx.id]) {
        if (ctx.parent) {
          this.clearCache(ctx.parent);
        }
        return;
      }
      if (this.cache[ctx.id].use === true || this.cache[ctx.id].parent) {
        this.$handle.refresh();
      }
      if (this.cache[ctx.id].parent) {
        this.clearCache(this.cache[ctx.id].parent);
      }
      this.cache[ctx.id] = null;
    },
    clearCacheAll() {
      this.cache = {};
    },
    setCache(ctx: any, vnode: any, parent?: any) {
      this.cache[ctx.id] = {
        vnode,
        use: false,
        parent,
        slot: ctx.rule.slot,
      };
    },
    getCache(ctx: any) {
      const cache = this.cache[ctx.id];
      if (cache) {
        cache.use = true;
        return cache.vnode;
      }
      return undefined;
    },
  };
  extend(Render.prototype, proto);
}
