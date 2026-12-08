/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/Row.vue`。
 *
 * 画布里的 `FcRow`：一个 antd 栅格行容器；没有子节点时加 `_fc-child-empty`，
 * 供拖拽层显示"可放置"占位。React 差异：`$attrs` → 展开剩余 props，`$slots.default` → `children`。
 */
import type { ReactNode } from 'react';

export interface DesignerRowProps {
  children?: ReactNode;
  className?: string;
  [key: string]: any;
}

export function DesignerRow(props: DesignerRowProps) {
  const { children, className, ...rest } = props;
  const empty = children === undefined || children === null || (Array.isArray(children) && !children.length);
  return (
    <div className={['_fd-row', 'ant-row', empty ? '_fc-child-empty' : '', className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </div>
  );
}

DesignerRow.displayName = 'FcRow';

export default DesignerRow;
