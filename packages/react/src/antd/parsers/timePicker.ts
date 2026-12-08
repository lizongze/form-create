/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/parsers/timePicker.ts`（上游 `timePicker.js`）。
 * `valueFormat` 默认 `HH:mm:ss`；`range:true` 时渲染 `TimeRangePicker`。
 */
const timePicker = {
  name: 'timePicker',
  modelField: 'value',
  mergeProp(ctx: any) {
    const props = ctx.prop.props;
    if (!props.valueFormat) {
      props.valueFormat = 'HH:mm:ss';
    }
  },
  render(children: any, ctx: any) {
    return ctx.$render.vNode['time' + (ctx.prop.props.range === true ? 'Range' : '') + 'Picker'](
      ctx.prop,
      children,
    );
  },
};

export default timePicker;

export const timeRangePicker = {
  ...timePicker,
  name: 'timeRangePicker',
  render(children: any, ctx: any) {
    return ctx.$render.vNode.timeRangePicker(ctx.prop, children);
  },
};
