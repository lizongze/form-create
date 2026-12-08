/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/Warning.vue`。
 *
 * 带 HTML 提示的 Tooltip：有 children 时显示带虚线下划线的文本，否则显示问号图标。
 * React/antd 6 差异：`overlayClassName` → `rootClassName`；`v-html` → `dangerouslySetInnerHTML`。
 */
import { Tooltip } from 'antd';
import type { ReactNode } from 'react';

export interface WarningProps {
  tooltip?: string;
  children?: ReactNode;
}

export function Warning(props: WarningProps) {
  const title = (
    <span dangerouslySetInnerHTML={{ __html: props.tooltip == null ? '' : String(props.tooltip) }} />
  );
  return (
    <Tooltip placement="topLeft" trigger="hover" rootClassName="_fd-warning-pop" title={title}>
      {props.children !== undefined && props.children !== null ? (
        <span className="_fd-warning-text">{props.children}</span>
      ) : (
        <i className="fc-icon icon-question" />
      )}
    </Tooltip>
  );
}

Warning.displayName = 'Warning';

export default Warning;
