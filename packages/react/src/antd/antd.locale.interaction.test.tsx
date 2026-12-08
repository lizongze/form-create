// @vitest-environment jsdom
/**
 * 游离 root 的 antd 上下文：`formCreate.create(rules, { el })` 内部是新的 React root，
 * 拿不到应用根节点 ConfigProvider 的 locale/theme——日期/时间组件会退回英文 placeholder。
 *
 * 这里锁三件事：
 * 1. `create()` 挂出来的表单默认中文（请选择日期 / 请选择时间）；
 * 2. 宿主可以用 `setAntdRootConfig` 覆盖（示例：英文）；
 * 3. 树内渲染（`$form()` / FormRuntime）仍跟随外层 ConfigProvider，不被模块默认值强行改掉。
 */
import { createElement } from 'react';
import { ConfigProvider } from 'antd';
import enUS from 'antd/locale/en_US';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import antdFormCreate, { setAntdRootConfig } from './index';
import { installDomShims } from './testEnv';

installDomShims();

const RULE = [
  { type: 'datePicker', field: 'day', title: '日期' },
  { type: 'timePicker', field: 'time', title: '时间' },
];

const hosts: HTMLElement[] = [];

afterEach(() => {
  setAntdRootConfig({});
  cleanup();
  hosts.splice(0).forEach((host) => host.remove());
});

function mountDetached(rule: any[] = RULE) {
  const fc: any = antdFormCreate();
  const host = document.createElement('div');
  document.body.appendChild(host);
  hosts.push(host);
  const api = fc.create(rule, { el: host });
  return { api, host };
}

function placeholders(): string[] {
  return Array.from(document.querySelectorAll('.ant-picker input')).map(
    (el) => (el as HTMLInputElement).placeholder,
  );
}

describe('antd 游离 root 的 locale', () => {
  // @cost ~400ms
  it('create() 挂到宿主 div：日期/时间 placeholder 为中文', async () => {
    mountDetached();

    await waitFor(() => expect(document.querySelectorAll('.ant-picker input')).toHaveLength(2));
    expect(placeholders()).toEqual(['请选择日期', '请选择时间']);
  });

  // @cost ~400ms
  it('setAntdRootConfig 可覆盖游离 root 的 locale（英文）', async () => {
    setAntdRootConfig({ locale: enUS });
    mountDetached();

    await waitFor(() => expect(document.querySelectorAll('.ant-picker input')).toHaveLength(2));
    expect(placeholders()).toEqual(['Select date', 'Select time']);
  });

  // @cost ~300ms
  it('树内渲染仍跟随外层 ConfigProvider（不被模块默认 zh_CN 覆盖）', async () => {
    const fc: any = antdFormCreate();
    const Fc: any = fc.$form();
    render(
      createElement(
        ConfigProvider,
        { locale: enUS },
        createElement(Fc, { rule: RULE, option: {} }),
      ),
    );

    await waitFor(() => expect(document.querySelectorAll('.ant-picker input')).toHaveLength(2));
    expect(placeholders()).toEqual(['Select date', 'Select time']);
  });
});
