/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/tableForm/TableFormView.vue`。
 * 表格表单在画布/预览里的外框：有内容时渲染插槽，否则显示 `_fc-child-empty` 占位。
 */
import type { ReactNode } from 'react';

export interface TableFormViewProps {
  children?: ReactNode;
}

export function TableFormView(props: TableFormViewProps) {
  const hasChild =
    props.children !== undefined &&
    props.children !== null &&
    !(Array.isArray(props.children) && props.children.length === 0);
  return (
    <div className="_fd-table-form">
      {hasChild ? <div className="_fd-tf-wrap">{props.children}</div> : <div className="_fc-child-empty" />}
    </div>
  );
}

TableFormView.displayName = 'TableFormView';

export default TableFormView;
