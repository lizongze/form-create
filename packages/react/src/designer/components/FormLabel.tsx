/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/FormLabel.vue`。
 *
 * 属性面板的字段标签：默认显示 `rule.title`（有 `warning` 时套 `Warning`）；
 * `Ctrl/Cmd + 点击` 切换显示字段 ID（`rule.field`），用于快速复制字段名。
 * React 差异：`@click.capture` → `onClickCapture`。
 */
import { useState } from 'react';

import Warning from './Warning';

export interface FormLabelProps {
  rule: any;
  onClick?: (e: any) => void;
}

export function FormLabel(props: FormLabelProps) {
  const [showField, setShowField] = useState(false);
  const rule = props.rule || {};

  const handleClick = (e: any) => {
    if (e.ctrlKey || e.metaKey) {
      e.stopPropagation();
      e.preventDefault();
      setShowField((v) => !v);
    }
  };

  return (
    <span onClickCapture={handleClick} onClick={props.onClick}>
      {showField ? (
        rule.field
      ) : rule.warning ? (
        <Warning tooltip={rule.warning}>{rule.title}</Warning>
      ) : (
        rule.title
      )}
    </span>
  );
}

FormLabel.displayName = 'FormLabel';

export default FormLabel;
