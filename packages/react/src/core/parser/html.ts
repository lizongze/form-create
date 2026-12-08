/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/parser/html.ts`（上游 `html.js`，17 行）。
 *
 * `html` 解析器把规则 children 里的字符串拼成 HTML 字符串塞进容器。
 * **React 差异**：上游写 `props.innerHTML = ...`（Vue 里是 `innerHTML` 属性），
 * React 必须用 `dangerouslySetInnerHTML`；这里在 make 前转换，其余逻辑（`renderChildren` 拼串）不变。
 */
import { is } from '../../utils';

export default {
  name: 'html',
  loadChildren: false,
  render(children: any, ctx: any) {
    const htmlContent = children.default();
    const prop = { ...ctx.prop, props: { ...(ctx.prop.props || {}) } };
    delete prop.props.innerHTML;
    prop.props.dangerouslySetInnerHTML = { __html: htmlContent };
    return ctx.vNode.make(prop.props.tag || 'div', prop);
  },
  renderChildren(children: any[]) {
    return {
      default: () => children.filter((v) => is.String(v)).join(''),
    };
  },
};
