import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { dayjs } from '../core/frame/util';
import { antdCompat } from './components';

/**
 * `antdCompat` 是 Vue `v-model` → React 受控 props 的唯一翻译层：
 * 渲染层传 `[modelField]` + `onUpdate<ModelField>`，antd 只认 `onChange` / `onCheck`，
 * 这个包装必须按 `bindings.ts` 的登记双向对上。
 *
 * 用 SSR 渲染一个探针组件拿到最终 props，再手动触发回调，避免引入 jsdom。
 */
function renderProps(key: string, props: Record<string, any>) {
  let seen: any;
  const Probe = (p: any) => {
    seen = p;
    return createElement('span');
  };
  const Wrapped = antdCompat(Probe, key);
  renderToStaticMarkup(createElement(Wrapped, props));
  return seen as Record<string, any>;
}

describe('antdCompat：模型事件接线', () => {
  // @cost ~10ms
  it('Input：事件对象取 target.value，保留自定义 onChange，不透传 onUpdateValue', () => {
    const own = vi.fn();
    const update = vi.fn();
    const seen = renderProps('aInput', {
      value: 'a',
      onChange: own,
      onUpdateValue: update,
      onUpdateChecked: vi.fn(),
    });

    expect(seen.onUpdateValue).toBeUndefined();
    expect(seen.onUpdateChecked).toBeUndefined();
    seen.onChange({ target: { value: 'abc' } });
    expect(own).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith('abc');
  });

  // @cost ~10ms
  it('Switch / Radio.Group / Checkbox.Group 的取值形态', () => {
    const switchUpdate = vi.fn();
    renderProps('aSwitch', { checked: false, onUpdateChecked: switchUpdate }).onChange(true);
    expect(switchUpdate).toHaveBeenCalledWith(true);

    const radioUpdate = vi.fn();
    renderProps('aRadioGroup', { onUpdateValue: radioUpdate }).onChange({ target: { value: 'b' } });
    expect(radioUpdate).toHaveBeenCalledWith('b');

    const checkboxUpdate = vi.fn();
    renderProps('aCheckboxGroup', { onUpdateValue: checkboxUpdate }).onChange(['x', 'y']);
    expect(checkboxUpdate).toHaveBeenCalledWith(['x', 'y']);
  });

  // @cost ~10ms
  it('Tree：onCheck → onUpdateCheckedKeys（modelField=checkedKeys）', () => {
    const update = vi.fn();
    const seen = renderProps('aTree', { checkedKeys: ['1'], onUpdateCheckedKeys: update });
    seen.onCheck(['1', '2'], {});
    expect(update).toHaveBeenCalledWith(['1', '2']);
  });

  // @cost ~10ms
  it('Transfer：onChange 首个参数 → onUpdateTargetKeys（modelField=targetKeys）', () => {
    const update = vi.fn();
    const seen = renderProps('aTransfer', { targetKeys: ['1'], onUpdateTargetKeys: update });
    seen.onChange(['1', '2'], 'right', ['2']);
    expect(update).toHaveBeenCalledWith(['1', '2']);
  });

  // @cost ~10ms
  it('DatePicker：字符串 → dayjs，valueFormat/type 不下传，type 映射 picker', () => {
    const update = vi.fn();
    const seen = renderProps('aDatePicker', {
      value: '2026-01-02',
      valueFormat: 'YYYY-MM-DD',
      type: 'month',
      onUpdateValue: update,
    });

    expect(seen.valueFormat).toBeUndefined();
    expect(seen.type).toBeUndefined();
    expect(seen.picker).toBe('month');
    expect(dayjs.isDayjs(seen.value)).toBe(true);
    expect((seen.value as any).format('YYYY-MM-DD')).toBe('2026-01-02');

    seen.onChange(dayjs('2026-03-04'));
    expect(update).toHaveBeenCalledWith('2026-03-04');
  });

  // @cost ~10ms
  it('RangePicker：数组逐项转换，range/valueFormat 不下传', () => {
    const update = vi.fn();
    const seen = renderProps('aRangePicker', {
      value: ['2026-01-01', '2026-01-02'],
      valueFormat: 'YYYY-MM-DD',
      range: true,
      onUpdateValue: update,
    });

    expect(seen.range).toBeUndefined();
    expect(seen.valueFormat).toBeUndefined();
    expect(seen.value.map((item: any) => item.format('YYYY-MM-DD'))).toEqual(['2026-01-01', '2026-01-02']);

    seen.onChange([dayjs('2026-02-01'), null]);
    expect(update).toHaveBeenCalledWith(['2026-02-01', null]);
  });

  // @cost ~10ms
  it('空字符串日期值不转成 1970', () => {
    const seen = renderProps('aDatePicker', { value: '', valueFormat: 'YYYY-MM-DD' });
    expect(seen.value).toBeUndefined();
  });
});
