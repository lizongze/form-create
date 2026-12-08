/**
 * 运行时渲染入口（D7）：把存储契约（`conf` + `fields`）还原成 form-create 规则并渲染。
 *
 * 用途：替代老 `FormRenderer` 的新链路出口（流程详情/发起页、表单预览）；只做"解码 + 渲染"，
 * 不掺设计器状态。解码纯函数在 `props.ts`，可单测。
 *
 * 渲染实例用 `runtimeForm`（即 viewForm），不要用 designerForm：后者装了画布专用组件，
 * 「表单项」会渲染成设计态视图（虚线框 + 拖拽提示）。
 */
import { useMemo, useState } from 'react';

import { runtimeForm } from './create';
import { decodeConf, decodeFields } from '../antd/conf';
import { buildRuntimeProps } from './props';

export interface FormRuntimeProps {
  /** form-create option 的 JSON 字符串（或已解析对象） */
  conf?: string | Record<string, any>;
  /** 每个顶层 rule 一个 JSON 字符串（或已解析数组） */
  fields?: string[] | any[];
  value?: Record<string, any>;
  disabled?: boolean;
  onReady?: (api: any) => void;
  onChange?: (...args: any[]) => void;
  onSubmit?: (...args: any[]) => void;
  onReset?: (...args: any[]) => void;
  [key: string]: any;
}

export function FormRuntime(props: FormRuntimeProps) {
  // 每次挂载用独立实例：Modal/预览/页面里同时挂多个运行时表单时不会共享被销毁的 form api。
  // 用 viewForm（预览/渲染实例）而不是 designerForm（画布实例）：后者装了设计态组件
  // （如「表单项」的 FormItemView），会把虚线框与「拖拽左侧列表中的组件到此处」带进运行时。
  const [Form] = useState(() => (runtimeForm as any).$form());
  const { option, rule } = useMemo(
    () => buildRuntimeProps(props.conf, props.fields),
    [JSON.stringify(props.conf), JSON.stringify(props.fields)],
  );

  return (
    <Form
      rule={rule}
      option={option}
      modelValue={props.value}
      disabled={props.disabled}
      onReady={props.onReady}
      onChange={props.onChange}
      onSubmit={props.onSubmit}
      onReset={props.onReset}
      {...(props.extraProps || {})}
    />
  );
}

FormRuntime.displayName = 'FormRuntime';

export default FormRuntime;
