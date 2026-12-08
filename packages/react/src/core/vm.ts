/**
 * 组件实例适配层（替代上游直接操作 Vue 组件实例 `vm`）。
 *
 * 上游 `frame` / `handler` / `api` 里到处是这些访问：
 * `this.vm.props.rule`、`vm.setupState.parent`、`vm.setupState.top`、`vm.setupState.fc.options`、
 * `vm.refs.fcForm`、`vm.appContext.components`、`vm.emit(...)`。
 *
 * React 侧没有 vm，故定义一个**结构等价**的适配对象：R5 的 `FcForm` 组件负责创建它，
 * 其余层（frame/handler/api）按原样读写这些字段，从而把"Vue 组件实例"这层耦合集中到一个文件。
 *
 * 约定：
 * - `setupState` 是可变对象（`isShow`、`renderRule`、`parent`、`top`、`fc`、`fapi` 都放这里）；
 * - `props` 与 React props 对应（`rule/option/driver/name/...`）；
 * - `refs` 在 React 里由 `FcForm` 在挂载后写入（例如 `fcForm` 实例），卸载时清空。
 */

export interface FormVmProps {
  rule: any[];
  option?: Record<string, any>;
  driver?: any;
  name?: string;
  inFor?: boolean;
  subForm?: boolean;
  extendOption?: boolean;
  locale?: any;
  t?: (id: string) => any;
  disabled?: boolean;
  preview?: boolean;
  index?: string | number;
  modelValue?: Record<string, any>;
  api?: any;
}

export interface FormVm {
  props: FormVmProps;
  setupState: Record<string, any>;
  refs: Record<string, any>;
  appContext: {
    components: Record<string, any>;
    directives: Record<string, any>;
    config?: Record<string, any>;
  };
  emit: (event: string, ...args: any[]) => void;
  /** 上游用 `vm.parent` 找父组件实例；React 侧由 FcForm 维护 */
  parent?: FormVm;
}

export interface CreateVmOptions {
  props: FormVmProps;
  setupState?: Record<string, any>;
  refs?: Record<string, any>;
  components?: Record<string, any>;
  directives?: Record<string, any>;
  emit?: (event: string, ...args: any[]) => void;
  parent?: FormVm;
}

export function createVm(options: CreateVmOptions): FormVm {
  return {
    props: options.props,
    setupState: options.setupState || {},
    refs: options.refs || {},
    appContext: {
      components: options.components || {},
      directives: options.directives || {},
      config: {},
    },
    emit: options.emit || (() => undefined),
    parent: options.parent,
  };
}
