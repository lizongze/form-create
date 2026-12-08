/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/handler/context.ts`（上游 `context.js`，650 行）。
 *
 * handler 的上下文管理：规则 ctx 的注册/查找/销毁、解析器绑定、规则属性侦听（`watchCtx`）、
 * 校验引擎（`validator`/`adapterValidate`）、条件与公式求值（`compute`/`computeValue`）。
 *
 * 与上游的差异（都已核对过语义，不是"顺手改"）：
 * 1. `watch(..., {sync: true})`：上游写的是 Vue 2 风格的 `sync` 选项，Vue 3 会忽略它（仍是异步 flush）。
 *    这里同样忽略，只传 `{deep}`，保持真实行为；
 * 2. `computed` 用响应式适配层的 `computed`（MobX keepAlive），`.value` 读取方式不变；
 * 3. `ctx.rule` 的深层可观察性依赖调用方把 rules 数组用 `reactive()` 包过（R5 的 FcForm 负责），
 *    上游是靠 Vue 的 props 代理实现的，这一点在适配层注释里也写了。
 */
import { $del, deepSet, hasProperty, is, toArray, toCase } from '../../utils';
import { computed, nextTick, toRef, watch } from '../reactivity';
import { attrs } from '../frame/attrs';
import { condition, convertFieldToConditions, deepGet, invoke } from '../frame/util';
import BaseParser from '../factory/parser';
import { extendProto } from './extendProto';

const noneKey = [
  'field',
  'value',
  'vm',
  'template',
  'name',
  'config',
  'control',
  'inject',
  'sync',
  'payload',
  'optionsTo',
  'update',
  'slotUpdate',
  'computed',
  'component',
  'cache',
];
const oldValueTag = Symbol('oldValue');

const conditionArgs = ['$condition', '$variableVal', '$val', '$form', '$scope', '$group', '$rule'];
const computeArgs = ['$formulas', '$form', '$scope', '$group', '$rule', '$api'];

// 条件与公式都在 computed 里反复求值，而函数体只由规则中的字符串决定，
// 这里缓存编译结果，避免每次求值都重新编译一个函数
const fnCache = new Map<string, Function>();
const fnCacheLimit = 1000;

function compileFn(args: string[], body: string): Function {
  const key = args.join(',') + '|' + body;
  let fn = fnCache.get(key);
  if (!fn) {
    // 公式一般是有限的几种，超出上限说明调用方在动态拼接，整体丢弃防止无限增长
    if (fnCache.size >= fnCacheLimit) {
      fnCache.clear();
    }
    // eslint-disable-next-line no-new-func
    fn = new Function(...args, body);
    fnCache.set(key, fn);
  }
  return fn;
}

export default function useContext(Handler: any): void {
  extendProto(Handler, {
    // computed 更新原先各自 setTimeout(0)，N 个字段同时联动就会拆成 N 个宏任务，
    // Vue 在任务之间各 flush 一次，render 被放大 N 倍。
    // 这里改成按入队顺序在同一个宏任务里串行执行，并在 flush 期间继续吞掉级联入队。
    scheduleComputedUpdate(fn: () => void) {
      (this._computedQueue || (this._computedQueue = [])).push(fn);
      if (this._computedFlushing || this._computedScheduled) {
        return;
      }
      this._computedScheduled = true;
      setTimeout(() => {
        this._computedScheduled = false;
        this._computedFlushing = true;
        try {
          const queue = this._computedQueue || [];
          this._computedQueue = [];
          for (let i = 0; i < queue.length; i++) {
            invoke(queue[i]);
            if (this._computedQueue && this._computedQueue.length) {
              queue.push(...this._computedQueue);
              this._computedQueue = [];
            }
          }
        } finally {
          this._computedFlushing = false;
        }
      });
    },
    getCtx(id: any) {
      return this.getFieldCtx(id) || this.getNameCtx(id)[0] || this.ctxs[id];
    },
    getCtxs(id: any) {
      return this.fieldCtx[id] || this.nameCtx[id] || (this.ctxs[id] ? [this.ctxs[id]] : []);
    },
    setIdCtx(ctx: any, key: string, type: string) {
      const field = `${type}Ctx`;
      if (!this[field][key]) {
        this[field][key] = [ctx];
      } else {
        this[field][key].push(ctx);
      }
    },
    rmIdCtx(ctx: any, key: string, type: string) {
      const field = `${type}Ctx`;
      const lst = this[field][key];
      if (!lst) return false;
      const flag = lst.splice(lst.indexOf(ctx) >>> 0, 1).length > 0;
      if (!lst.length) {
        delete this[field][key];
      }
      return flag;
    },
    getFieldCtx(field: any) {
      return (this.fieldCtx[field] || [])[0];
    },
    getNameCtx(name: any) {
      return this.nameCtx[name] || [];
    },
    setCtx(ctx: any) {
      const { id, field, name, rule } = ctx;
      this.ctxs[id] = ctx;
      name && this.setIdCtx(ctx, name, 'name');
      if (!ctx.input) return;
      this.setIdCtx(ctx, field, 'field');
      this.setFormData(ctx, ctx.parser.toFormValue(rule.value, ctx));
      if (this.isMounted && !this.reloading) {
        this.vm.emit('change', ctx.field, rule.value, ctx.origin, this.api, false, true);
      }
    },
    getParser(ctx: any) {
      const list = this.fc.parsers;
      const renderDriver = this.fc.renderDriver;
      if (renderDriver) {
        const parsers = renderDriver.parsers || {};
        const parser = parsers[ctx.originType] || parsers[toCase(ctx.type)] || parsers[ctx.trueType];
        if (parser) {
          return parser;
        }
      }
      return list[ctx.originType] || list[toCase(ctx.type)] || list[ctx.trueType] || BaseParser;
    },
    bindParser(ctx: any) {
      ctx.setParser(this.getParser(ctx));
    },
    getType(alias: string) {
      const map = this.fc.CreateNode.aliasMap;
      const type = map[alias] || map[toCase(alias)] || alias;
      return toCase(type);
    },
    noWatch(fn: () => void) {
      if (!this.noWatchFn) {
        this.noWatchFn = fn;
      }
      invoke(fn);
      if (this.noWatchFn === fn) {
        this.noWatchFn = null;
      }
    },
    watchCtx(ctx: any) {
      const watchKeys = attrs().filter((k) => k[0] !== '_' && k[0] !== '$' && noneKey.indexOf(k) === -1);
      const watched: Record<string, boolean> = {};

      const makeHandler = (key: string, ref: { value: any }, flag: boolean) => (_: any, o: any) => {
        let n = ref.value;
        if (this.isBreakWatch()) return;
        if (flag && ctx.parser.loadChildren === false) {
          this.$render.clearCache(ctx);
          this.nextRefresh();
          return;
        }
        this.watching = true;
        nextTick(() => {
          this.targetHook(ctx, 'watch', { key, oldValue: o, newValue: n });
        });
        if (key === 'hidden' && Boolean(n) !== Boolean(o)) {
          // hidden 只决定自己这一条渲不渲染，兄弟节点的 vnode 内容并不受影响，
          // 由末尾的 clearCache(ctx) 失效自身与父链即可。
          nextTick(() => {
            this.targetHook(ctx, 'hidden', { value: n });
          });
        }
        if (
          (key === 'ignore' && ctx.input) ||
          (key === 'hidden' && (ctx.rule.ignore === 'hidden' || this.options.ignoreHiddenFields))
        ) {
          this.syncForm();
        } else if (key === 'link') {
          ctx.link();
          return;
        } else if (['props', 'on', 'deep'].indexOf(key) > -1) {
          this.parseInjectEvent(ctx.rule, n || {});
          if (key === 'props' && ctx.input) {
            this.setFormData(ctx, ctx.parser.toFormValue(ctx.rule.value, ctx));
          }
        } else if (key === 'emit') {
          this.parseEmit(ctx);
        } else if (['prefix', 'suffix'].indexOf(key) > -1) n && this.loadFn(n, ctx.rule);
        else if (key === 'type') {
          ctx.updateType();
          this.bindParser(ctx);
        } else if (flag) {
          if (is.Function(o)) {
            o = ctx.getPending('children', []);
          }
          if (is.Function(n)) {
            n = ctx.loadChildrenPending();
          }
          this.updateChildren(ctx, n, o);
        }
        this.$render.clearCache(ctx);
        this.refresh();
        this.watching = false;
      };

      const watchKey = (key: string, appeared?: boolean) => {
        if (watched[key]) return;
        watched[key] = true;
        const ref = ctx.refRule[key];
        const flag = key === 'children';
        const handler = makeHandler(key, ref, flag);
        // 上游传了 Vue2 风格的 {sync: flag}，Vue3 忽略它；这里同样忽略，只保留 deep
        ctx.watch.push(
          watch(
            flag
              ? () => (is.Function(ref.value) ? ref.value : [...(ref.value || [])])
              : () => ref.value,
            handler,
            { deep: !flag },
          ),
        );
        // 属性是这一次才出现的，补发一次由 undefined 变为当前值的通知
        appeared && handler(ref.value, undefined);
      };

      // 只为规则上已存在的属性建立侦听。一条规则可写的属性有二十多个，
      // 实际用到的往往不到十个，全量创建 deep watcher 是初始化的主要开销。
      watchKeys.forEach((key) => {
        ctx.refRule[key] = toRef(ctx.rule, key);
        if (hasProperty(ctx.rule, key)) {
          watchKey(key);
        }
      });

      // 规则上新增属性时补建对应侦听，保证「后来才写上的属性」同样能响应
      ctx.watch.push(
        watch(
          () => Object.keys(ctx.rule).join('|'),
          () => {
            watchKeys.forEach((key) => {
              if (!watched[key] && hasProperty(ctx.rule, key)) {
                watchKey(key, true);
              }
            });
          },
        ),
      );
      ctx.refRule['__$title'] = computed(() => {
        let title =
          (typeof ctx.rule.title === 'object' ? ctx.rule.title.title : ctx.rule.title) || '';
        if (title) {
          const match = title.match(/^\{\{\s*\$t\.(.+)\s*\}\}$/);
          if (match) {
            title = this.api.t(match[1]);
          }
        }
        return title;
      });
      ctx.refRule['__$info'] = computed(() => {
        let info = (typeof ctx.rule.info === 'object' ? ctx.rule.info.info : ctx.rule.info) || '';
        if (info) {
          const match = info.match(/^\{\{\s*\$t\.(.+)\s*\}\}$/);
          if (match) {
            info = this.api.t(match[1]);
          }
        }
        return info;
      });
      ctx.refRule['__$validate'] = computed(() => {
        const t = (msg: string) => {
          const match = msg.match(/^\{\{\s*\$t\.(.+)\s*\}\}$/);
          if (match) {
            return this.api.t(match[1], { title: ctx.refRule?.__$title?.value });
          }
          return msg;
        };
        return toArray(ctx.rule.validate).map((item: any) => {
          const temp = { ...item };
          if (temp.message) {
            temp.message = t(temp.message);
          }
          if (is.Function(temp.validator)) {
            const that = ctx;
            temp.validator = function (this: any, ...args: any[]) {
              return item.validator.call(
                {
                  that: this,
                  id: that.id,
                  field: that.field,
                  rule: that.rule,
                  api: that.$handle.api,
                },
                ...args,
              );
            };
          }
          if (temp.adapter) {
            if (typeof temp.error === 'object') {
              const msg = { ...temp.error };
              Object.keys(msg).forEach((key) => {
                msg[key] = t(msg[key]);
              });
              temp.error = msg;
            }
            return this.adapterValidate(temp, ctx);
          }
          return temp;
        });
      });
      if (ctx.input) {
        const val = toRef(ctx.rule, 'value');
        ctx.watch.push(
          watch(
            () => val.value,
            () => {
              const formValue = ctx.parser.toFormValue(val.value, ctx);
              if (this.isChange(ctx, formValue)) {
                this.setValue(ctx, val.value, formValue, true);
              }
            },
          ),
        );
      }
      this.bus.$once('load-end', () => {
        let computedRule = ctx.rule.computed;
        if (!computedRule) {
          return;
        }
        if (typeof computedRule !== 'object') {
          computedRule = { value: computedRule };
        }
        Object.keys(computedRule).forEach((k) => {
          const computedValue = computed(() => {
            const item = computedRule[k];
            if (!item) return undefined;
            const value = this.compute(ctx, item);
            if ((item.linkage || item.linkageVariable) && value === oldValueTag) {
              return oldValueTag;
            }
            return value;
          });
          const callback = (n: any) => {
            if (k === 'value') {
              this.onInput(ctx, n);
            } else if (k[0] === '$') {
              this.api.setEffect(ctx.id, k, n);
            } else {
              deepSet(ctx.rule, k, n);
            }
          };
          if (
            k === 'value'
              ? [undefined, null, ''].indexOf(ctx.rule.value) > -1
              : computedValue.value !== deepGet(ctx.rule, k)
          ) {
            callback(computedValue.value);
          }
          ctx.watch.push(
            watch(
              computedValue,
              (n) => {
                if (n === oldValueTag) {
                  return;
                }
                this.scheduleComputedUpdate(() => callback(n));
              },
              { deep: true },
            ),
          );
        });
      });
      this.watchEffect(ctx);
    },
    adapterValidate(validate: any, ctx: any) {
      const validator = (value: any, callback: (msg?: any) => void) => {
        const before =
          validate.beforeValidate &&
          invoke(() =>
            validate.beforeValidate({
              value,
              api: this.api,
              validate,
              rule: ctx.rule,
            }),
          );
        if (before === false) {
          callback();
        } else {
          const key = this.validator(ctx, value, validate);
          if (!key) {
            if (validate.validator) {
              const res = validate.validator && invoke(() => validate.validator(value, callback));
              if (res && is.Function((res as any).then)) {
                (res as any).then(() => callback()).catch((e: any) => callback(e));
              }
            } else {
              callback();
            }
          } else {
            let message = '';
            if (typeof validate.error === 'object') {
              message = validate.error[key] || validate.error.default;
            }
            if (!message && typeof validate.message === 'string') {
              message = validate.message;
            }
            if (!message) {
              message = this.getValidateMessage(ctx, { key, rule: validate[key] });
            }
            callback(message);
          }
        }
      };
      return this.$manager.adapterValidate(
        {
          required: validate.required,
          message: validate.message,
          trigger: validate.trigger,
        },
        validator,
      );
    },
    getValidateMessage(ctx: any, invalid: any) {
      const formatRule = Array.isArray(invalid.rule) ? invalid.rule.join(',') : '' + invalid.rule;
      return this.api.t(invalid.key === 'required' ? invalid.key : 'validate.' + invalid.key, {
        [invalid.key]: formatRule,
        title: ctx.refRule?.__$title?.value,
      });
    },
    validator(ctx: any, value: any, validate: any): string | undefined {
      const isEmpty = is.empty(value);
      if (isEmpty) {
        if (validate.required) {
          return 'required';
        }
        return undefined;
      }
      for (const [key, rule] of Object.entries(validate)) {
        switch (key) {
          case 'len':
          case 'maxLen':
          case 'minLen': {
            const check = (val: any) => {
              if (key === 'len') {
                return val === rule;
              } else if (key === 'maxLen') {
                return val <= (rule as number);
              }
              return val >= (rule as number);
            };
            if (Array.isArray(value)) {
              if (!check(value.length)) {
                return key;
              }
            } else if (typeof value === 'object') {
              return key;
            } else if (!check(('' + value).length)) {
              return key;
            }
            break;
          }
          case 'pattern': {
            const reg = typeof rule === 'string' ? new RegExp(rule) : (rule as RegExp);
            if (!reg.test('' + value)) {
              return key;
            }
            break;
          }
          case 'uppercase':
            if (rule && (typeof value !== 'string' || !/^[A-Z]*$/.test(value))) {
              return key;
            }
            break;
          case 'lowercase':
            if (rule && (typeof value !== 'string' || !/^[a-z]*$/.test(value))) {
              return key;
            }
            break;
          case 'min':
          case 'max':
          case 'positive':
          case 'negative':
          case 'integer':
          case 'number': {
            const num = Number(value);
            if (Number.isNaN(num)) {
              return key;
            }
            if (key === 'min' && num < (rule as number)) {
              return key;
            }
            if (key === 'max' && num > (rule as number)) {
              return key;
            }
            if (key === 'positive' && num <= 0) {
              return key;
            }
            if (key === 'negative' && num >= 0) {
              return key;
            }
            if (key === 'integer' && !Number.isInteger(num)) {
              return key;
            }
            break;
          }
          case 'equal':
            if (value !== rule) {
              return key;
            }
            break;
          case 'enum':
            if (Array.isArray(rule) && !rule.includes(value)) {
              return key;
            }
            break;
          case 'hasKeys':
            if (typeof value !== 'object' || (Array.isArray(rule) && rule.some((key: any) => !(key in value)))) {
              return key;
            }
            break;
          case 'email': {
            const regexEmail =
              /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
            if (!regexEmail.test('' + value)) {
              return key;
            }
            break;
          }
          case 'url': {
            const regexUrl = new RegExp(
              '^(?!mailto:)(?:(?:http|https|ftp)://)(?:\\S+(?::\\S*)?@)?(?:(?:(?:[1-9]\\d?|1\\d\\d|2[01]\\d|22[0-3])(?:\\.(?:1?\\d{1,2}|2[0-4]\\d|25[0-5])){2}(?:\\.(?:[0-9]\\d?|1\\d\\d|2[0-4]\\d|25[0-4]))|(?:(?:[a-z\\u00a1-\\uffff0-9]+-?)*[a-z\\u00a1-\\uffff0-9]+)(?:\\.(?:[a-z\\u00a1-\\uffff0-9]+-?)*[a-z\\u00a1-\\uffff0-9]+)*(?:\\.(?:[a-z\\u00a1-\\uffff]{2,})))|localhost)(?::\\d{2,5})?(?:(/|\\?|#)[^\\s]*)?$',
              'i',
            );
            if (!regexUrl.test('' + value)) {
              return key;
            }
            break;
          }
          case 'ip': {
            const regexIp =
              /^(2(5[0-5]{1}|[0-4]\d{1})|[0-1]?\d{1,2})(\.(2(5[0-5]{1}|[0-4]\d{1})|[0-1]?\d{1,2})){3}$/;
            if (!regexIp.test('' + value)) {
              return key;
            }
            break;
          }
          case 'phone': {
            const regexPhone = /^(?:(?:\+|00)86)?1[3-9]\d{9}$/;
            if (!regexPhone.test('' + value)) {
              return key;
            }
            break;
          }
          case 'computed':
            if (!this.compute(ctx, rule)) {
              return key;
            }
            break;
          default:
            break;
        }
      }
      return undefined;
    },
    compute(ctx: any, item: any): any {
      let fn: () => any;
      if (typeof item === 'object') {
        const group = ctx.getParentGroup();
        const checkCondition = (node: any): boolean => {
          node = Array.isArray(node) ? { mode: 'AND', group: node } : node;
          if (!is.trueArray(node.group)) {
            return true;
          }
          const or = node.mode === 'OR';
          let valid = true;
          for (let i = 0; i < node.group.length; i++) {
            const one = node.group[i];
            let flag: any;
            let field: string | null = null;
            let variableVal: any = null;
            if (one.variable) {
              variableVal = this.fc.getLoadData(one.variable);
            } else if (one.field) {
              field = convertFieldToConditions(one.field || '');
            } else if (!one.mode) {
              return true;
            }
            let compare = one.compare;
            if (compare) {
              compare = convertFieldToConditions(compare || '');
            }
            if (one.mode) {
              flag = checkCondition(one);
            } else if (!condition[one.condition]) {
              flag = false;
            } else if (is.Function(one.handler)) {
              flag = invoke(() => one.handler(this.api, ctx.rule));
            } else {
              flag = invoke(() =>
                compileFn(
                  conditionArgs,
                  `with($form){with($scope){with(this){with($group){ return $condition['${one.condition}'](${
                    one.variable ? '$variableVal' : field
                  }, ${compare ? compare : '$val'}); }}}}`,
                ).call(
                  this.api.form,
                  condition,
                  variableVal,
                  one.value,
                  this.api.top.form,
                  this.api.top === this.api.scope ? {} : this.api.scope.form,
                  group ? this.subRuleData[group.id] || {} : {},
                  ctx.rule,
                ),
              );
            }
            if (or && flag) {
              return true;
            }
            if (!or) {
              valid = valid && flag;
            }
          }
          return or ? false : valid;
        };
        let val = checkCondition(item);
        val = item.invert === true ? !val : val;
        if (item.linkage) {
          return val ? invoke(() => this.computeValue(item.linkage, ctx, group), undefined) : oldValueTag;
        } else if (item.linkageVariable) {
          return val ? invoke(() => this.fc.getLoadData(item.linkageVariable), undefined) : oldValueTag;
        }
        return val;
      } else if (is.Function(item)) {
        fn = () => item(this.api.form, this.api, ctx.rule);
      } else {
        const group = ctx.getParentGroup();
        fn = () => this.computeValue(item, ctx, group);
      }
      return invoke(fn, undefined);
    },
    computeValue(str: string, ctx: any, group: any) {
      const that = this;
      const formulas = Object.keys(this.fc.formulas).reduce((obj: Record<string, any>, k) => {
        obj[k] = function (this: any, ...args: any[]) {
          return that.fc.formulas[k].call(
            {
              that: this,
              rule: ctx.rule,
              api: that.api,
              fc: that.fc,
            },
            ...args,
          );
        };
        return obj;
      }, {});
      return invoke(
        () =>
          compileFn(
            computeArgs,
            `with($form){with($scope){with(this){with($group){with($formulas){ return ${str} }}}}}`,
          ).call(
            this.api.form,
            formulas,
            this.api.top.form,
            this.api.top === this.api.scope ? {} : this.api.scope.form,
            group ? this.subRuleData[group.id] || {} : {},
            ctx.rule,
            this.api,
          ),
        undefined,
      );
    },
    updateChildren(ctx: any, n: any, o: any) {
      this.deferSyncValue(() => {
        o &&
          o.forEach((child: any) => {
            if (
              (n || []).indexOf(child) === -1 &&
              child &&
              !is.String(child) &&
              child.__fc__ &&
              child.__fc__.parent === ctx
            ) {
              this.rmCtx(child.__fc__);
            }
          });
        if (is.trueArray(n)) {
          this.loadChildren(n, ctx);
          this.bus.$emit('update', this.api);
        }
      });
    },
    rmSub(sub: any) {
      is.trueArray(sub) &&
        sub.forEach((r: any) => {
          r && r.__fc__ && this.rmCtx(r.__fc__);
        });
    },
    rmCtx(ctx: any) {
      if (ctx.deleted) return;
      const { id, field, input, name } = ctx;

      $del(this.ctxs, id);
      $del(this.formData, id);
      $del(this.subForm, id);
      $del(this.vm.setupState.ctxInject, id);
      const group = ctx.getParentGroup();
      if (group && this.subRuleData[group.id]) {
        $del(this.subRuleData[group.id], field);
      }
      if (ctx.group) {
        $del(this.subRuleData, id);
      }

      input && this.rmIdCtx(ctx, field, 'field');
      name && this.rmIdCtx(ctx, name, 'name');

      if (input && !hasProperty(this.fieldCtx, field)) {
        $del(this.form, field);
      }

      this.deferSyncValue(() => {
        if (!this.reloading) {
          if (ctx.parser.loadChildren !== false) {
            const children = ctx.getPending('children', ctx.rule.children);
            if (is.trueArray(children)) {
              children.forEach((h: any) => h && h.__fc__ && this.rmCtx(h.__fc__));
            }
          }
          if (ctx.root === this.rules) {
            this.vm.setupState.renderRule();
          }
        }
      }, input);

      const index = this.sort.indexOf(id);
      if (index > -1) {
        this.sort.splice(index, 1);
      }

      this.$render.clearCache(ctx);
      ctx.delete();
      this.effect(ctx, 'deleted');
      this.targetHook(ctx, 'deleted');
      input && !this.fieldCtx[field] && this.vm.emit('remove-field', field, ctx.rule, this.api);
      ctx.rule.__ctrl || this.vm.emit('remove-rule', ctx.rule, this.api);
      return ctx;
    },
  });
}

export { compileFn, oldValueTag, noneKey };
