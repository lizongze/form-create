/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/frame/index.ts`（上游 `index.js`，797 行）。
 *
 * 这是整个运行时的"工厂 + 实例"入口：
 * - `FormCreateFactory(config)` 收集组件/解析器/指令/数据源/服务商，返回一个可调用的工厂对象
 *   （`formCreate.create(...)`、`formCreate.maker.xxx`、`formCreate.component(...)` …）；
 * - `FormCreate` 实例负责 `options` 的合并、全局数据/变量/语言解析、`getLoadData`/`watchLoadData`、
 *   生命周期转发与 `$handle`（Handler）的创建。
 *
 * React 适配点（其余逐行对应）：
 * - `$form()` 返回 React 组件 `FcForm`（由 `createFcComponent` 生成）；
 * - `create(rules, option)` 用 `createRoot` + `flushSync` 同步挂载，`onReady` 回传 `fapi`；
 * - `install()` 在 Vue 里注册到 app，这里只合并全局配置（React 没有插件安装概念）；
 * - `useApp()` 收集的回调在 `install()` 时以空 app 对象调用（保留扩展点，不做 Vue mixin）。
 */
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

import { debounce, deepCopy, deepSet, extend, hasProperty, is, Mitt, toCase, uniqueId } from '../../utils';
import { computed, nextTick, reactive, ref, watch } from '../reactivity';
import { CreateNodeFactory } from '../factory/node';
import { createManager } from '../factory/manager';
import {
  copyRule,
  copyRules,
  deepGet,
  invoke,
  mergeGlobal,
  mergeRule,
  parseFn,
  parseJson,
  setPrototypeOf,
  toJson,
} from './util';
import { arrayAttrs, keyAttrs, normalAttrs } from './attrs';
import { appendProto } from '../factory/creator';
import { createFcComponent } from '../components/formCreate';
import FcFragment from '../components/fragment';
import baseLanguage from './language';
import { cookieDriver, localStorageDriver, sessionStorageDriver } from './dataDriver';
import providers from './provider';
import Handler from '../handler';
import makerFactory from '../factory/maker';
import BaseParser from '../factory/parser';
import html from '../parser/html';
import xhrFetch from './fetch';

const instance: Record<string, any> = {};
const defValueTag = Symbol('defValue');

export default function FormCreateFactory(config: any): any {
  const components: Record<string, any> = {
    [FcFragment.displayName as string]: FcFragment,
  };
  const parsers: Record<string, any> = {};
  const directives: Record<string, any> = {};
  const modelFields: Record<string, any> = {};
  const drivers: Record<string, any> = {};
  const useApps: Array<(create: any, app: any) => void> = [];
  const listener: Array<{ name: string; callback: (...args: any[]) => void }> = [];
  const extendApiFn: any[] = config.extendApi ? [config.extendApi] : [];
  const providerMap: Record<string, any> = { ...providers };
  const maker = makerFactory();
  let globalConfig: any = { global: {} };
  const isMobile = config.isMobile === true;
  // `create()` 用独立 React root 挂载，拿不到应用根节点上的 Provider 上下文；
  // UI 适配层可注册一个包装器（antd 用它套 ConfigProvider 的 locale/theme）。
  const wrapRoot = typeof config.rootWrapper === 'function' ? config.rootWrapper : null;
  const loadData = reactive({ $mobile: isMobile });
  const CreateNode = CreateNodeFactory();
  const formulas: Record<string, any> = {};
  const prototype: Record<string, any> = {};

  exportAttrs(config.attrs || {});

  function getApi(name: string) {
    const val = instance[name];
    if (Array.isArray(val)) {
      return val.map((v) => v.api());
    } else if (val) {
      return val.api();
    }
    return undefined;
  }

  function useApp(fn: (create: any, app: any) => void) {
    useApps.push(fn);
  }

  function nameProp(first: any, ...rest: any[]) {
    if (rest.length === 0) {
      return { id: first && first.name, prop: first };
    }
    return { id: first, prop: rest[0] };
  }

  function directive(...args: any[]) {
    const data = (nameProp as any)(...args);
    if (data.id && data.prop) directives[data.id] = data.prop;
  }

  function register(...args: any[]) {
    const data = (nameProp as any)(...args);
    if (data.id && data.prop) {
      providerMap[data.id] = is.Function(data.prop)
        ? data.prop
        : {
            ...data.prop,
            name: data.id,
          };
    }
  }

  function componentAlias(alias: Record<string, string>) {
    (CreateNode as any).use(alias);
  }

  function parser(key: any, ...rest: any[]) {
    if (arguments.length === 0) {
      return BaseParser;
    } else if (typeof key === 'string' && arguments.length === 1) {
      return parsers[toCase(key)];
    }
    const data = (nameProp as any)(key, ...rest);
    if (!data.id || !data.prop) return BaseParser;
    const name = toCase(data.id);
    const parserDef = data.prop;
    const base = parserDef.merge === true ? parsers[name] : undefined;
    parsers[name] = setPrototypeOf(parserDef, base || BaseParser);
    (maker as any)[name] = (maker as any).factory(name);
    parserDef.maker && extend(maker, parserDef.maker);
    return undefined;
  }

  function component(id: any, comp?: any) {
    let name: string;
    if (is.String(id)) {
      name = id;
      if (comp === undefined) {
        return components[name];
      }
    } else {
      name = id.displayName || id.name;
      comp = id;
    }
    if (!name || !comp) return;
    const nameAlias = toCase(name);
    components[name] = comp;
    components[nameAlias] = comp;
    delete (CreateNode as any).aliasMap[name];
    delete (CreateNode as any).aliasMap[nameAlias];
    delete parsers[name];
    delete parsers[nameAlias];
    if (comp.formCreateParser) parser(name, comp.formCreateParser);
  }

  function create(rules: any[], option?: any, extraProps?: any): any {
    const opt = option || {};
    // `el` 只是挂载宿主，不能进 option（option 会被 JSON 序列化/参与响应式，DOM 节点会造成循环引用）
    const host = opt.el || document.body;
    const formOption = { ...opt };
    delete formOption.el;
    const div = document.createElement('div');
    host.appendChild(div);
    const root = createRoot(div);
    let fapi: any;
    const node = createElement(FcComponent, {
      rule: rules,
      option: formOption,
      ...(extraProps || {}),
      onReady: (api: any) => {
        fapi = api;
        if (extraProps && typeof extraProps.onReady === 'function') extraProps.onReady(api);
      },
    });
    flushSync(() => {
      root.render(wrapRoot ? wrapRoot(node) : node);
    });
    // 便于调用方（设计器面板等）在卸载时销毁 React root
    if (fapi) fapi.__unmount = () => root.unmount();
    return fapi;
  }

  function factory(inherit?: boolean) {
    const _config = { ...config };
    if (inherit) {
      _config.inherit = {
        components,
        parsers,
        directives,
        modelFields,
        providers: providerMap,
        useApps,
        maker,
        formulas,
        loadData,
      };
    } else {
      delete _config.inherit;
    }
    return FormCreateFactory(_config);
  }

  function setModelField(name: string, field: any) {
    modelFields[name] = field;
  }

  function setFormula(name: string, fn: any) {
    formulas[name] = fn;
  }

  function setDriver(name: string, driver: any) {
    const parent = drivers[name] || {};
    const driverParsers = parent.parsers || {};
    if (driver.parsers) {
      Object.keys(driver.parsers).forEach((k) => {
        driverParsers[k] = setPrototypeOf(driver.parsers[k], BaseParser);
      });
    }
    driver.name = name;
    drivers[name] = { ...parent, ...driver, parsers: driver.parsers ? driverParsers : parent.parsers };
  }

  function refreshData(id?: string) {
    if (id) {
      Object.keys(instance).forEach((v) => {
        const apis = Array.isArray(instance[v]) ? instance[v] : [instance[v]];
        apis.forEach((that: any) => {
          that.bus.$emit('$loadData.' + id);
        });
      });
    }
  }

  function setData(id: string, data: any) {
    deepSet(loadData, id, data);
    refreshData(id);
  }

  function setDataDriver(id: string, data: any) {
    const callback: any = (...args: any[]) => {
      return invoke(() => data(...args));
    };
    callback._driver = true;
    setData(id, callback);
  }

  function getData(id?: string, def?: any) {
    const split = (id || '').split('.');
    const key = split.shift() as string;
    const field = split.join('.');
    if (!hasProperty(loadData, key)) {
      (loadData as any)[key] = defValueTag;
    }
    if ((loadData as any)[key] !== defValueTag) {
      let val = (loadData as any)[key];
      if (val && val._driver) {
        val = val(field);
      } else if (split.length) {
        val = deepGet(val, split);
      }
      return val == null || val === '' ? def : val;
    }
    return def;
  }

  function extendApi(fn: any) {
    extendApiFn.push(fn);
  }

  function removeData(id: string) {
    delete (loadData as any)[id];
    refreshData(id);
  }

  function on(name: string, callback: (...args: any[]) => void) {
    listener.push({ name, callback });
  }

  /**
   * 运行期实例（对应上游 `function FormCreate(vm)`）。
   */
  function FormCreate(this: any, vm: any) {
    extend(this, {
      id: uniqueId(),
      create,
      vm,
      manager: createManager(config.manager),
      parsers,
      providers: providerMap,
      modelFields,
      formulas,
      isMobile,
      rules: vm.props.rule,
      name: vm.props.name || uniqueId(),
      inFor: vm.props.inFor,
      prop: {
        components,
        directives,
      },
      get: null,
      drivers,
      renderDriver: null,
      refreshData,
      loadData,
      CreateNode,
      bus: Mitt(),
      unwatch: new Set(),
      options: ref({}),
      extendApiFn,
      fetchCache: new WeakMap(),
      tmpData: reactive({}),
    });
    (this.unwatch as any).push = (this.unwatch as any).add;
    listener.forEach((item) => {
      this.bus.$on(item.name, item.callback);
    });
    nextTick(() => {
      watch(
        this.options,
        () => {
          this.$handle.$manager.updateOptions(this.options.value);
          this.api().refresh();
        },
        { deep: true },
      );
    });
    extend(vm.appContext.components, components);
    extend(vm.appContext.directives, directives);
    this.$handle = new (Handler as any)(this);
    if (this.name) {
      if (this.inFor) {
        if (!instance[this.name]) instance[this.name] = [];
        instance[this.name].push(this);
      } else {
        instance[this.name] = this;
      }
    }
  }

  (FormCreate as any).isMobile = isMobile;

  extend(FormCreate.prototype, {
    init(this: any) {
      if (this.isSub()) {
        this.unwatch.add(
          watch(
            () => this.vm.setupState.parent.setupState.fc.options.value,
            () => {
              this.initOptions();
              this.$handle.api.refresh();
            },
            { deep: true, flush: 'sync' },
          ),
        );
      }
      if (this.vm.props.driver) {
        this.renderDriver =
          typeof this.vm.props.driver === 'object' ? this.vm.props.driver : this.drivers[this.vm.props.driver];
      }
      if (!this.renderDriver && this.vm.setupState.parent) {
        this.renderDriver = this.vm.setupState.parent.setupState.fc.renderDriver;
      }
      if (!this.renderDriver) {
        this.renderDriver = this.drivers.default;
      }
      this.initOptions();
      this.$handle.init();
    },
    targetFormDriver(this: any, method: string, ...args: any[]) {
      this.bus.$emit(method, ...args);
      if (this.renderDriver && this.renderDriver[method]) {
        return invoke(() => this.renderDriver[method](...args));
      }
      return undefined;
    },
    t(this: any, id: string, params?: any, get?: any) {
      let value = get ? get('$t.' + id) : this.globalLanguageDriver(id);
      if (value == null) {
        value = '';
      }
      if (value && params) {
        Object.keys(params).forEach((param) => {
          const regex = new RegExp(`{${param}}`, 'g');
          value = value.replace(regex, params[param]);
        });
      }
      return value;
    },
    globalDataDriver(this: any, id: string) {
      const split = id.split('.');
      const key = split.shift() as string;
      const option = this.options.value.globalData && this.options.value.globalData[key];
      if (option) {
        if (option.type === 'static') {
          return deepGet(option.data, split);
        } else {
          let val;
          const res = this.fetchCache.get(option);
          if (res) {
            if (res.status) {
              val = deepGet(res.data, split);
            }
            if (!res.loading) {
              return val;
            }
            res.loading = false;
            this.fetchCache.set(option, res);
          } else {
            this.fetchCache.set(option, { status: false });
          }
          const reload = debounce(() => {
            unwatch();
            const cache = this.fetchCache.get(option);
            if (
              this.options.value.globalData &&
              Object.values(this.options.value.globalData).indexOf(option) !== -1
            ) {
              if (cache) {
                cache.loading = true;
                this.fetchCache.set(option, cache);
              }
              this.bus.$emit('$loadData.$globalData.' + key);
            } else {
              this.fetchCache.delete(option);
            }
          }, option.wait || 600);

          const _emit = (data: any) => {
            this.fetchCache.set(option, { status: true, data });
            this.bus.$emit('$loadData.$globalData.' + key);
          };

          const callback = (get: any, change: any) => {
            if (change && option.watch === false) {
              return unwatch();
            }
            if (change) {
              reload();
              return;
            }
            const options = this.$handle.loadFetchVar({ ...option }, get);
            options.targetRule = this.targetRule;
            this.$handle.api
              .fetch(options)
              .then((res: any) => {
                _emit(res);
              })
              .catch(() => {
                _emit(null);
              });
          };
          const unwatch = this.watchLoadData(callback);
          if (option.watch === false) {
            unwatch();
          }
          return val;
        }
      }
      return undefined;
    },
    getLocale(this: any) {
      const locale = this.vm.setupState.top.props.locale;
      if (locale && typeof locale === 'object') {
        return locale.name;
      }
      if (typeof locale === 'string') {
        return locale;
      }
      return 'zh-cn';
    },
    globalLanguageDriver(this: any, id: string) {
      const t = this.vm.setupState.top.props.t;
      const locale = this.vm.setupState.top.props.locale;
      let value: any;
      if (t) {
        value = invoke(() => t(id));
      }
      if (value == null && locale && typeof locale === 'object') {
        value = deepGet(locale, id);
      }
      if (value == null) {
        const language = this.options.value.language || {};
        const localeName = this.getLocale();
        value = deepGet(language[localeName] || {}, id);
        if (value == null) {
          value = deepGet(baseLanguage[localeName] || {}, id);
        }
      }
      return value;
    },
    globalVarDriver(this: any, id: string) {
      const split = id.split('.');
      const key = split.shift() as string;
      const option = this.options.value.globalVariable && this.options.value.globalVariable[key];
      if (option) {
        const handle = is.Function(option) ? option : parseFn(option.handle);
        if (handle) {
          const val = (handle as any)((...args: any[]) => this.$handle.api.getData(...args), this.$handle.api);
          return deepGet(val, split);
        }
      }
      return undefined;
    },
    setData(this: any, id: string, data: any, isGlobal?: boolean) {
      if (!isGlobal) {
        deepSet(this.vm.setupState.top.setupState.fc.tmpData, id, data);
        this.bus.$emit('$loadData.' + id);
      } else {
        setData(id, data);
      }
    },
    getLoadData(this: any, id?: string, def?: any) {
      let val: any = null;
      if (id != null) {
        let split = id.split('.');
        const key = split.shift() as string;
        val = deepGet(this.vm.setupState.top.setupState.fc.tmpData, id);
        if (val != null) {
          return val;
        } else if (key === '$topForm') {
          val = this.$handle.api.top.formData(true);
        } else if (key === '$scopeForm') {
          val = this.$handle.api.scope.formData(true);
        } else if (key === '$form') {
          val = this.$handle.api.formData(true);
        } else if (key === '$options') {
          val = this.options.value;
        } else if (key === '$globalData') {
          val = this.globalDataDriver(split.join('.'));
          split = [];
        } else if (key === '$var') {
          val = this.globalVarDriver(split.join('.'));
          split = [];
        } else if (key === '$locale') {
          val = this.getLocale();
          split = [];
        } else if (key === '$t') {
          val = this.globalLanguageDriver(split.join('.'));
          split = [];
        } else if (key === '$preview') {
          return this.$handle.preview;
        } else {
          val = getData(id);
          split = [];
        }
        if (val && split.length) {
          val = deepGet(val, split);
        }
      }
      return val == null || val === '' ? def : val;
    },
    watchLoadData(this: any, fn: (get: any, change: any) => void, wait?: number) {
      let unwatch: Record<string, any> = {};

      const get = (id: any, def?: any) => {
        let getValue: any;
        if (typeof id === 'object') {
          getValue = id.getValue;
          id = id.id;
        }
        if (unwatch[id]) {
          return unwatch[id].val;
        }
        const data = computed(() => {
          return getValue ? getValue() : this.getLoadData(id, def);
        });
        const split = id.split('.');
        const key = split.shift() as string;
        const key2 = split.shift() || '';
        const callback = debounce(() => {
          const temp = getValue ? getValue() : this.getLoadData(id, def);
          if (!unwatch[id]) {
            return;
          } else if (
            ((temp instanceof Function || is.Object(temp) || Array.isArray(temp)) &&
              temp === unwatch[id].val) ||
            JSON.stringify(temp) !== JSON.stringify(unwatch[id].val)
          ) {
            unwatch[id].val = temp;
            run(true);
          }
        }, wait || 0);
        const un = watch(data, () => {
          callback();
        });
        this.bus.$on('$loadData.' + key, callback);
        if (key2) {
          this.bus.$on('$loadData.' + key + '.' + key2, callback);
        }
        unwatch[id] = {
          fn: () => {
            this.bus.$off('$loadData.' + key, callback);
            if (key2) {
              this.bus.$off('$loadData.' + key + '.' + key2, callback);
            }
            un();
          },
          val: data.value,
        };
        return data.value;
      };

      const run = (flag: any) => {
        if (!this.get) {
          this.get = get;
        }
        invoke(() => {
          fn(get, flag);
        });
        if (this.get === get) {
          this.get = undefined;
        }
      };

      run(false);
      const un = () => {
        Object.keys(unwatch).forEach((k) => unwatch[k].fn());
        unwatch = {};
        this.unwatch.delete(un);
      };
      this.unwatch.add(un);
      return un;
    },
    isSub(this: any) {
      return this.vm.setupState.parent && this.vm.props.extendOption;
    },
    initOptions(this: any) {
      this.options.value = {};
      let options: any = {
        formData: {},
        submitBtn: {},
        resetBtn: {},
        globalEvent: {},
        globalData: {},
        ...deepCopy(globalConfig),
      };
      const isSubForm = this.isSub();
      if (isSubForm) {
        options = this.mergeOptions(
          options,
          this.vm.setupState.parent.setupState.fc.options.value || {},
          true,
        );
      }
      options = this.mergeOptions(options, this.vm.props.option);
      const api = this.api();
      this.targetFormDriver('initOptions', options, { api, isSubForm });
      this.updateOptions(options);
    },
    mergeOptions(this: any, target: any, opt: any, parent?: boolean) {
      opt = { ...(opt || {}) };
      parent &&
        [
          'page',
          'onSubmit',
          'onReset',
          'onCreated',
          'onChange',
          'onMounted',
          'mounted',
          'beforeUnmount',
          'beforeSubmit',
          'onBeforeUnmount',
          'onReload',
          'reload',
          'formData',
          'el',
          'globalClass',
          'style',
        ].forEach((n) => {
          delete opt[n];
        });
      if (opt.global) {
        target.global = mergeGlobal(target.global, opt.global);
        delete opt.global;
      }
      this.$handle.$manager.mergeOptions([opt], target);
      return target;
    },
    updateOptions(this: any, options: any) {
      this.options.value = this.mergeOptions(this.options.value, options);
      this.$handle.$manager.updateOptions(this.options.value);
      this.bus.$emit('$loadData.$options');
    },
    api(this: any) {
      return this.$handle.api;
    },
    render(this: any) {
      return this.$handle.render();
    },
    mounted(this: any) {
      this.$handle.mounted();
    },
    unmount(this: any) {
      invoke(() => this.$handle.lifecycle('beforeUnmount'));
      if (this.name) {
        if (this.inFor) {
          const idx = instance[this.name].indexOf(this);
          instance[this.name].splice(idx, 1);
        } else {
          delete instance[this.name];
        }
      }
      listener.forEach((item) => {
        this.bus.$off(item.name, item.callback);
      });
      this.tmpData = {};
      [...this.unwatch].forEach((fn: () => void) => fn());
      this.unwatch.clear();
      this.$handle.reloadRule([]);
    },
    updated(this: any) {
      this.$handle.bindNextTick(() => this.bus.$emit('next-tick', this.$handle.api));
    },
  });

  function useAttr(formCreate: any) {
    extend(formCreate, {
      version: config.version,
      ui: config.ui,
      isMobile,
      extendApi,
      getData,
      setDataDriver,
      setData,
      removeData,
      refreshData,
      maker,
      component,
      directive,
      setModelField,
      setFormula,
      setDriver,
      register,
      $vnode: () => FcFragment,
      parser,
      use(fn: any, opt?: any) {
        if (is.Function(fn.install)) fn.install(create, opt);
        else if (is.Function(fn)) fn(create, opt);
        return this;
      },
      factory,
      componentAlias,
      copyRule,
      copyRules,
  deepGet,
      mergeRule,
      fetch: xhrFetch,
      $form: () => FcComponent,
      parseFn,
      parseJson,
      toJson,
      useApp,
      getApi,
      on,
    });
  }

  function useStatic(formCreate: any) {
    extend(formCreate, {
      create,
      install(options?: any) {
        globalConfig = { ...globalConfig, ...(options || {}) };
        useApps.forEach((v) => {
          invoke(() => v(create, {}));
        });
      },
    });
  }

  useAttr(prototype);
  useStatic(prototype);

  setDataDriver('$cookie', cookieDriver);
  setDataDriver('$localStorage', localStorageDriver);
  setDataDriver('$sessionStorage', sessionStorageDriver);

  (CreateNode as any).use({ fragment: 'fcFragment' });

  setPrototypeOf(create as any, prototype as any);
  config.install && (create as any).use(config);

  parser(html as any);

  if (config.inherit) {
    const inherit = config.inherit;
    inherit.components && extend(components, inherit.components);
    inherit.parsers && extend(parsers, inherit.parsers);
    inherit.directives && extend(directives, inherit.directives);
    inherit.modelFields && extend(modelFields, inherit.modelFields);
    inherit.providers && extend(providerMap, inherit.providers);
    inherit.useApps && extend(useApps, inherit.useApps);
    inherit.maker && extend(maker, inherit.maker);
    inherit.loadData && extend(loadData, inherit.loadData);
    inherit.formulas && extend(formulas, inherit.formulas);
  }

  const FcComponent = createFcComponent(FormCreate);
  setPrototypeOf(FcComponent as any, prototype);
  (FcComponent as any).util = prototype;

  return FcComponent;
}

function exportAttrs(attrConfig: any) {
  const key = attrConfig.key || [];
  const array = attrConfig.array || [];
  const normal = attrConfig.normal || [];
  keyAttrs.push(...key);
  arrayAttrs.push(...array);
  normalAttrs.push(...normal);
  appendProto([...key, ...array, ...normal]);
}

export { FormCreateFactory, defValueTag };
