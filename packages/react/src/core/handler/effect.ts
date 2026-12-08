/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/handler/effect.ts`（上游 `effect.js`）。
 *
 * 规则副作用（provider）总线：每个 provider（`fetch` / `loadData` / `t` / `componentValidate`）
 * 按"支持的组件类型"注册到 bus 的 `p:<name>:<type>:<isInput>` 频道；规则变化时 `emitEffect`
 * 把 `{value, getValue, getProp, clearProp, mergeProp, id}` 连同 rule/api 发出去。
 *
 * `watchEffect` 用 MobX 适配的 `watch` 监听 `$required` 与 `rule.effect.*`，变化后重新派发。
 */
import { hasProperty, is } from '../../utils';
import { extendProto } from './extendProto';
import { watch } from '../reactivity';
import { mergeRule } from '../frame/util';

export default function useEffect(Handler: any): void {
  extendProto(Handler, {
    useProvider() {
      const ps = this.fc.providers;
      Object.keys(ps).forEach((k) => {
        let prop = ps[k];
        if (is.Function(prop)) {
          prop = prop(this.fc);
        }
        prop._c = getComponent(prop);
        this.onEffect(prop, k);
        this.providers[k] = prop;
      });
    },
    onEffect(provider: any, key: string) {
      const used: string[] = [];
      (provider._c || ['*']).forEach((name: string) => {
        const type = name === '*' ? '*' : this.getType(name);
        if (used.indexOf(type) > -1) return;
        used.push(type);
        this.bus.$on(`p:${key || provider.name}:${type}:${provider.input ? 1 : 0}`, (event: string, args: any[]) => {
          provider[event] && provider[event](...args);
        });
      });
      provider._used = used;
    },
    watchEffect(ctx: any) {
      const effect: Record<string, () => any> = {
        required: () => {
          return (hasProperty(ctx.rule, '$required') ? ctx.rule['$required'] : ctx.rule?.effect?.required) || false;
        },
      };
      Object.keys(ctx.rule.effect || {}).forEach((k) => {
        effect[k] = () => ctx.rule.effect[k];
      });
      Object.keys(ctx.rule).forEach((k) => {
        if (k[0] === '$') {
          effect[k.substr(1)] = () => ctx.rule[k];
        }
      });
      Object.keys(effect).forEach((k) => {
        ctx.watch.push(
          watch(
            effect[k],
            (n) => {
              this.effect(ctx, 'watch', { [k]: n });
            },
            { deep: true },
          ),
        );
      });
    },
    ruleEffect(rule: any, event: string, append?: any) {
      this.emitEffect(
        {
          rule,
          input: !!rule.field,
          type: this.getType(rule.type),
        },
        event,
        append,
      );
    },
    effect(ctx: any, event: string, custom?: any) {
      this.emitEffect(
        {
          rule: ctx.rule,
          input: ctx.input,
          type: ctx.trueType,
          ctx,
          custom,
        },
        event,
      );
    },
    getEffect(rule: any, name: string): any {
      if (hasProperty(rule, '$' + name)) {
        return rule['$' + name];
      }
      if (hasProperty(rule, 'effect') && hasProperty(rule.effect, name)) return rule.effect[name];
      return undefined;
    },
    emitEffect({ ctx, rule, input, type, custom }: any, event: string, append?: any) {
      if (!type || ['fcFragment', 'fragment'].indexOf(type) > -1) return;
      const effect = custom
        ? custom
        : Object.keys(rule).reduce(
            (i: Record<string, any>, k) => {
              if (k[0] === '$') {
                i[k.substr(1)] = rule[k];
              }
              return i;
            },
            { ...(rule.effect || {}) },
          );
      Object.keys(effect).forEach((attr) => {
        const p = this.providers[attr];
        if (!p || (p.input && !input)) return;
        let _type: string;
        if (!p._c) {
          _type = '*';
        } else if (p._used.indexOf(type) > -1) {
          _type = type;
        } else {
          return;
        }
        const data: any = { value: effect[attr], getValue: () => this.getEffect(rule, attr), ...(append || {}) };
        if (ctx) {
          data.getProp = () => ctx.effectData(attr);
          data.clearProp = () => ctx.clearEffectData(attr);
          data.mergeProp = (prop: any) => mergeRule(data.getProp(), [prop]);
          data.id = ctx.id;
        }
        this.bus.$emit(`p:${attr}:${_type}:${p.input ? 1 : 0}`, event, [data, rule, this.api]);
      });
    },
  });
}

function unique(arr: any[]): any[] {
  return arr.filter((item, index, list) => list.indexOf(item, 0) === index);
}

function getComponent(p: any): string[] | false {
  const c = p.components;
  if (Array.isArray(c)) {
    const arr = unique(c.filter((v) => v !== '*'));
    return arr.length ? arr : false;
  } else if (is.String(c)) return [c];
  else return false;
}

export { getComponent };
