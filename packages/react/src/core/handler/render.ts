/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/handler/render.ts`（上游 `render.js`）。
 *
 * 只是把"下一次渲染后的回调"用 `setTimeout(10)` 聚合：上游依赖它把 `next-tick` 事件
 * 压在本次渲染之后发出（`api.nextTick` 会 `$once('next-tick')` 再 `refresh()`）。
 */
import { extendProto } from './extendProto';

export default function useRender(Handler: any): void {
  extendProto(Handler, {
    clearNextTick() {
      this.nextTick && clearTimeout(this.nextTick);
      this.nextTick = null;
    },
    bindNextTick(fn: () => void) {
      this.clearNextTick();
      this.nextTick = setTimeout(() => {
        fn();
        this.nextTick = null;
      }, 10);
    },
    render() {
      ++this.loadedId;

      if (this.vm.setupState.unique > 0) return this.$render.render();
      else {
        this.vm.setupState.unique = 1;
        return [];
      }
    },
  });
}
