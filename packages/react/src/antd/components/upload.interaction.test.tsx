// @vitest-environment jsdom
/**
 * 上传组件把 antd Upload 的请求 props 传下去（action / headers / data / name / accept…）。
 *
 * 回归点：`action` 不传给 AntUpload 时，rc-upload 组出来的 customRequest option 里没有 action，
 * 核心 fetch 通道会 POST 到空地址 —— 面板里配的「上传的地址」等于没配。
 */
import { createElement } from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import FcUpload from './Upload';
import { installDomShims } from '../testEnv';

installDomShims();

afterEach(() => {
  cleanup();
});

describe('fcUpload：请求 props 透传', () => {
  // @cost ~300ms
  it('选文件后 customRequest 拿到面板配置的 action / name / method', async () => {
    const fetch = vi.fn(() => Promise.resolve());
    const { container } = render(
      createElement(FcUpload as any, {
        action: '/123',
        method: 'put',
        name: 'attachment',
        accept: '.txt',
        headers: { 'X-Token': 't' },
        data: { biz: 'demo' },
        listType: 'text',
        formCreateInject: { api: { fetch }, t: (key: string) => key },
      }),
    );

    const input = container.querySelector('input[type=file]') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.getAttribute('accept')).toBe('.txt');

    const file = new File(['hello'], 'demo.txt', { type: 'text/plain' });
    await act(async () => {
      await userEvent.upload(input, file);
    });

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const option: any = (fetch as any).mock.calls[0][0];
    expect(option.action).toBe('/123');
    expect(option.method).toBe('put');
    expect(option.filename).toBe('attachment');
    expect(option.headers).toEqual({ 'X-Token': 't' });
    expect(option.data).toEqual({ biz: 'demo' });
  });
});
