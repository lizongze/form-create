/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/parsers/datePicker.ts`（上游 `datePicker.js`）。
 *
 * `valueFormat` 按 `type/picker` 取默认（date/month/week/quarter/year），`showTime` 且日期型时追加 `HH:mm:ss`。
 * React 侧渲染 `DatePicker`，`range:true` 时渲染 `RangePicker`（antd 的范围选择器）。
 */
import { creatorFactory } from '../../core/factory/creator';

const FORMAT_TYPE: Record<string, string> = {
  date: 'YYYY-MM-DD',
  month: 'YYYY-MM',
  week: 'YYYY-wo',
  quarter: 'YYYY-qQ',
  year: 'YYYY',
};

const name = 'datePicker';

export default {
  name,
  maker: (() => {
    const initial: Record<string, any> = ['date', 'month', 'week'].reduce(
      (acc: Record<string, any>, type) => {
        acc[type] = creatorFactory(name, { type });
        return acc;
      },
      {
        dateRange: creatorFactory(name, { type: 'range' }),
        datetimeRange: creatorFactory(name, (m: any) => m.props({ type: 'range', showTime: true })),
      },
    );
    return initial;
  })(),
  modelField: 'value',
  mergeProp(ctx: any) {
    const props = ctx.prop.props;
    const type = props.type || props.picker;
    if (!props.valueFormat) {
      props.valueFormat =
        (FORMAT_TYPE[type] || FORMAT_TYPE.date) +
        (props.showTime && (!type || type === 'date') ? ' HH:mm:ss' : '');
    }
  },
  render(children: any, ctx: any) {
    return ctx.$render.vNode[(ctx.prop.props.range === true ? 'range' : 'date') + 'Picker'](
      ctx.prop,
      children,
    );
  },
};
