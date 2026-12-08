/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/tableForm/TableFormColumnView.vue`。
 *
 * 表格表单的列容器：标题（支持 `{{$t.x}}` 变量翻译、required 星号、对齐）、宽度（数字 → px，
 * `auto`/空 → 180px）、颜色，以及内容插槽。
 */
import type { ReactNode } from 'react';

import { is } from '../../../utils';
import { translateVar } from '../../utils/language';

export interface TableFormColumnViewProps {
  label?: string;
  align?: string;
  width?: number | string;
  color?: string;
  required?: boolean;
  formCreateInject?: any;
  children?: ReactNode;
}

export function TableFormColumnView(props: TableFormColumnViewProps) {
  const api = props.formCreateInject && props.formCreateInject.api;
  const t = api && api.t ? (key: string) => api.t(key) : null;
  const displayLabel = translateVar(props.label, t);
  const w = props.width;
  const style: Record<string, any> = {
    width: is.Number(w) ? `${w}px` : !w || w === 'auto' ? '180px' : w,
  };
  if (props.color) {
    style.color = props.color;
  }
  return (
    <div className="_fd-tf-col" style={style}>
      <div className="_fd-tf-title" style={{ textAlign: (props.align as any) || 'center' }}>
        {props.required ? <span className="_fd-tf-required">*</span> : null}
        {displayLabel}
      </div>
      <div className="_fd-tf-con">{props.children}</div>
    </div>
  );
}

TableFormColumnView.displayName = 'TableFormColumnView';

export default TableFormColumnView;
