import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { asyncFetch, default as rawFetch } from './fetch';
import { cookieDriver, localStorageDriver, sessionStorageDriver } from './dataDriver';
import language from './language';
import { createVm } from '../vm';

/** 最小 XMLHttpRequest 替身：记录请求并同步触发 onload/onerror */
class FakeXHR {
  static instances: FakeXHR[] = [];

  upload = { addEventListener: (_type: string, fn: any) => { this._progress = fn; } };

  _progress: any = null;

  status = 200;

  responseText = '{"ok":true}';

  response: any = undefined;

  method = '';

  url = '';

  headers: Record<string, string> = {};

  body: any = undefined;

  onload: (() => void) | null = null;

  onerror: ((e: any) => void) | null = null;

  withCredentials = false;

  constructor() {
    FakeXHR.instances.push(this);
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(k: string, v: string) {
    this.headers[k] = v;
  }

  send(body: any) {
    this.body = body;
  }

  finish() {
    this.onload && this.onload();
  }
}

describe('core/frame（dataDriver / fetch / language）与 vm 适配层', () => {
  beforeEach(() => {
    FakeXHR.instances = [];
    (globalThis as any).XMLHttpRequest = FakeXHR;
  });

  afterEach(() => {
    delete (globalThis as any).XMLHttpRequest;
    delete (globalThis as any).document;
    delete (globalThis as any).localStorage;
    delete (globalThis as any).sessionStorage;
    vi.restoreAllMocks();
  });

  // @cost ~1ms
  it('cookieDriver 解 JSON 并支持点路径下钻', () => {
    (globalThis as any).document = { cookie: 'a=1; user=%7B%22name%22%3A%22lin%22%7D' };
    expect(cookieDriver('a')).toBe(1);
    expect(cookieDriver('user.name')).toBe('lin');
    expect(cookieDriver('missing')).toBeNull();
    expect(cookieDriver('')).toBeNull();
  });

  // @cost ~1ms
  it('localStorage / sessionStorage 驱动解析 JSON，非法 JSON 原样返回', () => {
    const store: Record<string, string> = { obj: '{"x":1}', raw: 'plain' };
    (globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null };
    (globalThis as any).sessionStorage = { getItem: (k: string) => store[k] ?? null };
    expect(localStorageDriver('obj.x')).toBe(1);
    expect(localStorageDriver('raw')).toBe('plain');
    expect(sessionStorageDriver('obj')).toEqual({ x: 1 });
    expect(sessionStorageDriver('none')).toBeNull();
  });

  // @cost ~2ms
  it('fetch 按 dataType=json 发送 JSON 体并设置 content-type', () => {
    const onSuccess = vi.fn();
    rawFetch({ action: '/api/list', method: 'post', data: { a: 1 }, dataType: 'json', onSuccess });
    const xhr = FakeXHR.instances[0];
    expect(xhr.method).toBe('post');
    expect(xhr.url).toBe('/api/list');
    expect(xhr.headers['content-type']).toBe('application/json');
    expect(xhr.body).toBe('{"a":1}');
    xhr.finish();
    expect(onSuccess).toHaveBeenCalledWith({ ok: true });
  });

  // @cost ~2ms
  it('fetch 的 query 拼进 URL，null/undefined 变空串', () => {
    rawFetch({ action: '/api/list', query: { q: 'x', empty: null, none: undefined }, onSuccess: vi.fn() });
    const xhr = FakeXHR.instances[0];
    expect(xhr.url).toBe('/api/list?q=x&empty=&none=');
  });

  // @cost ~2ms
  it('fetch 非 2xx 走 onError 并带上 status/url', () => {
    const onError = vi.fn();
    rawFetch({ action: '/api/fail', onError });
    const xhr = FakeXHR.instances[0];
    xhr.status = 500;
    xhr.responseText = 'oops';
    xhr.finish();
    expect(onError).toHaveBeenCalledTimes(1);
    const [err, body] = onError.mock.calls[0];
    expect(err.status).toBe(500);
    expect(err.url).toBe('/api/fail');
    expect(body).toBe('oops');
  });

  // @cost ~2ms
  it('asyncFetch 用 parse 字符串路径取响应子字段', async () => {
    const fakeFetch = (opt: any) => opt.onSuccess({ data: { list: [1, 2] } });
    await expect(asyncFetch({ action: '/x', parse: 'data.list' }, fakeFetch)).resolves.toEqual([1, 2]);
  });

  // @cost ~2ms
  it('asyncFetch 支持 parse 函数，并在失败时 reject', async () => {
    const fakeFetch = (opt: any) => opt.onSuccess({ list: [3] });
    await expect(asyncFetch({ action: '/x', parse: (res: any) => res.list }, fakeFetch)).resolves.toEqual([3]);

    const rejectFetch = (opt: any) => opt.onError(new Error('net'));
    await expect(asyncFetch({ action: '/x' }, rejectFetch)).rejects.toThrow('net');
  });

  // @cost ~1ms
  it('内置语言包含中英文校验文案，且中文文案逐字保留', () => {
    expect(language['zh-cn'].required).toBe('{title}不能为空');
    expect(language['zh-cn'].validate.min).toBe('{title}必须大于等于 {min}');
    expect(language.en.validate.email).toBe('{title} is not a valid email');
  });

  // @cost ~1ms
  it('createVm 产出上游期望的结构（props/setupState/refs/appContext/emit）', () => {
    const vm = createVm({ props: { rule: [] }, setupState: { isShow: true } });
    expect(vm.props.rule).toEqual([]);
    expect(vm.setupState.isShow).toBe(true);
    expect(vm.refs).toEqual({});
    expect(vm.appContext.components).toEqual({});
    expect(typeof vm.emit).toBe('function');
    expect(vm.emit('x')).toBeUndefined();
  });
});
