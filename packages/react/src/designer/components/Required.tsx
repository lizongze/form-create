/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/Required.vue`。
 *
 * "是否必填"复合控件：开关 + 自定义必填文案（`LanguageInput`）。
 * 值语义（与上游一致）：关闭 → `false`；开启且无文案 → `true`；开启且填了文案 → 文案字符串。
 * 上游用 `<a-form-item-rest>` 包住内部控件，避免 antd-vue 的表单项上下文重复注入；React 侧内部控件
 * 不是 Form.Item 的字段（值统一由 `Required` 自己 emit），因此不需要等价包裹。
 */
import { Input, Switch } from 'antd';
import { useEffect, useState } from 'react';

import LanguageInput from './LanguageInput';
import { emitFieldValue, fieldValue, useDesignerT } from '../designerState';

export interface RequiredProps {
  value?: string | boolean;
  modelValue?: string | boolean;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
}

export function Required(props: RequiredProps) {
  const t = useDesignerT();
  const current = fieldValue(props, undefined);
  const initRequired = current === undefined ? false : typeof current === 'string' ? true : !!current;
  const [required, setRequired] = useState<boolean>(initRequired);
  const [requiredMsg, setRequiredMsg] = useState<string>(typeof current === 'string' ? current : '');

  useEffect(() => {
    const val = fieldValue(props, undefined);
    const flag = typeof val === 'string';
    setRequired(val === undefined ? false : flag ? true : !!val);
    setRequiredMsg(flag ? (val as string) : '');
  }, [JSON.stringify(fieldValue(props, undefined))]);

  const update = (nextRequired: boolean, nextMsg: string) => {
    emitFieldValue(props, nextRequired === false ? false : nextMsg || true);
  };

  return (
    <div className="_fd-required">
      <Switch
        checked={required}
        onChange={(checked) => {
          setRequired(checked);
          update(checked, requiredMsg);
        }}
      />
      {required ? (
        <LanguageInput
          value={requiredMsg}
          placeholder={t('validate.requiredPlaceholder')}
          onChange={(msg: string) => {
            setRequiredMsg(msg);
            update(true, msg);
          }}
        />
      ) : null}
    </div>
  );
}

Required.displayName = 'Required';

export default Required;
