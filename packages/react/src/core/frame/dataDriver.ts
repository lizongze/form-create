/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/frame/dataDriver.js`。
 *
 * `$cookie` / `$localStorage` / `$sessionStorage` 三个数据源驱动：`getLoadData('$localStorage.user.name')`
 * 会先取 `user` 这段存储，再按 `.` 继续深取（由 `baseDriver` 拆包）。
 *
 * 与上游一致：存储值先尝试 `JSON.parse`，解析失败原样返回；取不到返回 `null`（不是 `undefined`）。
 */
import { deepGet } from './util';

export type Driver = (name: string) => any;

function getCookie(name: string): any {
  const prefix = name + '=';

  const decodedCookie = decodeURIComponent(document.cookie);
  const cookieArray = decodedCookie.split(';');

  for (let i = 0; i < cookieArray.length; i++) {
    let cookie = cookieArray[i];
    while (cookie.charAt(0) === ' ') {
      cookie = cookie.substring(1);
    }
    if (cookie.indexOf(prefix) === 0) {
      cookie = cookie.substring(prefix.length, cookie.length);
      try {
        return JSON.parse(cookie);
      } catch {
        return cookie;
      }
    }
  }
  return null;
}

function getLocalStorage(name: string): any {
  const value = localStorage.getItem(name);
  if (value) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return null;
}

function getSessionStorage(name: string): any {
  const value = sessionStorage.getItem(name);
  if (value) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return null;
}

export function baseDriver(driver: (name: string) => any, name: string): any {
  if (!name) {
    return null;
  }
  const split = name.split('.');
  const value = driver(split.shift() as string);

  if (!split.length) {
    return value;
  }
  if (value == null) {
    return null;
  }
  return deepGet(value, split);
}

export function cookieDriver(name: string): any {
  return baseDriver(getCookie, name);
}

export function localStorageDriver(name: string): any {
  return baseDriver(getLocalStorage, name);
}

export function sessionStorageDriver(name: string): any {
  return baseDriver(getSessionStorage, name);
}
