/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/parsers/rangePicker.ts`（上游 `rangePicker.js`）。
 */
import datePicker from './datePicker';

export default {
  ...datePicker,
  name: 'rangePicker',
  maker: {},
  render(children: any, ctx: any) {
    return ctx.$render.vNode.rangePicker(ctx.prop, children);
  },
};
