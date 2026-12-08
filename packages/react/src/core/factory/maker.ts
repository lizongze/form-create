/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/factory/maker.js`。
 *
 * `makerFactory()` 提供两件事：
 * - `create(type, field, title)`：不经 UI 适配层的通用构造；
 * - `factory(name, init)`：给适配层注册同名构造器（`factory('input')` → `maker.input`）。
 */
import { creatorFactory } from './creator';

const commonMaker = creatorFactory('');

export function create(type: string, field: string, title: string): any {
  const make = commonMaker('', field);
  make._data.type = type;
  make._data.title = title;
  return make;
}

export default function makerFactory() {
  return {
    create,
    factory: creatorFactory,
  };
}
