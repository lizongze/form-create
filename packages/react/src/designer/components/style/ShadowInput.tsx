/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/ShadowInput.vue`。
 *
 * 阴影输入：文本框 + 预设下拉（classic/flat/solid）+ 展开的 `ShadowContent` 可视化编辑。
 */
import { Dropdown, Input } from 'antd';
import { useEffect, useState } from 'react';

import ConfigItem from './ConfigItem';
import ShadowContent from './ShadowContent';
import { emitFieldValue, fieldValue, useDesignerT } from '../../designerState';

export interface ShadowInputProps {
  value?: string;
  modelValue?: string;
  onChange?: (value: string) => void;
  onUpdateValue?: (value: string) => void;
}

export const SHADOW_PRESETS = [
  { key: 'classic', value: '3px 5px 7px 2px #CBCBCB' },
  { key: 'flat', value: '4px 4px 3px -2px #E7E5E5' },
  { key: 'solid', value: '1px 2px 4px 2px #979797' },
];

export function ShadowInput(props: ShadowInputProps) {
  const t = useDesignerT();
  const current = fieldValue(props, '');
  const [value, setValue] = useState<string>(current || '');

  useEffect(() => {
    setValue(current || '');
  }, [current]);

  const changeValue = (val: string) => {
    setValue(val);
    emitFieldValue(props, val);
  };

  return (
    <div className="_fd-shadow-input">
      <ConfigItem
        label={t('style.shadow.name')}
        append={
          <ShadowContent value={value} onChange={changeValue} />
        }
      >
        <Input
          className="_fd-si-input"
          allowClear
          value={value}
          onChange={(e) => changeValue(e.target.value)}
          onPressEnter={() => changeValue(value)}
          suffix={
            <Dropdown
              menu={{
                items: SHADOW_PRESETS.map((item) => ({
                  key: item.key,
                  label: t('style.shadow.' + item.key),
                  onClick: () => changeValue(item.value),
                })),
              }}
            >
              <i className="fc-icon icon-setting" style={{ cursor: 'pointer' }} />
            </Dropdown>
          }
        />
      </ConfigItem>
    </div>
  );
}

ShadowInput.displayName = 'ShadowInput';

export default ShadowInput;
