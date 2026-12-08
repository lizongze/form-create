/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/frame/api.js`。
 *
 * 表单 API（63 个公开方法/属性）是**唯一的对外操作面**：`fapi.setValue`、`fapi.validate`、
 * `fapi.updateRule` 等都被业务代码与设计器直接调用，所以这层必须成员级对照，不做合并。
 *
 * 上游通过 `h`（handler 实例）访问规则上下文；本文件沿用同一形状，用 `HandlerLike`
 * 约束最小接口（handler 在 R4 落地后由它实现），避免为了类型把调用链提前改掉。
 *
 * 与上游的差异只在类型与取巧写法：`arguments.length` 改成 rest 参数判断，`$emit` 仍是 Vue 组件方法名
 * （由 R5 的适配组件提供同名方法），其余逻辑逐行对应。
 */
import { $set, deepCopy, extend, format, hasProperty, is, toJson } from '../../utils';
import { parseFn } from '../../utils/json';
import { nextTick } from '../reactivity';
import { asyncFetch } from './fetch';
import { byCtx, invoke, mergeRule } from './util';

function copy<T>(value: T): T {
  return deepCopy(value);
}

/**
 * 模型值变了以后通知 UI 适配层把视图同步过来。
 *
 * Vue 里组件的值由 props 驱动，改 `rule.value` 就会重渲染；React 的 antd 把值存在
 * 自己的 Form store 里，必须显式回推（antd 适配器的 `fieldChange`）。
 * 这里用鸭子类型调用，别的 UI 适配器不实现就是无操作。
 */
function syncView(h: HandlerLike, ctx: any): void {
  const manager = h.$manager;
  if (manager && typeof manager.fieldChange === 'function') {
    manager.fieldChange(ctx, ctx.rule.value);
  }
}

export interface HandlerLike {
  [key: string]: any;
}

export default function Api(h: HandlerLike): any {
  function tidyFields(fields?: any): any[] {
    if (is.Undef(fields)) return h.fields();
    else if (!Array.isArray(fields)) return [fields];
    return fields;
  }

  function props(fields: any, key: string, val: any): void {
    if (is.Undef(fields)) {
      fields = Object.keys({ ...h.fieldCtx, ...h.nameCtx });
    } else if (!Array.isArray(fields)) {
      fields = [fields];
    }
    fields.forEach((field: string) => {
      const ctxs = h.fieldCtx[field] || h.nameCtx[field];
      ctxs &&
        ctxs.forEach((ctx: any) => {
          $set(ctx.rule, key, val);
          h.$render.clearCache(ctx);
        });
    });
  }

  function allSubForm(): any[] {
    const subs = h.subForm;
    return Object.keys(subs).reduce((initial: any[], k) => {
      const sub = subs[k];
      if (!sub) return initial;
      if (Array.isArray(sub)) initial.push(...sub);
      else initial.push(sub);
      return initial;
    }, []);
  }

  const api: any = {
    get isScope() {
      return h.vm.props.subForm === false;
    },
    get isPreview() {
      return h.preview;
    },
    get config() {
      return h.options;
    },
    set config(val: any) {
      h.fc.options.value = val;
    },
    get options() {
      return h.options;
    },
    set options(val: any) {
      h.fc.options.value = val;
    },
    get form() {
      return h.form;
    },
    get rule() {
      return h.rules;
    },
    get parent() {
      return h.vm.setupState.parent && h.vm.setupState.parent.setupState.fapi;
    },
    get top() {
      if (api.parent) {
        return api.parent.top;
      }
      return api;
    },
    get scope() {
      let parent = h.vm;
      while (parent && parent.setupState.fapi) {
        if (!parent.props.subForm) {
          return parent.setupState.fapi;
        } else {
          parent = parent.setupState.parent;
        }
      }
      return api.top;
    },
    get children() {
      return allSubForm();
    },
    get siblings() {
      const inject = h.vm.setupState.getGroupInject();
      if (inject) {
        const subForm = inject.getSubForm();
        if (Array.isArray(subForm)) {
          return [...subForm];
        }
      }
      return undefined;
    },
    get index() {
      const siblings = api.siblings;
      if (siblings) {
        const idx = siblings.indexOf(api);
        return idx > -1 ? idx : undefined;
      }
      return undefined;
    },
    get formulas() {
      return { ...h.fc.formulas };
    },
    formData(fields?: any): any {
      if (fields == null || typeof fields === 'boolean') {
        const data: Record<string, any> = {};
        Object.keys(h.form).forEach((k) => {
          if (fields === true || h.ignoreFields.indexOf(k) === -1) {
            data[k] = copy(h.form[k]);
          }
        });
        return data;
      } else {
        return tidyFields(fields).reduce((initial: Record<string, any>, id: string) => {
          initial[id] = api.getValue(id);
          return initial;
        }, {});
      }
    },
    getValue(field: string): any {
      const ctx = h.getFieldCtx(field);
      if (!ctx) {
        if (h.options.appendValue !== false && hasProperty(h.appendData, field)) {
          return copy(h.appendData[field]);
        }
        return undefined;
      }
      return copy(ctx.rule.value);
    },
    coverValue(formData: any): void {
      const data = { ...(formData || {}) };
      h.deferSyncValue(() => {
        h.appendData = {};
        api.fields().forEach((key: string) => {
          const ctxs = h.fieldCtx[key];
          if (ctxs) {
            const flag = hasProperty(formData, key);
            ctxs.forEach((ctx: any) => {
              ctx.rule.value = flag ? formData[key] : undefined;
              syncView(h, ctx);
            });
            delete data[key];
          }
        });
        extend(h.appendData, data);
      }, true);
    },
    setValue(field: any, ...rest: any[]): void {
      let formData = field;
      if (rest.length >= 1) formData = { [field]: rest[0] };
      h.deferSyncValue(() => {
        Object.keys(formData).forEach((key) => {
          const ctxs = h.fieldCtx[key];
          if (!ctxs) return (h.appendData[key] = formData[key]);
          ctxs.forEach((ctx: any) => {
            ctx.rule.value = formData[key];
            syncView(h, ctx);
          });
        });
      }, true);
    },
    removeField(field: any): any {
      const ctx = h.getCtx(field);
      h.deferSyncValue(() => {
        h.getCtxs(field).forEach((c: any) => {
          c.rm();
        });
      }, true);
      return ctx ? ctx.origin : undefined;
    },
    removeRule(rule: any): any {
      const ctx = rule && byCtx(rule);
      if (!ctx) return;
      ctx.rm();
      return ctx.origin;
    },
    fields: () => h.fields(),
    append: (rule: any, after?: any, child?: boolean) => {
      let index = h.sort.length - 1;
      let rules: any[];
      const ctx = h.getCtx(after);

      if (ctx) {
        if (child) {
          rules = ctx.getPending('children', ctx.rule.children);
          if (!Array.isArray(rules)) return;
          index = ctx.rule.children.length - 1;
        } else {
          index = ctx.root.indexOf(ctx.origin);
          rules = ctx.root;
        }
      } else rules = h.rules;
      rules.splice(index + 1, 0, rule);
    },
    prepend: (rule: any, after?: any, child?: boolean) => {
      let index = 0;
      let rules: any[];
      const ctx = h.getCtx(after);

      if (ctx) {
        if (child) {
          rules = ctx.getPending('children', ctx.rule.children);
          if (!Array.isArray(rules)) return;
        } else {
          index = ctx.root.indexOf(ctx.origin);
          rules = ctx.root;
        }
      } else rules = h.rules;
      rules.splice(index, 0, rule);
    },
    hidden(state: any, fields?: any): void {
      props(fields, 'hidden', !!state);
      h.refresh();
    },
    hiddenStatus(id: any): boolean | undefined {
      const ctx = h.getCtx(id);
      if (!ctx) return;
      return !!ctx.rule.hidden;
    },
    display(state: any, fields?: any): void {
      props(fields, 'display', !!state);
      h.refresh();
    },
    displayStatus(id: any): boolean | undefined {
      const ctx = h.getCtx(id);
      if (!ctx) return;
      return !!ctx.rule.display;
    },
    disabled(disabled: any, fields?: any): void {
      tidyFields(fields).forEach((field) => {
        h.getCtxs(field).forEach((ctx: any) => {
          $set(ctx.rule.props, 'disabled', !!disabled);
        });
      });
      h.refresh();
    },
    required(required: any, fields?: any): void {
      const flag = !!required;
      tidyFields(fields).forEach((field) => {
        h.getCtxs(field).forEach((ctx: any) => {
          const value = hasProperty(ctx.rule, '$required')
            ? ctx.rule.$required
            : ctx.rule.effect && ctx.rule.effect.required;
          if (is.Object(value)) {
            $set(value, 'required', flag);
          } else {
            api.setEffect(ctx.id, 'required', flag);
          }
        });
      });
      h.refresh();
    },
    all(origin?: boolean): any[] {
      return Object.keys(h.ctxs).map((k) => {
        const ctx = h.ctxs[k];
        return origin ? ctx.origin : ctx.rule;
      });
    },
    model(origin?: boolean): Record<string, any> {
      return h.fields().reduce((initial: Record<string, any>, key: string) => {
        const ctx = h.fieldCtx[key][0];
        initial[key] = origin ? ctx.origin : ctx.rule;
        return initial;
      }, {});
    },
    component(origin?: boolean): Record<string, any> {
      return Object.keys(h.nameCtx).reduce((initial: Record<string, any>, key) => {
        const ctx = h.nameCtx[key].map((c: any) => (origin ? c.origin : c.rule));
        initial[key] = ctx.length === 1 ? ctx[0] : ctx;
        return initial;
      }, {});
    },
    bind(): any {
      return api.form;
    },
    reload: (rules: any) => {
      h.reloadRule(rules);
    },
    updateOptions(options: any): void {
      h.fc.updateOptions(options);
      api.refresh();
    },
    onSubmit(fn: any): void {
      api.updateOptions({ onSubmit: fn });
    },
    sync: (field: any) => {
      if (Array.isArray(field)) {
        field.forEach((v) => api.sync(v));
        return;
      }
      let ctxs = is.Object(field) ? byCtx(field) : h.getCtxs(field);
      if (!ctxs) {
        return;
      }
      ctxs = Array.isArray(ctxs) ? ctxs : [ctxs];
      ctxs.forEach((ctx: any) => {
        if (!ctx.deleted) {
          const subForm = h.subForm[ctx.id];
          if (subForm) {
            if (Array.isArray(subForm)) {
              subForm.forEach((form: any) => {
                form.refresh();
              });
            } else if (subForm) {
              subForm.refresh();
            }
          }
          h.$render.clearCache(ctx);
        }
      });
      h.refresh();
    },
    refresh: () => {
      allSubForm().forEach((sub) => {
        sub.refresh();
      });
      h.$render.clearCacheAll();
      h.refresh();
    },
    refreshOptions(): void {
      h.$manager.updateOptions(h.options);
      api.refresh();
    },
    hideForm: (hide: boolean) => {
      h.vm.setupState.isShow = !hide;
    },
    changeStatus: () => {
      return h.changeStatus;
    },
    clearChangeStatus: () => {
      h.changeStatus = false;
    },
    updateRule(id: any, rule: any): void {
      h.getCtxs(id).forEach((ctx: any) => {
        extend(ctx.rule, rule);
      });
    },
    updateRules(rules: Record<string, any>): void {
      Object.keys(rules).forEach((id) => {
        api.updateRule(id, rules[id]);
      });
    },
    mergeRule: (id: any, rule: any) => {
      h.getCtxs(id).forEach((ctx: any) => {
        mergeRule(ctx.rule, rule);
      });
    },
    mergeRules(rules: Record<string, any>): void {
      Object.keys(rules).forEach((id) => {
        api.mergeRule(id, rules[id]);
      });
    },
    getRule: (id: any, origin?: boolean) => {
      const ctx = h.getCtx(id);
      if (ctx) {
        return origin ? ctx.origin : ctx.rule;
      }
    },
    findType(type: string, origin?: boolean): any {
      let rule = undefined;
      Object.keys(h.ctxs).forEach((k) => {
        const ctx = h.ctxs[k];
        if (ctx.rule.type === type) {
          rule = origin ? ctx.origin : ctx.rule;
        }
      });
      return rule;
    },
    findTypes(type: string, origin?: boolean): any[] {
      const rules: any[] = [];
      Object.keys(h.ctxs).forEach((k) => {
        const ctx = h.ctxs[k];
        if (ctx.rule.type === type) {
          rules.push(origin ? ctx.origin : ctx.rule);
        }
      });
      return rules;
    },
    getRenderRule: (id: any) => {
      const ctx = h.getCtx(id);
      if (ctx) {
        return ctx.prop;
      }
    },
    getRefRule: (id: any): any[] | any => {
      const ctxs = h.getCtxs(id);
      if (ctxs) {
        const rules = ctxs.map((ctx: any) => {
          return ctx.rule;
        });
        return rules.length === 1 ? rules[0] : rules;
      }
    },
    setEffect(id: any, attr: string, value: any): void {
      const ctx = h.getCtx(id);
      if (ctx && attr) {
        if (attr[0] === '$') {
          attr = attr.substr(1);
        }
        if (hasProperty(ctx.rule, '$' + attr)) {
          $set(ctx.rule, '$' + attr, value);
        }
        if (!hasProperty(ctx.rule, 'effect')) {
          ctx.rule.effect = {};
        }
        $set(ctx.rule.effect, attr, value);
      }
    },
    clearEffectData(id: any, attr?: string): void {
      const ctx = h.getCtx(id);
      if (ctx) {
        if (attr && attr[0] === '$') {
          attr = attr.substr(1);
        }
        ctx.clearEffectData(attr);
        api.sync(id);
      }
    },
    updateValidate(id: any, validate: any, merge?: boolean): void {
      if (merge) {
        api.mergeRule(id, { validate });
      } else {
        props(id, 'validate', validate);
      }
    },
    updateValidates(validates: Record<string, any>, merge?: boolean): void {
      Object.keys(validates).forEach((id) => {
        api.updateValidate(id, validates[id], merge);
      });
    },
    refreshValidate(): void {
      api.refresh();
    },
    resetFields(fields?: any): void {
      tidyFields(fields).forEach((field) => {
        h.getCtxs(field).forEach((ctx: any) => {
          h.$render.clearCache(ctx);
          ctx.rule.value = copy(ctx.defaultValue);
          syncView(h, ctx);
        });
      });
      nextTick(() => {
        nextTick(() => {
          nextTick(() => {
            api.clearValidateState(fields);
          });
        });
      });
      if (fields == null) {
        is.Function(h.options.onReset) && invoke(() => h.options.onReset(api));
        h.vm.emit('reset', api);
      }
    },
    method(id: any, name: string): (...args: any[]) => any {
      const el = api.el(id);
      if (!el || !el[name]) throw new Error(format('err', `${name} 方法不存在`));
      return (...args: any[]) => {
        return el[name](...args);
      };
    },
    exec(id: any, name: string, ...args: any[]): any {
      return invoke(() => api.method(id, name)(...args));
    },
    toJson(space?: number | string): string {
      return toJson(api.rule, space);
    },
    trigger(id: any, event: string, ...args: any[]): void {
      const el = api.el(id);
      el && el.$emit(event, ...args);
    },
    el(id: any): any {
      const ctx = h.getCtx(id);
      if (ctx) return ctx.el || h.vm.refs[ctx.ref];
    },
    scrollTo(id: any, arg: ScrollIntoViewOptions = { block: 'center', inline: 'nearest', behavior: 'smooth' }): void {
      const raw = api.el(id);
      if (!raw) return;
      const root = raw.$el !== undefined ? raw.$el : raw;
      if (!root) return;
      const el = root.nodeType === 1 ? root : root.firstElementChild;
      el && typeof el.scrollIntoView === 'function' && el.scrollIntoView(arg);
    },
    focus(id: any): void {
      const raw = api.el(id);
      if (!raw) return;
      const tryFocus = (node: any): boolean => {
        if (!node || typeof node.focus !== 'function') return false;
        invoke(() => node.focus());
        return true;
      };
      if (tryFocus(raw)) return;
      const root = raw.$el !== undefined ? raw.$el : raw;
      if (tryFocus(root)) return;
      const el = root && (root.nodeType === 1 ? root : root.firstElementChild);
      if (tryFocus(el)) return;
      if (!el || !el.querySelector) return;
      const inner = el.querySelector(
        'input:not([type=hidden]):not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])',
      );
      tryFocus(inner);
    },
    closeModal: (id: any) => {
      h.bus.$emit('fc:closeModal:' + id);
    },
    getSubForm(field: any): any {
      const ctx = h.getCtx(field);
      return ctx ? h.subForm[ctx.id] : undefined;
    },
    getChildrenRuleList(id: any): any[] {
      const flag = typeof id === 'object';
      const ctx = flag ? byCtx(id) : h.getCtx(id);
      const rule = ctx ? ctx.rule : flag ? id : api.getRule(id);
      if (!rule) {
        return [];
      }
      const rules: any[] = [];
      const findRules = (children: any) => {
        children &&
          children.forEach((item: any) => {
            if (typeof item !== 'object') {
              return;
            }
            if (item.field) {
              rules.push(item);
            }
            rules.push(...api.getChildrenRuleList(item));
          });
      };
      findRules(ctx ? ctx.loadChildrenPending() : rule.children);
      return rules;
    },
    getParentRule(id: any): any {
      const flag = typeof id === 'object';
      const ctx = flag ? byCtx(id) : h.getCtx(id);
      return ctx.parent.rule;
    },
    getParentSubRule(id: any): any {
      const flag = typeof id === 'object';
      const ctx = flag ? byCtx(id) : h.getCtx(id);
      if (ctx) {
        const group = ctx.getParentGroup();
        if (group) {
          return group.rule;
        }
      }
    },
    getChildrenFormData(id: any, flag?: boolean): Record<string, any> {
      const rules = api.getChildrenRuleList(id);
      return rules.reduce((formData: Record<string, any>, rule: any) => {
        if (rule.ignore !== true || flag === true) {
          formData[rule.field] = copy(rule.value);
        }
        return formData;
      }, {});
    },
    setChildrenFormData(id: any, formData: Record<string, any>, cover?: boolean): void {
      const rules = api.getChildrenRuleList(id);
      h.deferSyncValue(() => {
        rules.forEach((rule: any) => {
          if (hasProperty(formData, rule.field)) {
            rule.value = formData[rule.field];
          } else if (cover) {
            rule.value = undefined;
          }
        });
      });
    },
    getGlobalEvent(name: string): any {
      let event = api.options.globalEvent[name];
      if (event) {
        if (typeof event === 'object') {
          event = event.handle;
        }
        return parseFn(event);
      }
      return undefined;
    },
    getGlobalData(name: string): Promise<any> {
      return new Promise((resolve, reject) => {
        const config = api.options.globalData[name];
        if (!config) {
          resolve(h.fc.loadData[name]);
        } else if (config.type === 'fetch') {
          api
            .fetch(config)
            .then((res: any) => {
              resolve(res);
            })
            .catch(reject);
        } else {
          resolve(config.data);
        }
      });
    },
    emitGlobalEvent(name: string, ...args: any[]): any {
      const fn = api.getGlobalEvent(name);
      if (fn) {
        const data = h.getInjectData({}, undefined);
        data.args = [...args];
        args.unshift(data);
        return fn.apply(null, args);
      }
    },
    setGlobalData(name: string, value: any): void {
      api.setData('$globalData.' + name, value);
    },
    setGlobalVar(name: string, value: any): void {
      api.setData('$var.' + name, value);
    },
    renderRule(id: any, onInput?: any, force?: boolean): any {
      const flag = typeof id === 'object';
      const ctx = flag ? byCtx(id) : h.getCtx(id);
      return ctx ? h.$render.createRuleVnode(ctx, onInput, force) : undefined;
    },
    renderChildren(id: any, onInput?: any, force?: boolean): any {
      const flag = typeof id === 'object';
      const ctx = flag ? byCtx(id) : h.getCtx(id);
      return ctx ? h.$render.createChildrenVnodes(ctx, onInput, force) : undefined;
    },
    nextTick(fn: any): void {
      h.bus.$once('next-tick', fn);
      h.refresh();
    },
    nextRefresh(fn?: any): void {
      h.nextRefresh();
      fn && invoke(fn);
    },
    deferSyncValue(fn: any, sync?: boolean): void {
      h.deferSyncValue(fn, sync);
    },
    emit(name: string, ...args: any[]): void {
      if (h.vm.emitsOptions && !h.vm.emitsOptions[name]) {
        h.vm.emitsOptions[name] = null;
      }
      h.vm.emit(name, ...args);
    },
    bus: h.bus,
    getCurrentFormRule(): any {
      const inject = h.vm.setupState.getGroupInject();
      return inject && inject.rule;
    },
    fetch(_opt: any): Promise<any> {
      return new Promise((resolve, reject) => {
        let opt = { ..._opt };
        opt = h.loadFetchVar(opt);
        const fail = (e: any) => {
          invoke(() => opt.onError && opt.onError(e));
          reject(e);
        };
        h.beforeFetch(opt)
          .then(() => {
            return asyncFetch(opt, h.fc.create.fetch, api)
              .then((res) => {
                invoke(() => opt.onSuccess && opt.onSuccess(res));
                resolve(res);
              })
              .catch((e: any) => {
                fail(e);
              });
          })
          .catch((e: any) => {
            fail(e);
          });
      });
    },
    watchFetch(opt: any, callback?: any, error?: any, beforeFetch?: any): any {
      return h.fc.watchLoadData((get: any, change: any) => {
        let _opt = { ...opt };
        _opt = h.loadFetchVar(_opt, get);
        if (beforeFetch && beforeFetch(_opt, change) === false) {
          return;
        }
        const fail = (e: any) => {
          invoke(() => _opt.onError && _opt.onError(e));
          error && error(e);
        };
        h.beforeFetch(_opt)
          .then(() => {
            return asyncFetch(_opt, h.fc.create.fetch, api)
              .then((res) => {
                invoke(() => _opt.onSuccess && _opt.onSuccess(res));
                callback && callback(res, change);
              })
              .catch((e: any) => {
                fail(e);
              });
          })
          .catch((e: any) => {
            fail(e);
          });
      }, opt.wait == null ? 1000 : opt.wait);
    },
    getData(id: any, def?: any): any {
      if (h.fc.get) {
        return h.fc.get(id, def);
      } else {
        return h.fc.getLoadData(id, def);
      }
    },
    watchData(fn: any): any {
      return h.fc.watchLoadData((get: any, change: any) => {
        invoke(() => fn(get, change));
      });
    },
    setData(id: any, data: any, isGlobal?: boolean): any {
      return h.fc.setData(id, data, isGlobal);
    },
    refreshData(id: any): any {
      return h.fc.refreshData(id);
    },
    t(id: string, params?: any): any {
      return h.fc.t(id, params);
    },
    getLocale(): any {
      return h.fc.getLocale();
    },
    helper: {
      tidyFields,
      props,
    },
  };

  (['on', 'once', 'off'] as const).forEach((n) => {
    api[n] = function (...args: any[]) {
      h.bus[`$${n}`](...args);
    };
  });

  api.changeValue = api.changeField = api.setValue;

  return api;
}
