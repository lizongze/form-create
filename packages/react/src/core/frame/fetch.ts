/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/frame/fetch.js`（源自 Element 的 ajax 实现）。
 *
 * 两个出口：
 * - `fetch(option)`：XHR 上传/下载，`option` 里的 `onProgress/onSuccess/onError` 是回调式；
 * - `asyncFetch(config, _fetch?, api?)`：Promise 包装，并用 `parse` 规则解析响应
 *   （函数、字符串路径、`$FN:` 快捷写法都支持，`parseFn` 的语义来自 utils/json）。
 *
 * 与上游一致的行为：`query` 里的 `null/undefined` 会被写成空串；`status` 不在 2xx 走 `onError`
 * 并带 `status/url`；`dataType` 不是 json 或带 `file` 时用 `FormData`。
 */
import { is, toPromise } from '../../utils';
import { parseFn } from '../../utils/json';
import { deepGet } from './util';

export interface FetchOption {
  action?: string;
  method?: string;
  query?: Record<string, any> | string;
  data?: Record<string, any>;
  file?: File;
  filename?: string;
  dataType?: string;
  headers?: Record<string, string>;
  withCredentials?: boolean;
  onProgress?: (evt: ProgressEvent & { percent?: number }) => void;
  onSuccess?: (body: any) => void;
  onError?: (err: any, body?: any) => void;
  /** 仅供 asyncFetch：响应解析规则（函数 / 路径字符串 / `$FN:` 等） */
  parse?: any;
  targetRule?: any;
}

function getError(action: string, option: FetchOption, xhr: XMLHttpRequest): any {
  const msg = `fail to ${action} ${xhr.status}'`;
  const err: any = new Error(msg);
  err.status = xhr.status;
  err.url = action;
  return err;
}

function getBody(xhr: XMLHttpRequest): any {
  const text = xhr.responseText || xhr.response;
  if (!text) {
    return text;
  }
  try {
    return JSON.parse(text as string);
  } catch {
    return text;
  }
}

export default function fetch(option: FetchOption): void {
  if (typeof XMLHttpRequest === 'undefined') {
    return;
  }

  const xhr = new XMLHttpRequest();
  let action = option.action || '';

  if (xhr.upload && option.onProgress) {
    xhr.upload.addEventListener('progress', (evt) => {
      const progress = evt as ProgressEvent & { percent?: number };
      progress.percent = evt.total > 0 ? (evt.loaded / evt.total) * 100 : 0;
      option.onProgress!(progress);
    });
  }

  if (option.query) {
    const query = is.String(option.query)
      ? option.query
      : Object.keys(option.query as Record<string, any>).reduce<Record<string, any>>((acc, key) => {
          const v = (option.query as Record<string, any>)[key];
          acc[key] = v === null || v === undefined ? '' : v;
          return acc;
        }, {});
    const queryString = new URLSearchParams(query as Record<string, string>).toString();
    if (queryString) {
      if (action.includes('?')) {
        action += `&${queryString}`;
      } else {
        action += `?${queryString}`;
      }
    }
  }

  xhr.onerror = function error(e: ProgressEvent) {
    option.onError && option.onError(e);
  };

  xhr.onload = function onload() {
    if (xhr.status < 200 || xhr.status >= 300) {
      option.onError && option.onError(getError(action, option, xhr), getBody(xhr));
      return;
    }
    option.onSuccess && option.onSuccess(getBody(xhr));
  };

  xhr.open(option.method || 'get', action, true);

  let formData: FormData | string | undefined;
  if (option.data || option.file) {
    if (option.file || (option.dataType || '').toLowerCase() !== 'json') {
      const fd = new FormData();
      Object.keys(option.data || {}).forEach((key) => {
        fd.append(key, (option.data as Record<string, any>)[key]);
      });
      formData = fd;
    } else {
      formData = JSON.stringify(option.data || {});
      xhr.setRequestHeader('content-type', 'application/json');
    }
  }

  if (option.file) {
    (formData as FormData).append(option.filename as string, option.file, option.file.name);
  }

  if (option.withCredentials && 'withCredentials' in xhr) {
    xhr.withCredentials = true;
  }

  const headers = option.headers || {};
  Object.keys(headers).forEach((item) => {
    if (headers[item] != null) {
      xhr.setRequestHeader(item, headers[item]);
    }
  });
  xhr.send(formData);
}

export function asyncFetch(config: FetchOption, _fetch?: (opt: FetchOption) => void, api?: any): Promise<any> {
  return new Promise((resolve, reject) => {
    (_fetch || fetch)({
      ...config,
      onSuccess(res: any) {
        let fn: (...args: any[]) => any = (v) => v;
        const parse = parseFn(config.parse);
        if (is.Function(parse)) {
          fn = parse as (...args: any[]) => any;
        } else if (parse && is.String(parse)) {
          fn = (v) => deepGet(v, parse as string);
        }
        toPromise(fn(res, config.targetRule, api)).then((result) => {
          resolve(result);
        });
      },
      onError(err: any) {
        reject(err);
      },
    });
  });
}
