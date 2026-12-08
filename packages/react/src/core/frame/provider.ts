/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/frame/provider.ts`（上游 `provider.js`，297 行）。
 *
 * 四类"属性副作用"provider，由 handler 注册到 bus 的 `p:<name>:<type>:<input>` 频道：
 * - `loadData`：`effect` 里的 `{attr|template|handler, to, default, copy, modify, wait, watch}` 解析后写入 rule；
 * - `t`：多语言文案属性；
 * - `componentValidate`：组件自带校验（`{method}`）转成 `validate: [{validator}]`；
 * - `fetch`：`{action|key, to, parse, watch, wait, onError}` 拉取选项/数据，含全局数据缓存。
 *
 * 与上游一致的行为：`loaded` 与 `watch` 是同一个入口；`deleted` 会解绑并清掉 provider 写入的属性；
 * `fetch` 的 `wait` 默认 600ms、`loadData` 默认 300ms（debounce）。
 */
import { debounce, deepCopy, deepSet, err, hasProperty, is, toArray, toPromise } from '../../utils';
import { nextTick } from '../reactivity';
import { byCtx, deepGet, invoke, parseFn } from './util';

const loadData = function (fc: any) {
  const provider: any = {
    name: 'loadData',
    _fn: [] as any[],
    loaded(inject: any, rule: any, api: any) {
      this.deleted(inject);
      nextTick(() => {
        const attrs = toArray(inject.getValue());
        const unwatchs: Array<() => void> = [];
        attrs.forEach((attr: any) => {
          if (attr && (attr.attr || attr.template || attr.handler)) {
            let fn: any = (get: any) => {
              let group: any;
              if (rule && rule.__fc__) {
                group = rule.__fc__.getParentGroup();
              }
              let value: any;
              if (attr.template) {
                value = fc.$handle.loadStrVar(
                  attr.template,
                  get,
                  group ? { rule, value: fc.$handle.subRuleData[group.id] || {} } : null,
                );
              } else if (attr.handler && is.Function(attr.handler)) {
                value = attr.handler(get, rule, api);
              } else {
                value = fc.$handle.loadStrVar(
                  `{{${attr.attr}}}`,
                  get,
                  group ? { rule, value: fc.$handle.subRuleData[group.id] || {} } : null,
                );
              }
              if ((value == null || value === '') && attr.default != null) {
                value = attr.default;
              }
              if (attr.copy !== false) {
                value = deepCopy(value);
              }
              const _rule = attr.modify ? rule : inject.getProp();
              if (attr.to === 'child') {
                if (_rule.children) {
                  _rule.children[0] = value;
                } else {
                  _rule.children = [value];
                }
              } else {
                deepSet(_rule, attr.to || 'options', value);
              }
              api.sync(rule);
            };
            const callback = (get: any) => fn(get);
            const unwatch = fc.watchLoadData(callback);
            fn = debounce(fn, attr.wait || 300);
            if (attr.watch !== false) {
              unwatchs.push(unwatch);
            } else {
              unwatch();
            }
          }
        });
        this._fn[inject.id] = unwatchs;
      });
    },
    deleted(inject: any) {
      if (this._fn[inject.id]) {
        this._fn[inject.id].forEach((un: () => void) => {
          un();
        });
        delete this._fn[inject.id];
      }
      inject.clearProp();
    },
  };
  provider.watch = provider.loaded;
  return provider;
};

const t = function (fc: any) {
  const provider: any = {
    name: 't',
    _fn: [] as any[],
    loaded(inject: any, rule: any, api: any) {
      this.deleted(inject);
      const attrs = inject.getValue() || {};
      const unwatchs: Array<() => void> = [];
      Object.keys(attrs).forEach((key) => {
        const attr = attrs[key];
        if (attr) {
          const isObj = typeof attr === 'object';
          let fn: any = (get: any) => {
            const value = fc.t(isObj ? attr.attr : attr, isObj ? attr.params : null, get);
            const _rule = isObj && attr.modify ? rule : inject.getProp();
            if (key === 'child') {
              if (_rule.children) {
                _rule.children[0] = value;
              } else {
                _rule.children = [value];
              }
            } else {
              deepSet(_rule, key, value);
            }
            api.sync(rule);
          };
          const callback = (get: any) => fn(get);
          const unwatch = fc.watchLoadData(callback);
          fn = debounce(fn, attr.wait || 300);
          if (attr.watch !== false) {
            unwatchs.push(unwatch);
          } else {
            unwatch();
          }
        }
      });
      this._fn[inject.id] = unwatchs;
    },
    deleted(inject: any) {
      if (this._fn[inject.id]) {
        this._fn[inject.id].forEach((un: () => void) => {
          un();
        });
        delete this._fn[inject.id];
      }
      inject.clearProp();
    },
  };
  provider.watch = provider.loaded;
  return provider;
};

const componentValidate = {
  name: 'componentValidate',
  load(attr: any, rule: any, api: any) {
    let options = attr.getValue();
    if (!options || options.method === false) {
      attr.clearProp();
      api.clearValidateState([rule.field]);
    } else {
      if (!is.Object(options)) {
        options = { method: options };
      }
      const method = options.method;
      const validate: any = {
        ...options,
        validator(...args: any[]) {
          const ctx = byCtx(rule);
          if (ctx) {
            return api.exec(
              ctx.id,
              is.String(method) ? method : 'formCreateValidate',
              ...args,
              {
                attr,
                rule,
                api,
              },
            );
          }
          return undefined;
        },
      };
      delete validate.method;
      attr.getProp().validate = [validate];
    }
  },
  watch(...args: any[]) {
    (componentValidate as any).load(...args);
  },
};

const fetch = function (fc: any) {
  function parseOpt(option: any) {
    if (is.String(option)) {
      option = {
        action: option,
        to: 'options',
      };
    }
    return option;
  }

  function run(inject: any, rule: any, api: any) {
    let option = inject.value;
    fetchAttr.deleted(inject);
    if (is.Function(option)) {
      option = option(rule, api);
    }
    option = parseOpt(option);

    const set = (val: any) => {
      if (val === undefined) {
        inject.clearProp();
      } else {
        deepSet(inject.getProp(), option.to || 'options', val);
      }
      if (val != null && option && option.key && fc.$handle.options.globalData[option.key]) {
        fc.fetchCache.set(fc.$handle.options.globalData[option.key], { status: true, data: val });
      }
      api.sync(rule);
    };

    if (!option || (!option.action && !option.key)) {
      set(undefined);
      return;
    }
    option = deepCopy(option);
    if (!option.to) {
      option.to = 'options';
    }

    const onError = option.onError;

    const check = () => {
      if (!inject.getValue()) {
        inject.clearProp();
        api.sync(rule);
        return true;
      }
      return false;
    };
    fetchAttr._fn[inject.id] = fc.watchLoadData(
      debounce((get: any, change: any) => {
        if (change && option.watch === false) {
          return fetchAttr._fn[inject.id]();
        }
        if (option.key) {
          fc.targetRule = rule;
          const res = get('$globalData.' + option.key);
          delete fc.targetRule;
          if (res) {
            if (check()) return;
            set(res);
          }
          return;
        }
        const _option = fc.$handle.loadFetchVar(deepCopy(option), get, rule);
        const config: any = {
          headers: {},
          ..._option,
          onSuccess(body: any, flag?: boolean) {
            if (check()) return;
            let fn: any = (v: any) => (flag ? v : hasProperty(v, 'data') ? v.data : v);
            const parse = parseFn(_option.parse);
            if (is.Function(parse)) {
              fn = parse;
            } else if (parse && is.String(parse)) {
              fn = (v: any) => {
                return deepGet(v, parse as string);
              };
            }
            toPromise(fn(body, rule, api)).then((res) => {
              set(res);
            });
          },
          onError(e: any) {
            set(undefined);
            if (check()) return;
            (onError || ((e: any) => err(e.message || 'fetch fail ' + _option.action)))(e, rule, api);
          },
        };
        fc.$handle
          .beforeFetch(config, { rule, api })
          .then(() => {
            if (is.Function(_option.action)) {
              toPromise(_option.action(rule, api))
                .then((val) => {
                  config.onSuccess(val, true);
                })
                .catch((e: any) => {
                  config.onError(e);
                });
              return;
            }
            invoke(() => fc.create.fetch(config, { inject, rule, api }));
          })
          .catch(() => undefined);
      }, option.wait || 600),
    );
  }

  const fetchAttr: any = {
    name: 'fetch',
    _fn: [] as any[],
    loaded(...args: [any, any, any]) {
      run(...args);
    },
    watch(...args: [any, any, any]) {
      run(...args);
    },
    deleted(inject: any) {
      if (this._fn[inject.id]) {
        this._fn[inject.id]();
        delete this._fn[inject.id];
      }
      inject.clearProp();
    },
  };

  return fetchAttr;
};

export default {
  fetch,
  loadData,
  t,
  componentValidate,
};

export { componentValidate };
