/**
 * 「表单项」容器的画布视图（D4 新增，参照 ruoyi-office 容器组件 · 表单项）。
 *
 * 画布上显示：标签文本 + 子级拖放区（`makeRule` 已按 `drag: true` 注入 DragBox），
 * 空时提示「拖拽左侧列表中的组件到此处」。可与普通容器一样通过拖拽/点击添加子字段。
 */
import { forwardRef } from 'react';

import { Form } from 'antd';

import { useDesigner } from '../designerState';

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
  const label = (rule.props && rule.props.label) || '表单项';
  const count = formItemChildCount(rule);
  const labelWidth = (rule.props && rule.props.labelWidth) || 100;
  return (
    <div className="_fd-form-item-design" ref={ref}>
      <div className="_fd-form-item-label" style={{ flex: `0 0 ${labelWidth}px`, width: labelWidth }}>
        {label}
      </div>
      <div
        className="_fd-form-item-body"
        role="group"
        aria-label="表单项容器"
        onClick={(e) => {
          e.stopPropagation();
          if (designer.toolActive) designer.toolActive(rule);
        }}
      >
        {/* 嵌套 Form context（component=false）把子字段强制成横向 label，容器高度随内容自适应 */}
        <Form layout={rule.props && rule.props.layout === 'vertical' ? 'vertical' : 'horizontal'} component={false} colon={false} labelCol={{ style: { width: 90 } }}>
          {props.children}
        </Form>
        {count === 0 ? (
          <div className="_fd-form-item-empty">拖拽左侧列表中的组件到此处</div>
        ) : null}
      </div>
    </div>
  );
});

FormItemView.displayName = 'FcFormItemView';

export default FormItemView;
