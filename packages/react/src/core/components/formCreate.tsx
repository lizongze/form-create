/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/components/formCreate.tsx`（上游 `formCreate.js`，303 行）。
 *
 * `FcForm` 是运行期的组件壳：
 * - 首次渲染前同步创建 `FormCreate` 实例并 `fc.init()`（对应上游 `created()`）；
 * - 用 MobX `observable` 承载 `setupState`（`unique`/`isShow`/`ctxInject`/`top`/`parent`），
 *   外层用 `observer` 包裹，`fapi.refresh()` 只需 `unique++` 即可触发重渲染；
 * - 上游的 `provide('parentFC')` 改成 `ParentFCContext`，子表单据此拿到父 vm；
 * - 上游 `emits` 的 18 个事件映射成 `onXxx` 回调（`update:api` → `onUpdateApi`，`emit-event` → `onEmitEvent`）；
 * - 样式注入（`option.globalClass` + `option.style`）用 `<style>` 节点，在 effect 里创建/移除。
 *
 * 与上游的差异：React 没有 `vm.$refs`/`vm.slots`，`refs` 由渲染层的 callback ref 写入；
 * `slots` 由 `props.renderers` 提供（没有时 `getTypeSlot` 返回 undefined，等价于上游无插槽）。
 */
import { createContext, useContext, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { observable } from 'mobx';
import { observer } from 'mobx-react-lite';

import { extend, is, toArray, toJson, toLine, toCase } from '../../utils';
import { nextTick } from '../reactivity';
import { createVm } from '../vm';

export interface FcFormProps {
  rule: any[];
  option?: Record<string, any>;
  extendOption?: boolean;
  driver?: any;
  modelValue?: Record<string, any>;
  disabled?: boolean;
  preview?: boolean;
  index?: string | number;
  api?: any;
  locale?: any;
  t?: (id: string) => any;
  name?: string;
  subForm?: boolean;
  inFor?: boolean;
  renderers?: Record<string, any>;
  onReady?: (api: any) => void;
  [key: string]: any;
}

/** 父表单 vm（替代上游 `inject('parentFC')`） */
export const ParentFCContext = createContext<any>(null);

function eventPropName(event: string): string {
  return (
    'on' +
    event
      .split(/[:\-]/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('')
  );
}

function styleContentOf(option: any): string {
  let content = '';
  const globalClass = (option && option.globalClass) || {};
  Object.keys(globalClass).forEach((k) => {
    let subCss = '';
    const cls = globalClass[k] || {};
    cls.style &&
      Object.keys(cls.style).forEach((key) => {
        subCss += toLine(key) + ':' + cls.style[key] + ';';
      });
    if (cls.content) {
      subCss += cls.content + ';';
    }
    if (subCss) {
      content += `.${k}{${subCss}}`;
    }
  });
  if (option && option.style) {
    content += option.style;
  }
  return content;
}

export function createFcComponent(FormCreate: any): any {
  const FcForm = observer(function FcForm(props: FcFormProps) {
    const parentVm: any = useContext(ParentFCContext);
    const holder = useRef<any>(null);

    if (!holder.current) {
      const setupState = observable({
        ctxInject: {} as Record<string, any>,
        destroyed: false,
        isShow: true,
        unique: 1,
        renderRuleList: [...(props.rule || [])],
        parent: parentVm || undefined,
        top: undefined as any,
        fc: undefined as any,
        fapi: undefined as any,
        slots: props.renderers || {},
        updateValue: (_value: any) => undefined,
        refresh: () => {
          setupState.unique++;
        },
        renderRule: () => {
          setupState.renderRuleList = [...(props.rule || [])];
        },
      }, {}, { deep: false }) as any;

      const vm: any = createVm({
        props: props as any,
        setupState,
        refs: {},
        components: {},
        directives: {},
        parent: parentVm || undefined,
        emit: (event: string, ...args: any[]) => {
          const handler = (props as any)[eventPropName(event)];
          if (typeof handler === 'function') {
            handler(...args.map((arg: any, i: number) => (i === 0 ? arg : arg)));
          }
        },
      });
      vm.emitsOptions = {};
      setupState.getGroupInject = () => {
        if (!parentVm) return undefined;
        let cur = parentVm;
        while (cur) {
          if (cur.props && cur.props.formCreateInject) return cur.props.formCreateInject;
          cur = cur.setupState && cur.setupState.parent;
        }
        return undefined;
      };
      vm.setupState.top = parentVm ? parentVm.setupState.top || parentVm : vm;

      const fc = new FormCreate(vm);
      vm.setupState.fc = fc;
      const fapi = fc.api();
      vm.setupState.fapi = fapi;

      // 子表单注册（对应上游 created 前的 addSubForm/rmSubForm）
      const addSubForm = () => {
        if (!parentVm) return;
        const inject = setupState.getGroupInject();
        if (!inject) return;
        let sub: any;
        if (props.inFor) {
          sub = [...toArray(inject.getSubForm())];
          sub.push(fapi);
        } else {
          sub = fapi;
        }
        inject.subForm(sub);
      };
      const rmSubForm = () => {
        if (!parentVm) return;
        const inject = setupState.getGroupInject();
        if (!inject) return;
        if (props.inFor) {
          const sub = [...toArray(inject.getSubForm())];
          const idx = sub.indexOf(fapi);
          if (idx > -1) sub.splice(idx, 1);
          inject.subForm(sub);
        } else {
          inject.subForm();
        }
      };
      setupState.addSubForm = addSubForm;
      setupState.rmSubForm = rmSubForm;

      // 对应上游 updateValue：写回受控值并通过 emit('update:modelValue') 通知外部，同时刷新 $form 数据源
      let lastValue: string | undefined;
      setupState.updateValue = (value: any) => {
        if (setupState.destroyed) return;
        const json = toJson(value);
        if (json === lastValue) return;
        lastValue = json;
        if (typeof (props as any).onUpdateModelValue === 'function') {
          (props as any).onUpdateModelValue(value);
        }
        nextTick(() => {
          fc.bus.$emit('$loadData.$form');
          if (!parentVm) {
            fc.bus.$emit('$loadData.$topForm');
            fc.bus.$emit('$loadData.$scopeForm');
          } else if (!props.subForm) {
            fc.bus.$emit('$loadData.$scopeForm');
          }
        });
      };
      // 对应上游 created()：先 emit('update:api')，再 init
      vm.emit('update:api', fapi);
      fc.init();
      addSubForm();
      holder.current = { vm, fc, fapi, setupState };
      if (typeof props.onReady === 'function') {
        props.onReady(fapi);
      }
    }

    const current = holder.current;
    // props 每轮都是新对象，vm 需要看到最新的 props（对应上游响应式 props）
    current.vm.props = props;

    // 样式注入：globalClass + option.style
    const styleKey = JSON.stringify({
      g: props.option && props.option.globalClass,
      s: props.option && props.option.style,
    });
    const styleElRef = useRef<HTMLStyleElement | null>(null);
    useEffect(() => {
      if (typeof document === 'undefined' || !document.head) return undefined;
      const styleEl = document.createElement('style');
      styleEl.type = 'text/css';
      styleEl.setAttribute('data-fc-form-style', '');
      styleEl.innerHTML = styleContentOf(props.option);
      document.head.appendChild(styleEl);
      styleElRef.current = styleEl;
      return () => {
        if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
        styleElRef.current = null;
      };
    }, []);
    useEffect(() => {
      if (styleElRef.current) {
        styleElRef.current.innerHTML = styleContentOf(props.option);
      }
    }, [styleKey]);

    // mounted / unmount
    useEffect(() => {
      current.fc.mounted();
      return () => {
        current.setupState.destroyed = true;
        current.setupState.rmSubForm && current.setupState.rmSubForm();
        current.fc.unmount();
      };
    }, []);

    // option 变化：重算 options 并刷新
    const optionKey = JSON.stringify(props.option || {});
    useEffect(() => {
      current.fc.initOptions();
      current.fapi.refresh();
    }, [optionKey]);

    // rule 变化：整表重载（成员相同则跳过，对应上游 watch(() => [...rule.value])）
    const prevRule = useRef(props.rule);
    useEffect(() => {
      const next = props.rule || [];
      const prev = prevRule.current || [];
      prevRule.current = next;
      if (prev === next) return;
      if (current.fc.$handle.isBreakWatch()) return;
      if (next.length === prev.length && next.every((v) => prev.indexOf(v) > -1)) return;
      current.fc.$handle.updateAppendData();
      current.fc.$handle.reloadRule(next);
      current.setupState.renderRule();
    }, [props.rule]);

    // disabled / preview 变化：刷新
    useEffect(() => {
      current.fapi.refresh();
    }, [props.disabled, props.preview]);

    // modelValue 变化：写回表单值（forceCoverValue 走覆盖）
    const valueKey = JSON.stringify(props.modelValue || {});
    const prevValue = useRef<string>(valueKey);
    useEffect(() => {
      if (prevValue.current === valueKey) return;
      prevValue.current = valueKey;
      const value = props.modelValue || {};
      if (current.fapi.config && current.fapi.config.forceCoverValue) {
        current.fapi.coverValue(value);
      } else {
        current.fapi.setValue(value);
      }
    }, [valueKey]);

    // index 变化：清空值并重算 appendData
    const prevIndex = useRef(props.index);
    useEffect(() => {
      if (prevIndex.current === props.index) return;
      prevIndex.current = props.index;
      current.fapi.coverValue({});
      current.fc.$handle.updateAppendData();
    }, [props.index]);

    const content: ReactNode = current.fc.render();
    return <ParentFCContext.Provider value={current.vm}>{content}</ParentFCContext.Provider>;
  });

  return FcForm;
}

export default createFcComponent;
