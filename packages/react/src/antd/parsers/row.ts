/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/parsers/row.ts`（上游 `row.js`）。
 *
 * 名称保留 `FcRow`（上游即如此）：行规则一般由设计器产出 `type:'FcRow'`，
 * 渲染为 `Col(span:24) > Row`，这样行本身也能参与整体栅格布局。
 */
export default {
  name: 'FcRow',
  render(_children: any, ctx: any) {
    return ctx.vNode.col(
      { props: { span: 24 } },
      {
        default: () => [ctx.vNode.row(ctx.prop, _children)],
      },
    );
  },
};
