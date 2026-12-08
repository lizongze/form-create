/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/handler/lifecycle.ts`（上游 `lifecycle.js`）。
 *
 * 生命周期三件事：
 * 1. `lifecycle(name)` → 渲染驱动（`targetFormDriver`）+ 组件事件（`vm.emit`）+ `options.onXxx` 回调；
 * 2. `mounted()` 要等分页加载完（`page-end`）才真正触发；
 * 3. `targetHook(ctx, name, args)` 找规则里的 `hook` 与父级 `deepXxx` 钩子——注意入参形状
 *    `{args, ...args, self, rule, parent, $f, api, option}` 是上游对外契约，不能改键名。
 */
import { is, toCase, upper } from '../../utils';
import { extendProto } from './extendProto';
import { invoke, parseFn } from '../frame/util';

export default function useLifecycle(Handler: any): void {
  extendProto(Handler, {
    mounted() {
      const _mounted = () => {
        this.isMounted = true;
        this.lifecycle('mounted');
      };
      if (this.pageEnd) {
        _mounted();
      } else {
        this.bus.$once('page-end', _mounted);
      }
    },
    lifecycle(name: string) {
      this.fc.targetFormDriver(name, this.api, this.fc);
      this.vm.emit(name, this.api);
      this.emitEvent(name, this.api);
    },
    emitEvent(name: string, ...args: any[]) {
      const _fn = this.options[name] || this.options[toCase('on-' + name)];
      if (_fn) {
        const fn = parseFn(_fn);
        is.Function(fn) && invoke(() => (fn as (...a: any[]) => void)(...args));
      }
      this.bus.$emit(name, ...args);
    },
    targetHook(ctx: any, name: string, args?: Record<string, any>) {
      const hook = ctx.prop?.hook?.[name];

      const run = (on: any, p?: any) => {
        if (on) {
          on = Array.isArray(on) ? on : [on];
          on.forEach((fn: any) => {
            invoke(() =>
              fn({
                args: Object.values(args || {}),
                ...(args || {}),
                self: ctx.rule,
                rule: ctx.rule,
                parent: p?.rule,
                $f: this.api,
                api: this.api,
                option: this.vm.props.option,
              }),
            );
          });
        }
      };
      run(hook);
      const deepName = 'deep' + upper(name);
      let parent = ctx.parent;
      while (parent) {
        const deepHook = parent.prop?.hook?.[deepName];
        run(deepHook, parent);
        parent = parent.parent;
      }
    },
  });
}
