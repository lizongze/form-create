/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/render/index.ts`（上游 `index.js`，33 行）。
 *
 * `Render` 是渲染器的容器：持有 `$handle`/`fc`/`vm`/`$manager`、`CreateNode` 实例、
 * 强制刷新标记与临时输入回调；再把缓存（cache.ts）与渲染逻辑（render.ts）混入原型。
 */
import { extend } from '../../utils';
import { funcProxy } from '../frame/util';
import useCache from './cache';
import useRender from './render';

let id = 1;

export default function Render(this: any, handle: any) {
  extend(this, {
    $handle: handle,
    fc: handle.fc,
    vm: handle.vm,
    $manager: handle.$manager,
    vNode: new handle.fc.CreateNode(handle),
    force: false,
    tmpInput: null,
    id: id++,
  });

  funcProxy(this, {
    options() {
      return handle.options;
    },
    sort() {
      return handle.sort;
    },
  });

  this.initCache();
  this.initRender();
}

useCache(Render);
useRender(Render);
