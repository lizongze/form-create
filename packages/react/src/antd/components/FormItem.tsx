/**
 * `fcFormItem` 运行时（「表单项」容器，参照 ruoyi-office 容器组件）。
 *
 * 渲染成 antd `Form.Item`：label 来自 `props.label`，`props.labelWidth` 控制标签宽度，
 * `props.layout === 'vertical'` 时走竖向布局；子级字段各自仍是独立 `Form.Item`（有 name）。
 */
import { Form } from 'antd';

export interface FcFormItemProps {
  formCreateInject?: any;
  label?: string;
  layout?: string;
  labelWidth?: number;
  children?: any;
  [key: string]: any;
}

export function FcFormItem(props: FcFormItemProps) {
  const rule = (props.formCreateInject && props.formCreateInject.rule) || {};
  const p = { ...(rule.props || {}), ...props };
  const vertical = p.layout === 'vertical';
  const width = p.labelWidth;
  return (
    <Form.Item
      className="fc-form-item-container"
      label={p.label}
      colon={false}
      // 容器字段 `input: false`，渲染层不会给它套 Col（与非输入字段一致），
      // 于是 Form.Item 成了表单 Row 的直接 flex 子项、会被压成内容宽度（labelCol 12.5% 也跟着变小）；
      // 这里补满整行，让容器标签与其它字段共用同一个 labelCol。
      style={{ width: '100%' }}
      labelCol={vertical || !width ? undefined : { style: { width: `${width}px` } }}
    >
      {/* 子字段强制横向 label（与参考实现一致：表单项标签在左、子字段各自 label 内联）。
          固定 labelCol 宽度，否则横向布局会按每个 label 文本自适应，出现“缩进不一致”。 */}
      <Form
        layout={vertical ? 'vertical' : 'horizontal'}
        component={false}
        labelAlign={vertical ? undefined : 'right'}
        labelCol={vertical ? undefined : { style: { width: 90 } }}
      >
        {p.children}
      </Form>
    </Form.Item>
  );
}

FcFormItem.displayName = 'FcFormItem';

export default FcFormItem;
