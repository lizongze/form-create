/**
 * 移植自 `@form-create/component-subform` v3.3.6 `src/component.tsx`（上游 `component.jsx`）。
 *
 * `fcSubForm`：把一个 `rule` 数组渲染成**子表单**。
 * - `formCreateInject.form.$form()` 拿到同一个 formCreate 工厂的 React 组件（核心 `$form()` 的返回）；
 * - 子表单 `option` 默认 `{submitBtn:false, resetBtn:false}`，`extendOption` 继承父表单配置；
 * - 值双向：子表单 `update:api` → `onReady(api)` 保存 `subApi`；外部 `modelValue` 变化 → `subApi.coverValue`；
 * - `cacheValue` 用 JSON 字符串比较，避免自己写回自己触发的循环。
 *
 * React 差异：上游 `emits(['update:modelValue','change','itemMounted'])` →
 * `props.onUpdateValue`（模型）+ `props.onChange`（antd Form.Item 触发器）；`itemMounted` 走 `props.onItemMounted`。
 */
import { useEffect, useMemo, useRef } from 'react';

import { toArray } from '../../utils';

function emitValue(props: any, value: any): void {
  // 先写 form-create 模型（触发 change 链路），再通知 antd Form.Item 的触发器（store + 校验）
  if (typeof props.onUpdateValue === 'function') {
    props.onUpdateValue(value);
  }
  if (typeof props.onChange === 'function') {
    props.onChange(value);
  }
}

export const FcSubForm = (props: any) => {
  const { rule, options, disabled, formCreateInject } = props;
  const subApi = useRef<any>(null);
  const cacheValue = useRef<string | undefined>(undefined);
  const defaultOptions = useMemo(() => ({ submitBtn: false, resetBtn: false }), []);
  const option = props.option || options || defaultOptions;
  const FcComponent =
    formCreateInject && formCreateInject.form && formCreateInject.form.$form
      ? formCreateInject.form.$form()
      : null;

  const setValue = (value: any) => {
    const str = JSON.stringify(value);
    if (cacheValue.current === str) return;
    cacheValue.current = str;
    if (subApi.current) {
      subApi.current.coverValue(value || {});
    }
  };

  const valueKey = JSON.stringify(props.value || {});
  useEffect(() => {
    setValue(props.value || {});
  }, [valueKey]);

  const formData = (value: any) => {
    cacheValue.current = JSON.stringify(value);
    emitValue(props, value);
  };

  const addSubForm = (api: any) => {
    subApi.current = api;
    if (formCreateInject && formCreateInject.subForm) {
      formCreateInject.subForm(api);
    }
    if (typeof props.onItemMounted === 'function') {
      props.onItemMounted(api);
    }
  };

  if (!FcComponent) {
    return null;
  }

  return (
    <FcComponent
      disabled={disabled}
      rule={toArray(rule)}
      option={option}
      extendOption
      modelValue={props.value || {}}
      onUpdateModelValue={formData}
      onReady={addSubForm}
    />
  );
};

FcSubForm.displayName = 'fcSubForm';

export default FcSubForm;
