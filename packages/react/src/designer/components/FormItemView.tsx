/**
 * 「表单项」容器的画布视图（D4 新增，参照 ruoyi-office 容器组件 · 表单项）。
 *
 * 画布上显示：标签文本 + 子级拖放区（`makeRule` 已按 `drag: true` 注入 DragBox），
 * 空时提示「拖拽左侧列表中的组件到此处」。可与普通容器一样通过拖拽/点击添加子字段。
 *
 * 标签不用自绘：复用运行时 `FcFormItem` 的 antd `Form.Item`，因此默认继承画布表单的
 * `labelCol`（与其它字段同一列），只有规则显式设置「标签的宽度」时才用固定宽度。
 */
import { forwardRef } from 'react';

import { useDesigner } from '../designerState';
import FcFormItem from '../../antd/components/FormItem';

export interface FormItemViewProps {
  formCreateInject?: any;
  children?: any;
}

/**
 * 「表单项」容器里真实子字段的条数。
 *
 * 画布规则由 `makeRule` 把子级包进一层 `DragBox`（`type: 'DragBox'`），要取它自己的 children；
 * 预览 / 填报等运行时规则没有这层包装，children 就是真实子字段。两种形态都要正确计数，
 * 否则有子字段时也会误报「拖拽左侧列表中的组件到此处」。
 */
export function formItemChildCount(rule: any): number {
  const children = rule && Array.isArray(rule.children) ? rule.children : [];
  const dragBox = children.length === 1 && children[0] && children[0].type === 'DragBox' ? children[0] : undefined;
  const inner = dragBox && Array.isArray(dragBox.children) ? dragBox.children : children;
  return inner.length;
}

export const FormItemView = forwardRef<HTMLDivElement, FormItemViewProps>(function FormItemView(props, ref) {
  const designer: any = useDesigner();
  const rule = (props.formCreateInject && props.formCreateInject.rule) || {};
  const ruleProps = rule.props || {};
  const label = ruleProps.label || '表单项';
  const count = formItemChildCount(rule);
  return (
    <div className="_fd-form-item-design" ref={ref}>
      {/* 标签与布局复用运行时容器 FcFormItem：label 走 antd Form.Item，未设「标签的宽度」时
          继承画布表单的 labelCol（与其它表单项同一列），不再用写死的 100px。 */}
      <FcFormItem
        formCreateInject={props.formCreateInject}
        label={label}
        layout={ruleProps.layout}
        labelWidth={ruleProps.labelWidth}
      >
        <div
          className="_fd-form-item-body"
          role="group"
          aria-label="表单项容器"
          onClick={(e) => {
            e.stopPropagation();
            if (designer.toolActive) designer.toolActive(rule);
          }}
        >
          {props.children}
          {count === 0 ? (
            <div className="_fd-form-item-empty">拖拽左侧列表中的组件到此处</div>
          ) : null}
        </div>
      </FcFormItem>
    </div>
  );
});

FormItemView.displayName = 'FcFormItemView';

export default FormItemView;
