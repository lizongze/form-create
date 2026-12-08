/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/factory/manager.ts`（上游 `manager.js`，87 行）。
 *
 * `Manager` 是 UI 适配层的基类（antd 适配器的 `manager` 通过 `createManager(proto)` 继承它）。
 * 基类只提供：
 * - `$render`/`$r` 绑定、`key` 生成；
 * - `form()`（拿到表单实例，上游是 `vm.refs.fcForm`）；
 * - `adapterValidate(validate, validator)`（把内部 validator 包成 UI 库要的形状）；
 * - `mergeOptions`/`updateOptions`（表单级配置合并）；
 * - 空实现的钩子（`init/update/beforeRender/tidyOptions/tidyRule/mergeProp/render/fieldChange`）。
 *
 * React 差异：`getSlot` 上游遍历 `vm.slots`，本移植的 `vm` 适配对象可选地提供 `slots`
 * （FcForm 会把 `props.renderers` 放进去），没有时返回 `undefined`，与上游"没有插槽"等价。
 */
import { extend, mergeProps } from '../../utils';
import { uniqueId } from '../../utils';

export function createManager(proto: Record<string, any>): any {
  class CustomManager extends Manager {}
  Object.assign(CustomManager.prototype, proto);
  return CustomManager;
}

export default class Manager {
  [key: string]: any;

  constructor(handler: any) {
    extend(this, {
      $handle: handler,
      vm: handler.vm,
      options: {},
      ref: 'fcForm',
      mergeOptionsRule: {
        normal: ['form', 'row', 'info', 'submitBtn', 'resetBtn'],
      },
    });
    this.updateKey();
    this.init();
  }

  __init(): void {
    this.$render = this.$handle.$render;
    this.$r = (...args: any[]) => this.$render.renderRule(...args);
  }

  updateKey(): void {
    this.key = uniqueId();
  }

  init(): void {}
  update(): void {}
  beforeRender(): void {}

  form(): any {
    return this.vm.refs[this.ref];
  }

  adapterValidate(validate: Record<string, any>, validator: (value: any, callback: any) => void): any {
    validate.validator = (_rule: any, value: any, callback: any) => {
      return validator(value, callback);
    };
    return validate;
  }

  getSlot(name: string): any {
    const _fn = (vm: any): any => {
      if (vm) {
        const slot = vm.slots && vm.slots[name];
        if (slot) {
          return slot;
        }
        return _fn(vm.setupState && vm.setupState.parent);
      }
      return undefined;
    };
    return _fn(this.vm);
  }

  mergeOptions(args: any[], opt?: any): any {
    return mergeProps(
      args.map((v) => this.tidyOptions(v)),
      opt,
      this.mergeOptionsRule,
    );
  }

  updateOptions(options: any): void {
    this.$handle.fc.targetFormDriver('updateOptions', options, {
      handle: this.$handle,
      api: this.$handle.api,
    });
    this.options = this.mergeOptions([options], this.getDefaultOptions());
    this.update();
  }

  tidyOptions(options: any): any {
    return options;
  }

  tidyRule(_ctx: any): void {}

  mergeProp(_ctx: any): void {}

  getDefaultOptions(): any {
    return {};
  }

  fieldChange(_ctx: any, _value: any, _formValue: any, _setFlag?: boolean): void {}

  render(_children?: any): any {
    return undefined;
  }
}

export { Manager };
