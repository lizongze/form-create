/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/PropsInput.vue`。
 *
 * "自定义属性"入口：只编辑当前规则 `props` 里**由属性面板产生过的键**（`_fc_store.props_keys`），
 * 编辑时删除已不存在的键、把新键写回 `props` 并更新 `props_keys`。
 *
 * 上游靠 `_fc_store` 记录"哪些键属于面板生成"，避免把用户手写的 props 一起暴露出来；
 * React 侧同样直接改 `activeRule`（设计器状态是可变对象），改完 `forceRender`。
 */
import { useState } from 'react';

import Struct from './Struct';
import { extend } from '../../utils';
import { useDesigner } from '../designerState';

export interface PropsInputProps {
  [key: string]: any;
}

export function PropsInput(_props: PropsInputProps) {
  const designer = useDesigner();
  const t = designer.t;
  const activeRule = designer.activeRule;
  const [, forceRender] = useState(0);

  const propsKeys: string[] = (activeRule && activeRule._fc_store && activeRule._fc_store.props_keys) || [];
  const propsValue: Record<string, any> = {};
  propsKeys.forEach((k) => {
    if (activeRule && activeRule.props && activeRule.props[k] != null) {
      propsValue[k] = activeRule.props[k];
    }
  });

  const onInput = (next: Record<string, any>) => {
    if (!activeRule) return;
    if (!activeRule.props) {
      activeRule.props = {};
    }
    if (!activeRule._fc_store) {
      activeRule._fc_store = {};
    }
    Object.keys(propsValue).forEach((k) => {
      if ((next || {})[k] == null) {
        delete activeRule.props[k];
      }
    });
    extend(activeRule.props, next || {});
    const keys = Object.keys(next || {});
    if (keys.length) {
      activeRule._fc_store.props_keys = keys;
    } else {
      delete activeRule._fc_store.props_keys;
    }
    forceRender((v) => v + 1);
  };

  return (
    <Struct
      className="_fd-props-input"
      value={propsValue}
      title={t('designer.customProps')}
      onChange={onInput}
    >
      <i className="fc-icon icon-edit" />
    </Struct>
  );
}

PropsInput.displayName = 'PropsInput';

export default PropsInput;
