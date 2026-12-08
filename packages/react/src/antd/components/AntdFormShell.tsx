/**
 * antd 表单壳（React 适配，对应上游 `manager.render` 里 `type:'form'` 的那层 vnode）。
 *
 * 职责：
 * - 用 `Form.useForm()` 创建 antd 表单实例，并写入 `vm.refs[manager.ref]`（`fapi.formEl()` 依赖它）；
 * - 首次挂载时把已有规则值灌进 `initialValues`（键是 `ctx.id`，与 `Form.Item` 的 `name` 对齐）；
 * - 把 antd 的 `onValuesChange` 转给 manager，保持 `rule.value` 与条件/联动逻辑同步。
 */
import { Form } from 'antd';
import { useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';

export interface AntdFormShellProps {
  manager: any;
  rule: any;
  slots: any;
}

export function AntdFormShell(props: AntdFormShellProps) {
  const { manager, rule, slots } = props;
  const [form] = Form.useForm();
  const vm = manager.$handle.vm;

  useEffect(() => {
    vm.refs[manager.ref] = form;
    return () => {
      delete vm.refs[manager.ref];
    };
  }, [form]);

  const initialValues = useMemo(() => manager.collectInitialValues(), []);
  const formProps: any = { ...((rule && rule.props) || {}) };
  // 清掉 Vue 版 form-create 的 option 键（antd 6 会当未知 DOM 属性透传并告警）
  ['hideRequiredMark', 'validateOnRuleChange', 'labelWidth', 'onSubmit', 'onReset', 'submitBtn', 'resetBtn'].forEach((k) => delete formProps[k]);
  // antd 6 把 labelAlign 的 left/right 改名为 start/end（旧值仅告警）
  if (formProps.labelAlign === 'left') formProps.labelAlign = 'start';
  if (formProps.labelAlign === 'right') formProps.labelAlign = 'end';
  delete formProps.children;
  delete formProps.className;
  delete formProps.class;
  delete formProps.style;
  if (rule && rule.style) formProps.style = rule.style;
  if (rule && rule.class) {
    formProps.className = Array.isArray(rule.class) ? rule.class.filter(Boolean).join(' ') : rule.class;
  }

  const children: ReactNode = slots && slots.default ? slots.default() : undefined;

  return (
    <Form
      {...formProps}
      form={form}
      initialValues={initialValues}
      onValuesChange={(changed: Record<string, any>) => manager.onValuesChange(changed)}
    >
      {children}
    </Form>
  );
}

export default AntdFormShell;
