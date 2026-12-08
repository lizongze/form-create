/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/handler/index.ts`（上游 `index.js`，143 行）。
 *
 * `Handler` 是运行期的中枢：持有 `fc`/`vm`、各级 ctx 索引、表单数据、`$manager`、`$render` 与 `api`，
 * 并把 inject/page/render/loader/input/context/lifecycle/effect 八个模块的方法混入原型。
 *
 * 与上游一致：构造末尾用 `fc.extendApiFn` 依次扩展 API（适配层可以往 `fapi` 上挂自己的方法）。
 */
import { extend, deepCopy, is } from '../../utils';
import { reactive } from '../reactivity';
import { funcProxy, invoke } from '../frame/util';
import Api from '../frame/api';
import Render from '../render';
import useInject from './inject';
import usePage from './page';
import useRender from './render';
import useLoader from './loader';
import useInput from './input';
import useContext from './context';
import useLifecycle from './lifecycle';
import useEffect from './effect';

export default function Handler(this: any, fc: any) {
  funcProxy(this, {
    options() {
      return fc.options.value || {};
    },
    bus() {
      return fc.bus;
    },
    preview() {
      if (fc.vm.props.preview != null) {
        return fc.vm.props.preview;
      } else if (fc.vm.setupState.parent && fc.vm.setupState.parent.props.preview != null) {
        return fc.vm.setupState.parent.props.preview;
      }
      return fc.options.value.preview || false;
    },
  });
  extend(this, {
    fc,
    vm: fc.vm,
    watching: false,
    loading: false,
    reloading: false,
    noWatchFn: null,
    deferSyncFn: null,
    isMounted: false,
    formData: reactive({}),
    subRuleData: reactive({}),
    subForm: {},
    form: reactive({}),
    appendData: {},
    ignoreFields: [],
    providers: {},
    cycleLoad: null,
    loadedId: 1,
    nextTick: null,
    changeStatus: false,
    pageEnd: true,
    nextReload: () => {
      this.lifecycle('reload');
    },
  });

  this.initData(fc.rules);

  this.$manager = new fc.manager(this);
  this.$render = new (Render as any)(this);
  this.api = fc.extendApiFn.reduce((api: any, fn: any) => {
    const extendApi = invoke(() => fn(api, this));
    if (extendApi && extendApi !== api) {
      extend(api, extendApi);
    }
    return api;
  }, Api(this));
}

const proto: Record<string, any> = {
  initData(rules: any[]) {
    extend(this, {
      ctxs: {},
      fieldCtx: {},
      nameCtx: {},
      sort: [],
      rules,
    });
  },
  init() {
    this.updateAppendData();
    this.useProvider();
    this.usePage();
    this.loadRule();
    this.$manager.__init();
    this.lifecycle('created');
  },
  updateAppendData() {
    this.appendData = {
      ...deepCopy(this.options.formData || {}),
      ...(this.fc.vm.props.modelValue || {}),
      ...this.appendData,
    };
  },
  isBreakWatch() {
    return this.loading || this.noWatchFn || this.reloading;
  },
  globalBeforeFetch(opt: any) {
    return new Promise<void>((resolve, reject) => {
      const source =
        this.options.beforeFetch && invoke(() => this.options.beforeFetch(opt, { api: this.api }));
      if (source && is.Function((source as any).then)) {
        (source as any).then(resolve).catch(reject);
      } else {
        resolve();
      }
    });
  },
  beforeFetch(opt: any) {
    return new Promise<void>((resolve, reject) => {
      const res = opt && opt.beforeFetch && invoke(() => opt.beforeFetch(opt, { api: this.api }));
      if (res && is.Function((res as any).then)) {
        (res as any).then(resolve).catch(reject);
      } else if (res === false) {
        reject();
      } else {
        resolve();
      }
    }).then(() => {
      return this.globalBeforeFetch(opt);
    });
  },
  beforeSubmit(formData: any) {
    return new Promise<void>((resolve, reject) => {
      const res =
        this.options.beforeSubmit && invoke(() => this.options.beforeSubmit(formData, { api: this.api }));
      if (res && is.Function((res as any).then)) {
        (res as any).then(resolve).catch(reject);
      } else if (res === false) {
        reject();
      } else {
        resolve();
      }
    });
  },
};
extend(Handler.prototype, proto);

useInject(Handler);
usePage(Handler);
useRender(Handler);
useLoader(Handler);
useInput(Handler);
useContext(Handler);
useLifecycle(Handler);
useEffect(Handler);

export { Handler };
