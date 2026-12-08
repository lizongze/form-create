/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/factory/node.ts`（上游 `node.js`，89 行）。
 *
 * `CreateNode` 是"规则 → 元素"的唯一出口：
 * - `h(tag, data, children)`：解析组件别名（`aInput` 等）后创建元素；
 * - `use(nodes)`：把别名批量挂成原型方法（`this.vNode.input(props, children)`）；
 * - 上游的 Vue 指令（`withDirectives`）在 React 没有对应物，本移植把 `makeDirective` 退化为原样返回：
 *   指令承担的双向绑定已由 R5 的受控 props（`value` + `onUpdateValue`）表达。
 *
 * React 侧的两个约定（R6/R7 的自定义组件按此实现）：
 * 1. 元素 props 里 `class` 一律改 `className`；
 * 2. 字段组件收到 `value` / `onUpdateValue(value)` / `disabled`，并通过 `ref` 回调回报挂载点，
 *    卸载时调用 `props.onFcBeforeUnmount()`（由自定义组件在自己的 effect cleanup 里触发）。
 */
import { createElement, isValidElement } from 'react';
import type { ReactNode } from 'react';

import { extend, is, toLine, toString } from '../../utils';
import { toProps } from '../frame/util';

export type FcElementProps = Record<string, any>;

/** 把上游的"类 vnode 数据"转成 React props */
export function toReactProps(data: FcElementProps): FcElementProps {
  const props: FcElementProps = { ...(data || {}) };
  if (props.class !== undefined) {
    props.className = props.className ? [props.className, props.class].filter(Boolean).join(' ') : props.class;
    delete props.class;
  }
  if (props.slot !== undefined) {
    delete props.slot;
  }
  // Vue 版 form-create 的内部属性 / vuedraggable 选项，不能透传给 DOM 或 antd 组件
  // （否则会出现 onUpdateValue/formCreateInject/show/swapThreshold 等未知属性告警）
  [
    // form-create 的 title/info 配置里带 show 标记，它是渲染决策不是 DOM 属性
    'show',
    'swapThreshold',
    'ghostClass',
    'emptyInsertThreshold',
    'itemKey',
    'direction',
    'animation',
    'handle',
    'group',
  ].forEach((k) => delete props[k]);
  return props;
}

/**
 * 子节点归一化：上游把插槽袋（`{default: fn, header: fn}`）当 children 传下来。
 * React 只需要默认插槽；其它具名插槽以 `fcSlots` 透传，供自定义组件按需取用。
 */
/**
 * 具名插槽：把 `{ default: fn, '0:0': fn }` 这样的插槽袋挂到 props.fcSlots，
 * 供需要按名字取内容的自定义组件（如表格 `fcTable`）使用；默认插槽仍走 children。
 */
function attachSlots(props: FcElementProps, children: any): void {
  if (children && typeof children === 'object' && !Array.isArray(children) && !isValidElement(children)) {
    const names = Object.keys(children).filter((k) => typeof children[k] === 'function');
    if (names.length) {
      props.fcSlots = children;
    }
  }
}

export function slotsToChildren(children: any): ReactNode {
  if (children == null) return undefined;
  if (Array.isArray(children)) return children as ReactNode;
  if (isValidElement(children)) return children as ReactNode;
  if (typeof children === 'object') {
    const slots = children as Record<string, any>;
    const render = (fn: any): any => (typeof fn === 'function' ? fn() : fn);
    const def = slots.default ? render(slots.default) : undefined;
    return def as ReactNode;
  }
  return children as ReactNode;
}

export function CreateNodeFactory() {
  const aliasMap: Record<string, string> = {};

  function CreateNode(this: any, handle: any) {
    this.vm = handle.vm;
    this.handle = handle;
  }

  extend(CreateNode.prototype, {
    make(this: any, tag: string, data: FcElementProps, children?: any) {
      return this.h(tag, toProps(data), children);
    },
    makeComponent(this: any, type: any, data: FcElementProps, children?: any) {
      try {
        const props = toReactProps(toProps(data));
        attachSlots(props, children);
        return createElement(type, props, slotsToChildren(children));
      } catch (e) {
        console.error(e);
        return createElement('span', { 'data-fc-error': true });
      }
    },
    h(this: any, tag: string, data: FcElementProps, children?: any) {
      const component = this.handle.fc.prop.components[tag];
      const type: any = component || tag;
      const isNative = typeof type === 'string';
      const props = toReactProps(isNative ? { ...data } : data);
      if (!isNative) {
        attachSlots(props, children);
      }
      if (isNative && props.formCreateInject) {
        delete props.formCreateInject;
      }
      try {
        return createElement(type, props, slotsToChildren(children));
      } catch (e) {
        console.error(e);
        return createElement('span', { 'data-fc-error': true });
      }
    },
    aliasMap,
  });

  extend(CreateNode, {
    aliasMap,
    alias(alias: string, name: string) {
      aliasMap[alias] = name;
    },
    use(this: any, nodes: Record<string, string>) {
      Object.keys(nodes).forEach((k) => {
        const line = toLine(k);
        const lowerName = toString(k).toLocaleLowerCase();
        const v = nodes[k];
        (CreateNode as any).alias(k, v);
        [k, line, lowerName].forEach((n) => {
          (CreateNode.prototype as any)[n] = function (this: any, data: any, children: any) {
            return this.make(aliasMap[k] || n, data, children);
          };
        });
      });
    },
  });

  return CreateNode;
}

// 供 render 层复用的类型导出
export type CreateNodeInstance = {
  make(tag: string, data: FcElementProps, children?: any): ReactNode;
  makeComponent(type: any, data: FcElementProps, children?: any): ReactNode;
  h(tag: string, data: FcElementProps, children?: any): ReactNode;
  aliasMap: Record<string, string>;
  [key: string]: any;
};
