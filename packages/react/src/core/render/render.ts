/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/render/render.ts`（上游 `render.js`，472 行）。
 *
 * **这是 R5 里唯一真正"重写"的文件**：上游围绕 Vue 的 vnode 做缓存/插槽/包装，
 * React 侧改用"元素 + 缓存 thunk"实现同样语义：
 * - `cache[ctx.id]` 存的是"返回元素（或元素数组）的函数"，`getCache` 命中即复用；
 * - 具名插槽仍用 `makeSlotBag`，传给 manager 的是 `slotBag.getSlots()`；
 * - `stable(vn)`（Vue 的 `$stable` 标记）在 React 无意义，退化为恒等；
 * - `vn.props.class` 改 `className`；`none()` 用 `cloneElement` 追加 `fc-none`。
 *
 * 字段的挂载/卸载用 React 的 **callback ref** 表达：`ref(el)` 时写 `vm.refs` 并触发 `mounted`，
 * `ref(null)` 时触发 `beforeUnmount`。`refFn` 缓存在 ctx 上，避免每次渲染换新函数导致卸载重挂。
 */
import { cloneElement, isValidElement } from 'react';
import type { ReactNode } from 'react';

import { copy, extend, is, lower, mergeProps, toCase, toLine } from '../../utils';
import { deepSet as deepSetValue } from '../../utils';
import { computed, nextTick } from '../reactivity';
import { invoke, makeSlotBag } from '../frame/util';

const ELEMENT_KEY = '$fcKey';

function isElement(value: any): boolean {
  return isValidElement(value);
}

/** 给数组里的元素补 key，避免 React 的 key 告警 */
function withKey(node: any, key: string | number): any {
  if (isElement(node)) {
    return (node as any).key == null ? cloneElement(node as any, { key } as any) : node;
  }
  if (Array.isArray(node)) {
    return node.map((item, index) => withKey(item, key + '-' + index));
  }
  return node;
}

function elementClassName(element: any): any {
  return element && element.props ? element.props.className : undefined;
}

export default function useRender(Render: any): void {
  const proto: Record<string, any> = {
    initRender() {
      this.cacheConfig = {};
    },
    getTypeSlot(ctx: any): any {
      const _fn = (vm: any): any => {
        if (vm) {
          const slots = vm.slots || {};
          let slot;
          if (ctx.rule.field) {
            slot = slots['field-' + toLine(ctx.rule.field)] || slots['field-' + ctx.rule.field];
          }
          if (!slot) {
            slot = slots['type-' + toLine(ctx.type)] || slots['type-' + ctx.type];
          }
          if (slot) {
            return slot;
          }
          return _fn(vm.setupState && vm.setupState.parent);
        }
        return undefined;
      };
      return _fn(this.vm);
    },
    render(): any {
      if (!this.vm.setupState.isShow) {
        return undefined;
      }
      this.$manager.beforeRender();
      this.applyShowNumber(this.$manager.rule);
      const slotBag = makeSlotBag();
      this.sort.forEach((k: string) => {
        this.renderSlot(slotBag, this.$handle.ctxs[k]);
      });

      return this.$manager.render(slotBag);
    },
    applyShowNumber(rule: any): void {
      const options = this.$handle.options || {};
      if (!options.showNumber || !rule) {
        return;
      }
      rule.class = this.mergeClass(rule.class, 'is-numbered');
      if (options.showNumber === 'chinese') {
        rule.class = this.mergeClass(rule.class, 'is-number-chinese');
      }
      const color = options.numberColor;
      const baseStyle = (options.form || {}).style;
      if (!color) {
        rule.style = baseStyle;
        return;
      }
      if (is.String(baseStyle)) {
        rule.style = `${baseStyle};--fc-number-color:${color}`;
      } else if (Array.isArray(baseStyle)) {
        rule.style = baseStyle.concat({ '--fc-number-color': color });
      } else {
        rule.style = { ...(baseStyle || {}), '--fc-number-color': color };
      }
    },
    renderSlot(slotBag: any, ctx: any, parent?: any): void {
      if (this.isFragment(ctx)) {
        ctx.initProp();
        this.mergeGlobal(ctx);
        ctx.initNone();
        const slots = this.renderChildren(ctx.loadChildrenPending(), ctx);
        const def = slots.default;
        def && slotBag.setSlot(ctx.rule.slot, () => def());
        delete slots.default;
        slotBag.mergeBag(slots);
      } else {
        slotBag.setSlot(ctx.rule.slot, this.renderCtx(ctx, parent));
      }
    },
    mergeGlobal(ctx: any): void {
      const g = this.$handle.options.global;
      if (!g) return;
      // 缓存按 trueType 共享，闭包只保留类型名，避免长期持有首个该类型的 ctx
      const { trueType, originType, type } = ctx;
      if (!this.cacheConfig[trueType]) {
        this.cacheConfig[trueType] = computed(() => {
          const global = this.$handle.options.global;
          return mergeProps([global['*'] || global.default || {}, global[originType] || global[type] || {}], {});
        });
      }
      ctx.prop = mergeProps([this.cacheConfig[ctx.trueType].value, ctx.prop], {});
    },
    setOptions(ctx: any): void {
      const opt = ctx.loadPending({ key: 'options', origin: ctx.prop.options, def: [] });
      ctx.prop.options = opt;
      if (ctx.prop.optionsTo && opt) {
        deepSetValue(ctx.prop, ctx.prop.optionsTo, opt);
      }
    },
    deepSet(ctx: any): void {
      const deep = ctx.prop.deep;
      deep &&
        Object.keys(deep)
          .sort((a, b) => (a.length < b.length ? -1 : 1))
          .forEach((str) => {
            deepSetValue(ctx.prop, str, deep[str]);
          });
    },
    parseSide(side: any, ctx: any): any {
      return is.Object(side)
        ? mergeProps([side], { props: { formCreateInject: ctx.prop.props.formCreateInject } })
        : side;
    },
    renderSides(vn: any, ctx: any, temp?: boolean): any {
      const prop = ctx[temp ? 'rule' : 'prop'];
      const prefix = this.renderRule(this.parseSide(prop.prefix, ctx));
      const suffix = this.renderRule(this.parseSide(prop.suffix, ctx));
      if (!prefix && !suffix) {
        return vn;
      }
      const list: ReactNode[] = [];
      if (prefix) list.push(withKey(prefix, 'prefix'));
      list.push(withKey(vn, 'main'));
      if (suffix) list.push(withKey(suffix, 'suffix'));
      return list;
    },
    renderId(name: string, type: string): any {
      const ctxs = this.$handle[type === 'field' ? 'fieldCtx' : 'nameCtx'][name];
      return ctxs ? ctxs.map((ctx: any) => this.renderCtx(ctx, ctx.parent)) : undefined;
    },
    renderCtx(ctx: any, parent?: any): any {
      try {
        if (ctx.type === 'hidden') return undefined;
        const rule = ctx.rule;
        if (this.force || !this.cache[ctx.id] || this.cache[ctx.id].slot !== rule.slot) {
          let vn: any;
          ctx.initProp();
          this.mergeGlobal(ctx);
          ctx.initNone();
          this.$manager.tidyRule(ctx);
          this.deepSet(ctx);
          this.setOptions(ctx);
          this.ctxProp(ctx);
          const prop = ctx.prop;
          prop.preview = !!(prop.preview != null ? prop.preview : this.$handle.preview);
          prop.props.formCreateInject = this.injectProp(ctx);
          const cacheFlag = prop.cache !== false;
          const preview = prop.preview;

          if (prop.hidden) {
            this.setCache(ctx, undefined, parent);
            return undefined;
          }
          vn = (...slotValue: any[]) => {
            const inject: any = {
              rule,
              prop,
              preview,
              api: this.$handle.api,
              model: prop.model || {},
              slotValue,
            };
            if (slotValue.length && rule.slotUpdate) {
              invoke(() => rule.slotUpdate(inject));
            }
            let children: any = {};
            const _load = ctx.loadChildrenPending();
            if (ctx.parser.renderChildren) {
              children = ctx.parser.renderChildren(_load, ctx);
            } else if (ctx.parser.loadChildren !== false) {
              children = this.renderChildren(_load, ctx);
            }
            Object.keys(prop.renderSlots || {}).forEach((key) => {
              children[key] = (...args: any[]) => {
                if (is.Function(prop.renderSlots[key])) {
                  return invoke(() => prop.renderSlots[key](...args));
                }
                const sideRule = this.parseSide(prop.renderSlots[key], ctx);
                return this.renderRule(sideRule);
              };
            });
            const slot = this.getTypeSlot(ctx);
            let _vn;
            if (slot) {
              inject.children = children;
              _vn = slot(inject);
            } else {
              _vn = preview ? ctx.parser.preview(copy(children), ctx) : ctx.parser.render(copy(children), ctx);
            }
            _vn = this.renderSides(_vn, ctx);
            if (prop.title?.show) {
              prop.wrap = { show: true, ...(prop.wrap || {}) };
              if (!prop.native) {
                prop.native = false;
              }
            }
            if (((!(!ctx.input && is.Undef(prop.native))) || prop.col?.show === true) && prop.native !== true) {
              this.fc.targetFormDriver('updateWrap', ctx);
              _vn = this.$manager.makeWrap(ctx, _vn);
            }
            if (ctx.none) {
              if (Array.isArray(_vn)) {
                _vn = _vn.map((v: any) => this.none(v));
              } else {
                _vn = this.none(_vn);
              }
            }
            cacheFlag &&
              this.setCache(
                ctx,
                () => this.stable(_vn),
                parent,
              );
            return _vn;
          };
          this.setCache(ctx, vn, parent);
        }
        return (...args: any[]) => {
          const cache = this.getCache(ctx);
          if (cache) {
            return cache(...args);
          } else if (this.cache[ctx.id]) {
            return undefined;
          }
          const _vn = this.renderCtx(ctx, ctx.parent);
          if (_vn) {
            return _vn();
          }
          return undefined;
        };
      } catch (e) {
        console.error(e);
        return undefined;
      }
    },
    none(vn: any): any {
      if (!vn) {
        return vn;
      }
      const apply = (node: any) => {
        if (isElement(node)) {
          return cloneElement(node as any, {
            className: this.mergeClass(elementClassName(node), 'fc-none'),
          } as any);
        }
        return node;
      };
      return Array.isArray(vn) ? vn.map(apply) : apply(vn);
    },
    mergeClass(target: any, value: string): any {
      if (Array.isArray(target)) {
        target.push(value);
        return target;
      }
      return target ? [target, value] : value;
    },
    stable(vn: any): any {
      // Vue 用 `children.$stable` 标记插槽稳定；React 的协调不需要这个提示
      return vn;
    },
    getModelField(ctx: any): string {
      return (
        ctx.prop.modelField ||
        ctx.parser.modelField ||
        this.fc.modelFields[this.vNode.aliasMap[ctx.type]] ||
        this.fc.modelFields[ctx.type] ||
        this.fc.modelFields[ctx.originType] ||
        'value'
      );
    },
    isFragment(ctx: any): boolean {
      return ctx.type === 'fragment' || ctx.type === 'template';
    },
    injectProp(ctx: any): any {
      const state = this.vm.setupState;
      if (!state.ctxInject) {
        state.ctxInject = {};
      }
      if (!state.ctxInject[ctx.id]) {
        state.ctxInject[ctx.id] = {
          api: this.$handle.api,
          form: this.fc.create,
          subForm: (subForm: any) => {
            this.$handle.addSubForm(ctx, subForm);
          },
          getSubForm: () => {
            return this.$handle.subForm[ctx.id];
          },
          slots: () => {
            return this.vm.setupState.top && this.vm.setupState.top.slots;
          },
          getWrap: () => {
            return this.vm.refs[ctx.wrapRef];
          },
          options: [],
          children: [],
          preview: false,
          id: ctx.id,
          field: ctx.field,
          rule: ctx.rule,
          input: ctx.input,
          t: (...args: any[]) => {
            return this.$handle.api.t(...args);
          },
          updateValue: (data: any) => {
            this.$handle.onUpdateValue(ctx, data);
          },
        };
      }
      const inject = state.ctxInject[ctx.id];
      extend(inject, {
        preview: ctx.prop.preview,
        options: ctx.prop.options,
        children: ctx.loadChildrenPending(),
      });
      return inject;
    },
    // 事件回调挂在 ctx 上复用，避免 cache miss 时换新函数逼迫子组件更新
    ensureCtxHandlers(ctx: any): any {
      if (ctx.handlers) {
        return ctx.handlers;
      }
      const render = this;
      const handlers: any = {
        vnodeMounted(el: any) {
          if (el) {
            el.__rule__ = ctx.rule;
          }
          render.onMounted(ctx, el);
        },
        vnodeBeforeUnmount() {
          render.$handle.effect(ctx, 'beforeUnmount');
          render.$handle.targetHook(ctx, 'beforeUnmount');
        },
        fcUpdateValue(data: any) {
          render.$handle.onUpdateValue(ctx, data);
        },
        fcEl(el: any) {
          ctx.exportEl = el;
          if (el) {
            (el.$el || el).__rule__ = ctx.rule;
          }
        },
        modelCallback(value: any) {
          render.tmpInput && render.tmpInput(ctx.field, value, ctx.rule);
          render.onInput(ctx, value);
        },
        modelEmit() {
          render.onEmitInput(ctx);
        },
      };
      // 缓存的 ref 回调：React 会在卸载时以 null 调用它
      handlers.refFn = (el: any) => {
        if (el) {
          render.vm.refs[ctx.ref] = el;
          handlers.vnodeMounted(el);
        } else {
          delete render.vm.refs[ctx.ref];
          handlers.vnodeBeforeUnmount();
        }
      };
      ctx.handlers = handlers;
      return handlers;
    },
    ctxProp(ctx: any): any {
      const { ref, key, rule } = ctx;
      this.$manager.mergeProp(ctx);
      ctx.parser.mergeProp(ctx);
      const handlers = this.ensureCtxHandlers(ctx);
      const aliasName = this.vNode.aliasMap[ctx.type] || ctx.type || ctx.originType;
      // 组件键与模型字段留给 UI 适配层（antd 的值 prop / 事件按组件登记，见 antd/bindings.ts）
      ctx.componentKey = aliasName;
      const isAntd = /^a[A-Z]/.test(String(aliasName || '')) || /^a[A-Z]/.test(String(ctx.type || ''));
      const props: any[] = [
        {
          // antd 组件都支持 ref；设计器配置组件不是 forwardRef，传 ref 会触发 React 告警
          ...(isAntd ? { ref: handlers.refFn } : {}),
          key: rule.key || `${key}fc`,
        },
      ];

      if (ctx.input) {
        if (this.vm.props.disabled === true) {
          ctx.prop.props.disabled = true;
        }
        const field = this.getModelField(ctx);
        ctx.modelField = field;
        const model = {
          callback: handlers.modelCallback,
          modelField: field,
          value: this.$handle.getFormData(ctx),
        };
        const updateKey = field === 'value' ? 'onUpdateValue' : 'onUpdate' + field.charAt(0).toUpperCase() + field.slice(1);
        props.push({
          props: {
            [field]: model.value,
            [updateKey]: model.callback,
            ...(ctx.prop.modelEmit
              ? {
                  ['on' + ctx.prop.modelEmit.charAt(0).toUpperCase() + ctx.prop.modelEmit.slice(1)]:
                    handlers.modelEmit,
                }
              : {}),
          },
        });
        ctx.prop.model = model;
      }
      mergeProps(props, ctx.prop);
      return ctx.prop;
    },
    onMounted(ctx: any, el: any): void {
      ctx.el = this.vm.refs[ctx.ref] || el;
      ctx.parser.mounted(ctx);
      this.$handle.effect(ctx, 'mounted');
      this.$handle.targetHook(ctx, 'mounted');
    },
    onInput(ctx: any, value: any): void {
      if (ctx.prop.modelEmit) {
        this.$handle.onBaseInput(ctx, value);
        return;
      }
      this.$handle.onInput(ctx, value);
    },
    onEmitInput(ctx: any): void {
      this.$handle.setValue(ctx, ctx.parser.toValue(ctx.modelValue, ctx), ctx.modelValue);
    },
    renderChildren(children: any, ctx: any): any {
      if (!is.trueArray(children)) return {};
      const slotBag = makeSlotBag();
      children.map((child: any) => {
        if (!child) return undefined;
        if (is.String(child) || is.Number(child)) return slotBag.setSlot(undefined, `${child}`);
        if (child.__fc__) {
          return this.renderSlot(slotBag, child.__fc__, ctx);
        }
        if (child.type) {
          nextTick(() => {
            this.$handle.loadChildren(children, ctx);
            this.$handle.refresh();
          });
        }
        return undefined;
      });
      return slotBag.getSlots();
    },
    defaultRender(ctx: any, children: any): any {
      const prop = ctx.prop;
      if (prop.component) {
        if (typeof prop.component === 'string') {
          return this.vNode.make(prop.component, prop, children);
        }
        return this.vNode.makeComponent(prop.component, prop, children);
      }
      // 设计器物料里的组件名（如 `aTabPane`）不一定在别名表里，但已在组件注册表中；
      // 按原名取到组件，避免 `lower()` 把大小写改掉后找不到组件。
      const direct = this.fc && this.fc.prop && this.fc.prop.components && this.fc.prop.components[prop.type];
      if (direct && typeof direct !== 'string') {
        return this.vNode.makeComponent(direct, prop, children);
      }
      if (this.vNode[ctx.type]) return this.vNode[ctx.type](prop, children);
      if (this.vNode[ctx.originType]) return this.vNode[ctx.originType](prop, children);
      return this.vNode.make(lower(prop.type), prop, children);
    },
    createChildrenVnodes(ctx: any, onInput?: any, force?: boolean): any {
      this.force = force !== false;
      this.tmpInput = onInput;
      const res = this.renderChildren(ctx.rule.children, ctx);
      this.force = false;
      this.tmpInput = null;
      return res;
    },
    createRuleVnode(ctx: any, onInput?: any, force?: boolean): any {
      this.force = force !== false;
      this.tmpInput = onInput;
      const slotBag = makeSlotBag();
      this.renderSlot(slotBag, ctx, ctx.parent);
      this.force = false;
      this.tmpInput = null;
      return slotBag.getSlots();
    },
    renderRule(rule: any, children?: any, origin?: boolean): any {
      if (!rule) return undefined;
      if (is.String(rule) || is.Number(rule)) return `${rule}`;

      let type: any;
      if (origin) {
        type = rule.type;
      } else {
        type = rule.is;
        if (rule.type) {
          type = toCase(rule.type);
          const alias = this.vNode.aliasMap[type];
          if (alias) type = toCase(alias);
        }
      }

      if (!type) return undefined;

      const slotBag = makeSlotBag();
      if (is.trueArray(rule.children)) {
        rule.children.forEach((v: any) => {
          v && slotBag.setSlot(v?.slot, () => this.renderRule(v));
        });
      }
      const props = { ...rule };
      delete props.type;
      delete props.is;
      return this.vNode.make(type, props, slotBag.mergeBag(children).getSlots());
    },
  };
  extend(Render.prototype, proto);
}