/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/factory/context.ts`（上游 `context.js`，273 行）。
 *
 * 规则上下文 `RuleContext`：一条规则在运行期的全部状态（rule/origin/pending/children/parent/
 * parser/prop/watch/ctrlRule/el…）与行为（挂载、重载、销毁、子节点懒加载）。
 *
 * Vue 语义替换：
 * - `markRaw(ctx)`：本移植里 ctx 不会被放进 `reactive()` 容器（FC 实例与 ctx 都由组件 ref 持有），
 *   适配层的 `markRaw` 只记录意图，行为等价；
 * - `reactive(value)`（`setPending`）：改用适配层 `reactive`，让 pending 值可被侦听；
 * - `this.vm` / `this.vNode`：来自 handler（`vm` 由 `core/vm.ts` 的适配对象提供）。
 */
import { deepCopy, extend, is, toArray, toCase, uniqueId } from '../../utils';
import { markRaw, reactive } from '../reactivity';
import { enumerable, invoke, mergeRule } from '../frame/util';

function bind(ctx: any) {
  Object.defineProperties(ctx.origin, {
    __fc__: enumerable(markRaw(ctx), true),
  });
  if (ctx.rule !== ctx.origin) {
    Object.defineProperties(ctx.rule, {
      __fc__: enumerable(markRaw(ctx), true),
    });
  }
}

export default class RuleContext {
  [key: string]: any;

  constructor(handle: any, rule: any, defaultValue?: any) {
    const id = uniqueId();
    const isInput = !!rule.field;
    extend(this, {
      id,
      ref: id,
      wrapRef: id + 'fi',
      rule,
      origin: rule.__origin__ || rule,
      name: rule.name,
      pending: {},
      none: false,
      watch: [] as Array<() => void>,
      linkOn: [] as Array<() => void>,
      root: [] as any[],
      ctrlRule: [] as any[],
      children: [] as any[],
      parent: null,
      group: rule.subRule ? this : null,
      cacheConfig: null,
      prop: { ...rule },
      computed: {},
      payload: {},
      refRule: {},
      handlers: null,
      input: isInput,
      el: undefined,
      exportEl: undefined,
      defaultValue: isInput ? deepCopy(defaultValue) : undefined,
      field: rule.field || undefined,
    });

    this.updateKey();
    bind(this);
    this.update(handle, true);
  }

  getParentGroup(): any {
    let ctx: any = this.parent;
    while (ctx) {
      if (ctx.group) {
        return ctx;
      }
      ctx = ctx.parent;
    }
    return undefined;
  }

  loadChildrenPending(): any[] {
    const children = this.rule.children || [];
    if (Array.isArray(children)) return children;
    return this.loadPending({
      key: 'children',
      origin: children,
      def: [],
      onLoad: (data: any) => {
        this.$handle && this.$handle.loadChildren(data, this);
      },
      onUpdate: (value: any, oldValue: any) => {
        if (this.$handle) {
          value === oldValue
            ? this.$handle.loadChildren(value, this)
            : this.$handle.updateChildren(this, value, oldValue);
        }
      },
      onReload: (value: any) => {
        if (this.$handle) {
          this.$handle.updateChildren(this, [], value);
        } else {
          delete this.pending.children;
        }
      },
    });
  }

  loadPending(config: any): any {
    const { key, origin, def, onLoad, onReload, onUpdate } = config;

    if (this.pending[key] && this.pending[key].origin === origin) {
      return this.getPending(key, def);
    }

    delete this.pending[key];

    let value = origin;
    if (is.Function(origin)) {
      const source = invoke(() =>
        origin({
          rule: this.rule,
          api: this.$api,
          update: (data: any) => {
            const val = data || def;
            const oldValue = this.getPending(key, def);
            this.setPending(key, origin, val);
            onUpdate && onUpdate(val, oldValue);
          },
          reload: () => {
            const oldValue = this.getPending(key, def);
            delete this.pending[key];
            onReload && onReload(oldValue);
            this.$api && this.$api.sync(this.rule);
          },
        }),
      );
      if (source && is.Function((source as any).then)) {
        (source as any)
          .then((data: any) => {
            const val = data || def;
            this.setPending(key, origin, val);
            onLoad && onLoad(val);
            this.$api && this.$api.sync(this.rule);
          })
          .catch((e: any) => {
            console.error(e);
          });
        value = def;
        this.setPending(key, origin, value);
      } else {
        value = source || def;
        this.setPending(key, origin, value);
        onLoad && onLoad(value);
      }
    }
    return value;
  }

  getPending(key: string, def?: any): any {
    return (this.pending[key] && this.pending[key].value) || def;
  }

  setPending(key: string, origin: any, value: any): void {
    this.pending[key] = {
      origin,
      value: reactive(value),
    };
  }

  effectData(name: string): any {
    if (!this.payload[name]) {
      this.payload[name] = {};
    }
    return this.payload[name];
  }

  clearEffectData(name?: string): void {
    if (name === undefined) {
      this.payload = {};
    } else {
      delete this.payload[name];
    }
  }

  updateKey(flag?: boolean): void {
    this.key = uniqueId();
    flag && this.parent && this.parent.updateKey(flag);
  }

  updateType(): void {
    this.originType = this.rule.type;
    this.type = toCase(this.rule.type);
    this.trueType = this.$handle.getType(this.originType);
  }

  setParser(parser: any): void {
    this.parser = parser;
    parser.init(this);
  }

  initProp(): void {
    const rule = { ...this.rule };
    delete rule.children;
    delete rule.validate;
    this.prop = mergeRule(
      {},
      [rule, ...Object.keys(this.payload).map((k) => this.payload[k]), this.computed],
    );
    if (rule.col && rule.col?.show !== false) {
      this.prop.col.show = true;
    }
    this.prop.validate = [...(this.refRule?.__$validate?.value || []), ...(this.prop.validate || [])];
  }

  initNone(): void {
    this.none = !(is.Undef(this.prop.display) || !!this.prop.display);
  }

  hasHidden(): boolean {
    return !!this.rule.hidden || (this.parent ? this.parent.hasHidden() : false);
  }

  injectValidate(): any {
    return this.prop.validate;
  }

  check(handle: any): boolean {
    return this.vm === handle.vm;
  }

  unwatch(): void {
    this.watch.forEach((un: () => void) => un());
    this.watch = [];
    Object.keys(this.refRule).forEach((key) => {
      if (key.indexOf('__$') !== 0) {
        delete this.refRule[key];
      }
    });
  }

  unlink(): void {
    this.linkOn.forEach((un: () => void) => un());
    this.linkOn = [];
  }

  link(): void {
    this.unlink();
    this.$handle.appendLink(this);
  }

  watchTo(): void {
    this.$handle.watchCtx(this);
  }

  delete(): void {
    this.unwatch();
    this.unlink();
    this.rmCtrl();
    if (this.parent) {
      this.parent.children.splice(this.parent.children.indexOf(this) >>> 0, 1);
    }
    extend(this, {
      deleted: true,
      computed: {},
      parent: null,
      children: [],
      cacheConfig: null,
      none: false,
      handlers: null,
      // rule.__fc__ 是不可配置的强引用，ctx 往往比表单活得更久，
      // 这里必须主动释放 DOM，否则已卸载的节点会一直被规则树持有
      el: undefined,
      exportEl: undefined,
    });
  }

  rmCtrl(): void {
    this.ctrlRule.forEach((ctrl: any) => ctrl.__fc__ && ctrl.__fc__.rm());
    this.ctrlRule = [];
  }

  rm(): void {
    const _rm = () => {
      const index = this.root.indexOf(this.origin);
      if (index > -1) {
        this.root.splice(index, 1);
        this.$handle && this.$handle.refresh();
      }
    };
    if (this.deleted) {
      _rm();
      return;
    }
    this.$handle.noWatch(() => {
      this.$handle.deferSyncValue(() => {
        this.rmCtrl();
        _rm();
        this.$handle.rmCtx(this);
        extend(this, {
          root: [],
        });
      }, this.input);
    });
  }

  update(handle: any, init?: boolean): void {
    extend(this, {
      deleted: false,
      $handle: handle,
      $render: handle.$render,
      $api: handle.api,
      vm: handle.vm,
      vNode: handle.$render.vNode,
      updated: false,
      cacheValue: this.rule.value,
    });
    !init && this.unwatch();
    this.watchTo();
    this.link();
    this.updateType();
  }
}

export { bind as bindContext };
