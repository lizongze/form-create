/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/parsers/transfer.ts`（上游 `transfer.js`）。
 * 未提供 `render` 时给一个取 `item.title` 的默认渲染（antd Transfer 的 `render` 是函数）。
 */
export default {
  name: 'transfer',
  mergeProp(ctx: any) {
    if (!ctx.prop.props.render) {
      ctx.prop.props.render = (item: any) => {
        return item.title;
      };
    }
  },
};
