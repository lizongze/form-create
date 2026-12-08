/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/ConfigItem.vue`。
 *
 * 样式面板的通用行：左侧标签（可带 `Warning` 提示）、右侧内容（`children` 或 `info` 文本），
 * 有 `append` 时可点击展开（`arrow` 控制箭头、`showAppend` 控制初始展开）。
 *
 * React 差异：Vue 的 `slot name="label"/"append"` → `labelNode` / `append` 两个 props，
 * 默认插槽 → `children`。
 */
import { useState } from 'react';
import type { ReactNode } from 'react';

import Warning from '../Warning';

export interface ConfigItemProps {
  label?: string;
  info?: string;
  warning?: string;
  appendBackground?: string;
  arrow?: boolean;
  showAppend?: boolean;
  labelNode?: ReactNode;
  append?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function ConfigItem(props: ConfigItemProps) {
  const [visit, setVisit] = useState(false);
  const arrow = props.arrow !== false;
  const hasAppend = props.append !== undefined && props.append !== null;
  const isArrow = hasAppend && arrow;
  const show = props.showAppend || visit;

  const labelContent = (
    <>
      {props.labelNode !== undefined ? props.labelNode : <span>{props.label}</span>}
      {isArrow ? <i className={'fc-icon icon-down' + (show ? ' down' : '')} /> : null}
    </>
  );

  return (
    <div className={['_fd-config-item', props.className].filter(Boolean).join(' ')}>
      <div className="_fd-ci-head">
        <div
          className={'_fd-ci-label' + (isArrow ? ' is-arrow' : '')}
          onClick={() => {
            if (isArrow) {
              setVisit(!visit);
            }
          }}
        >
          {props.warning ? <Warning tooltip={props.warning}>{labelContent}</Warning> : labelContent}
        </div>
        {props.children !== undefined || props.info !== undefined ? (
          <div className="_fd-ci-con">
            {props.children !== undefined ? props.children : <span className="_fd-ci-info">{props.info}</span>}
          </div>
        ) : null}
      </div>
      {show ? (
        <div className="_fd-ci-append" style={{ background: props.appendBackground }}>
          {props.append}
        </div>
      ) : null}
    </div>
  );
}

ConfigItem.displayName = 'ConfigItem';

export default ConfigItem;
