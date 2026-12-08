// @vitest-environment jsdom
/**
 * 交互级回归：真实挂载 antd 表单 + 真实 DOM 事件。
 *
 * 这一档补的是 SSR 冒烟测不到的东西：值到底有没有回写模型、模型改了界面会不会动、
 * change 事件触发几次。断言固定四件套：**界面值 / `rule.value` / `formData()` / change 次数**。
 *
 * 每个内置物料至少一条；跨组件的「重置 / 回填 / 程序化赋值」单独一组。
 */
import { createElement } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import antdFormCreate from './index';
import { installDomShims } from './testEnv';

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

afterEach(() => {
  // 项目没开 vitest globals，testing-library 的自动 cleanup 不会注册：手动卸载，
  // 否则 antd 组件的延迟定时器会在 jsdom 环境销毁后触发（window is not defined）。
  cleanup();
});

async function ready(mounted: Mounted) {
  await waitFor(() => expect(mounted.api()).toBeTruthy());
  return mounted.api();
}

describe('交互：组件事件 → 模型', () => {
  // @cost ~200ms
  it('Input：输入回写模型，且每次按键只触发一次 change', async () => {
    const mounted = mount([{ type: 'input', field: 'name', title: '姓名', value: '' }]);
    const api = await ready(mounted);
    const events: any[] = [];
    api.on('change', (field: string, value: any) => events.push([field, value]));

    const input = await screen.findByLabelText('姓名');
    await userEvent.type(input, 'abc');

    await waitFor(() => expect(api.getValue('name')).toBe('abc'));
    expect((input as HTMLInputElement).value).toBe('abc');
    expect(api.formData()).toEqual({ name: 'abc' });
    expect(events.filter((item) => item[0] === 'name')).toHaveLength(3);
  });

  // @cost ~200ms
  it('Switch：点击回写布尔值', async () => {
    const mounted = mount([{ type: 'switch', field: 'flag', title: '开关' }]);
    const api = await ready(mounted);

    await userEvent.click(screen.getByRole('switch'));
    await waitFor(() => expect(api.getValue('flag')).toBe(true));
    expect(api.formData()).toEqual({ flag: true });
  });

  // @cost ~200ms
  it('Checkbox：勾选回写数组', async () => {
    const mounted = mount([
      {
        type: 'checkbox',
        field: 'colors',
        title: '颜色',
        options: [
          { label: '红', value: 'r' },
          { label: '蓝', value: 'b' },
        ],
      },
    ]);
    const api = await ready(mounted);

    await userEvent.click(screen.getByLabelText('蓝'));
    await waitFor(() => expect(api.getValue('colors')).toEqual(['b']));
  });

  // @cost ~300ms
  it('Tree：勾选回写 checkedKeys，必填校验随之通过', async () => {
    const mounted = mount([
      {
        type: 'tree',
        field: 'tree',
        title: '树',
        props: {
          treeData: [
            { title: '节点1', id: '1' },
            { title: '节点2', id: '2' },
          ],
          checkable: true,
        },
        validate: [{ required: true, message: '请选择节点' }],
      },
    ]);
    const api = await ready(mounted);
    await expect(api.validate()).rejects.toBeTruthy();

    await userEvent.click(mounted.container.querySelector('.ant-tree-checkbox') as Element);

    await waitFor(() => expect(api.getValue('tree')).toEqual(['1']));
    await expect(api.validate()).resolves.toBe(true);
  });
});

describe('交互：模型 → 视图（程序化写入 / 重置）', () => {
  // @cost ~200ms
  it('setValue 后输入框同步显示', async () => {
    const mounted = mount([{ type: 'input', field: 'name', title: '姓名', value: 'init' }]);
    const api = await ready(mounted);
    const input = await screen.findByLabelText('姓名');
    expect((input as HTMLInputElement).value).toBe('init');

    act(() => api.setValue('name', 'zzz'));

    await waitFor(() => expect((input as HTMLInputElement).value).toBe('zzz'));
    expect(api.getValue('name')).toBe('zzz');
  });

  // @cost ~200ms
  it('coverValue 回填后输入框同步显示', async () => {
    const mounted = mount([{ type: 'input', field: 'name', title: '姓名', value: 'init' }]);
    const api = await ready(mounted);
    const input = await screen.findByLabelText('姓名');

    act(() => api.coverValue({ name: 'yyy' }));

    await waitFor(() => expect((input as HTMLInputElement).value).toBe('yyy'));
    expect(api.formData()).toEqual({ name: 'yyy' });
  });

  // @cost ~250ms
  it('resetFields 把界面和模型一起恢复默认值', async () => {
    const mounted = mount([{ type: 'input', field: 'name', title: '姓名', value: 'init' }]);
    const api = await ready(mounted);
    const input = await screen.findByLabelText('姓名');

    await userEvent.type(input, 'X');
    await waitFor(() => expect(api.getValue('name')).toBe('initX'));

    act(() => api.resetFields());

    await waitFor(() => expect((input as HTMLInputElement).value).toBe('init'));
    expect(api.getValue('name')).toBe('init');
  });

  // @cost ~300ms
  it('日期：字符串回显不崩，程序化写入按 valueFormat 显示', async () => {
    const mounted = mount([{ type: 'datePicker', field: 'day', title: '日期', value: '2026-01-02' }]);
    const api = await ready(mounted);
    const input = await screen.findByLabelText('日期');
    expect((input as HTMLInputElement).value).toBe('2026-01-02');

    act(() => api.setValue('day', '2026-03-04'));

    await waitFor(() => expect((input as HTMLInputElement).value).toBe('2026-03-04'));
    expect(api.getValue('day')).toBe('2026-03-04');
  });
});
