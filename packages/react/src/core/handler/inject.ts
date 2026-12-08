/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/handler/inject.ts`（上游 `inject.js`）。
 *
 * 负责三件事，全部是"规则里写字符串、运行时解析"的场景：
 * 1. **事件注入**：`rule.on` 里的函数若需要上下文，包一层把 `{$f, api, rule, self, option, inject, args}` 作为首参传入；
 * 2. **事件派发**：`rule.emit` 声明的事件名（可带前缀）转成 `vm.emit` + bus 双通道；
 * 3. **模板变量**：`{{field}}` / `{{field || def}}` / `{{a[b.c]}}` 解析为值，供 `loadData` / `fetch` 的属性使用。
 *
 * `loadStrVar` 的树解析与"只有一个变量且整串就是它时返回原值"必须逐行保留：
 * 上传组件 `onSuccess` 之类依赖它返回非字符串值。
 */
import { deepGet, extractVar, invoke, parseTemplateToTree } from '../frame/util';
import { hasProperty, is, toCase, toLine } from '../../utils';
import { extendProto } from './extendProto';
import { parseFn } from '../../utils/json';

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function replaceAll(source: string, search: string, replacement: string): string {
  return source.replace(new RegExp(escapeRegExp(search), 'g'), replacement);
}

export default function useInject(Handler: any): void {
  extendProto(Handler, {
    parseInjectEvent(rule: any, on: any) {
      const inject = rule.inject || this.options.injectEvent;
      return this.parseEventLst(rule, on, inject);
    },
    parseEventLst(rule: any, data: any, inject: any, deep?: boolean) {
      Object.keys(data).forEach((k) => {
        const fn = this.parseEvent(rule, data[k], inject, deep);
        if (fn) {
          data[k] = fn;
        }
      });
      return data;
    },
    parseEvent(rule: any, fn: any, inject: any, deep?: boolean): any {
      if (is.Function(fn) && ((inject !== false && !is.Undef(inject)) || fn.__inject)) {
        return this.inject(rule, fn, inject);
      } else if (!deep && Array.isArray(fn) && fn[0] && (is.String(fn[0]) || is.Function(fn[0]))) {
        return this.parseEventLst(rule, fn, inject, true);
      } else if (is.String(fn)) {
        const val = parseFn(fn);
        if (val && fn !== val) {
          return (val as any).__inject ? this.parseEvent(rule, val, inject, true) : val;
        }
      }
      return undefined;
    },
    parseEmit(ctx: any) {
      const event: Record<string, any> = {};
      const rule = ctx.rule;
      const { emitPrefix, field, name, inject } = rule;
      const emit = rule.emit || [];
      if (is.trueArray(emit)) {
        emit.forEach((eventName: any) => {
          if (!eventName) return;
          let eventInject: any;
          let emitKey = emitPrefix || field || name;
          if (is.Object(eventName)) {
            eventInject = eventName.inject;
            eventName = eventName.name;
            emitKey = eventName.prefix || emitKey;
          }
          if (emitKey) {
            const fieldKey = toLine(`${emitKey}-${eventName}`);
            const fn: any = (...arg: any[]) => {
              if (this.vm.emitsOptions && !this.vm.emitsOptions[fieldKey]) {
                this.vm.emitsOptions[fieldKey] = null;
              }
              this.vm.emit(fieldKey, ...arg);
              this.vm.emit('emit-event', fieldKey, ...arg);
              this.bus.$emit(fieldKey, ...arg);
            };
            fn.__emit = true;

            if (!eventInject && inject === false) {
              event[toCase(eventName)] = fn;
            } else {
              const _inject = eventInject || inject || this.options.injectEvent;
              event[toCase(eventName)] = is.Undef(_inject) ? fn : this.inject(rule, fn, _inject);
            }
          }
        });
      }
      ctx.computed.on = event;
      return event;
    },
    getInjectData(self: any, inject: any) {
      const $api = self.__fc__ && self.__fc__.$api;
      const vm = (self.__fc__ && self.__fc__.$handle.vm) || this.vm;
      const { option, rule } = vm.props;
      return {
        $f: $api || this.api,
        api: $api || this.api,
        rule,
        self: self.__origin__,
        option,
        inject,
      };
    },
    inject(self: any, _fn: any, inject: any): any {
      if (_fn.__origin) {
        if (this.watching && !this.loading) return _fn;
        _fn = _fn.__origin;
      }

      const h = this;

      const fn: any = function (this: any, ...args: any[]) {
        const data = h.getInjectData(self, inject);
        data.args = [...args];
        args.unshift(data);
        return _fn.apply(this, args);
      };
      fn.__origin = _fn;
      fn.__json = _fn.__json;
      return fn;
    },
    loadStrVar(str: any, get?: any, group?: any): any {
      if (str && typeof str === 'string' && str.indexOf('{{') > -1 && str.indexOf('}}') > -1) {
        const tmp = str;
        const vars = extractVar(str);

        const getValue = (field: string) => {
          let flag = false;
          let val: any;
          if (group && field.indexOf('$form.') === 0) {
            const _split = field.split('.');
            _split.shift();
            if (hasProperty(group.value, _split[0])) {
              flag = true;
              val = get
                ? get({
                    id: '$form.' + _split[0] + '_' + group.rule.__fc__.id,
                    getValue: () => {
                      return deepGet(group.value, _split);
                    },
                  })
                : deepGet(group.value, _split);
            }
          }
          if (!flag) {
            val = get ? get(field) : this.fc.getLoadData(field);
          }
          return val;
        };

        const treeToVal = (tree: any[]): any => {
          const fields: any[] = [];
          tree.forEach((item) => {
            if (item.key) {
              fields.push(item.key);
            } else if (item.children) {
              fields.push(treeToVal(item.children));
            }
          });
          let flag = false;
          fields.forEach((field, idx) => {
            if (field != null && (field.indexOf("'") === 0 || field.indexOf('"') === 0)) {
              fields[idx] = field.slice(1, -1);
              flag = true;
            }
          });
          if (fields.length === 1 && (flag || !isNaN(Number(fields[0])))) {
            return fields[0];
          }
          return getValue(fields.join('.'));
        };

        let lastVal: any;
        vars.forEach((v) => {
          const split = v.split('||');
          const field = split[0].trim();
          if (field) {
            const def = (split[1] || '').trim();
            const tree = parseTemplateToTree(field);
            let val = invoke(() => treeToVal(tree));
            if ((val == null || val === '') && split.length > 1) {
              val = def;
            }
            lastVal = val;
            str = replaceAll(str, `{{${v}}}`, val == null ? '' : String(val));
          }
        });
        if (vars.length === 1 && tmp === `{{${vars[0]}}}`) {
          return lastVal;
        }
      }
      return str;
    },
    loadFetchVar(options: any, get?: any, rule?: any) {
      let group: any;
      if (rule && rule.__fc__) {
        group = rule.__fc__.getParentGroup();
      }
      if (!group && options.targetRule && options.targetRule.__fc__) {
        group = options.targetRule.__fc__.getParentGroup();
      }
      const loadVal = (str: any) => {
        return this.loadStrVar(str, get, group ? { rule, value: this.subRuleData[group.id] || {} } : null);
      };

      options.action = loadVal(options.action || '');

      ['headers', 'data', 'query'].forEach((key) => {
        if (options[key]) {
          const data: any = Array.isArray(options[key]) ? [] : {};
          Object.keys(options[key]).forEach((k) => {
            data[loadVal(k)] = loadVal(options[key][k]);
          });
          options[key] = data;
        }
      });

      return options;
    },
  });
}
