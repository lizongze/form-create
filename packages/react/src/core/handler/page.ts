/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/handler/page.ts`（上游 `page.js`）。
 *
 * 大表单分页加载：`options.page` 打开后，首次只渲染 `first`（默认 25）条，
 * 之后每收到 `hook:updated` / `hook:mounted` 就追加 `limit` 条，直到页尾；页尾时发 `page-end`。
 */
import { extend, is } from '../../utils';
import { extendProto } from './extendProto';

const EVENT = ['hook:updated', 'hook:mounted'];

function getLimit(rules: any[]): number {
  return rules.length < 31 ? 31 : Math.ceil(rules.length / 3);
}

export default function usePage(Handler: any): void {
  extendProto(Handler, {
    usePage() {
      const page = this.options.page;
      if (!page) return;
      let first = 25;
      let limit = getLimit(this.rules);
      if (is.Object(page)) {
        if (page.first) first = parseInt(page.first, 10) || first;
        if (page.limit) limit = parseInt(page.limit, 10) || limit;
      }
      extend(this, {
        first,
        limit,
        pageEnd: this.rules.length <= first,
      });

      this.bus.$on('page-end', () => this.vm.emit('page-end', this.api));
      this.pageLoad();
    },
    pageLoad() {
      const pageFn = () => {
        if (this.pageEnd) {
          this.bus.$off(EVENT, pageFn);
          this.bus.$emit('page-end');
        } else {
          this.first += this.limit;
          this.pageEnd = this.rules.length <= this.first;
          this.loadRule();
          this.refresh();
        }
      };
      this.bus.$on(EVENT, pageFn);
    },
  });
}

export { getLimit };
