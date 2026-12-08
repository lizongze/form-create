// @vitest-environment jsdom
/**
 * 交互级回归（第二批物料）：InputNumber / Select / Radio / 日期选择面板 / RangePicker。
 *
 * 与 `antd.interaction.test.tsx` 同一套断言口径：**界面值 / `rule.value` / `formData()`**。
 */
import { createElement } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import antdFormCreate from './index';
import { installDomShims } from './testEnv';
import { dayjs } from '../core/frame/util';

installDomShims();

interface Mounted {
  api: () => any;
  container: HTMLElement;
}

function mount(rule: any[], option: Record<string, any> = {}): Mounted {
  const Fc = antdFormCreate();
  let instance: any;
  const { container } = render(
    createElement(Fc as any, {
      rule,
      option,
      onReady: (fapi: any) => {
        instance = fapi;
      },
    }),
  );
  return { api: () => instance, container };
}

async function ready(mounted: Mounted) {
  await waitFor(() => expect(mounted.api()).toBeTruthy());
  return mounted.api();
}

afterEach(() => {
  cleanup();
});

describe('交互：更多物料的组件事件 → 模型', () => {
  // @cost ~200ms
  it('InputNumber：输入数字回写 number', async () => {
    const mounted = mount([{ type: 'inputNumber', field: 'count', title: '数量' }]);
    const api = await ready(mounted);
    const input = await screen.findByLabelText('数量');

    await userEvent.type(input, '12');

    await waitFor(() => expect(api.getValue('count')).toBe(12));
    expect((input as HTMLInputElement).value).toBe('12');
  });

  // @cost ~300ms
  it('Select：选中选项回写值', async () => {
    const mounted = mount([
      {
        type: 'select',
        field: 'city',
        title: '城市',
        props: { virtual: false },
        options: [
          { label: '北京', value: 'bj' },
          { label: '上海', value: 'sh' },
        ],
      },
    ]);
    const api = await ready(mounted);

    await userEvent.click(mounted.container.querySelector('.ant-select') as Element);
    await userEvent.click(await screen.findByText('北京'));

    await waitFor(() => expect(api.getValue('city')).toBe('bj'));
  });

  // @cost ~250ms
  it('Radio：点选回写值', async () => {
    const mounted = mount([
      {
        type: 'radio',
        field: 'kind',
        title: '类型',
        options: [
          { label: '个人', value: 1 },
          { label: '企业', value: 2 },
        ],
      },
    ]);
    const api = await ready(mounted);

    const radios = mounted.container.querySelectorAll('.ant-radio-wrapper');
    await userEvent.click(radios[1] as Element);

    await waitFor(() => expect(api.getValue('kind')).toBe(2));
  });

  // @cost ~400ms
  it('DatePicker：从面板选日期，模型拿到 valueFormat 字符串', async () => {
    const mounted = mount([{ type: 'datePicker', field: 'day', title: '日期' }]);
    const api = await ready(mounted);
    const input = await screen.findByLabelText('日期');

    await userEvent.click(input);
    await waitFor(() => expect(document.querySelector('.ant-picker-cell-today')).toBeTruthy());
    await userEvent.click(document.querySelector('.ant-picker-cell-today') as Element);

    const today = dayjs().format('YYYY-MM-DD');
    await waitFor(() => expect(api.getValue('day')).toBe(today));
    expect((input as HTMLInputElement).value).toBe(today);
  });

  // @cost ~300ms
  it('RangePicker：字符串数组回显，选值后模型保持字符串数组', async () => {
    const mounted = mount([
      { type: 'rangePicker', field: 'span', title: '区间', value: ['2026-01-01', '2026-01-02'] },
    ]);
    const api = await ready(mounted);
    const inputs = mounted.container.querySelectorAll('.ant-picker input');
    expect((inputs[0] as HTMLInputElement).value).toBe('2026-01-01');
    expect((inputs[1] as HTMLInputElement).value).toBe('2026-01-02');

    act(() => api.setValue('span', ['2026-02-01', '2026-02-02']));

    await waitFor(() => expect((inputs[0] as HTMLInputElement).value).toBe('2026-02-01'));
    expect(api.getValue('span')).toEqual(['2026-02-01', '2026-02-02']);
  });
});
