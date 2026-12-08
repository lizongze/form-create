/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/JsonPreview.vue`。
 *
 * JSON 预览：两个页签（`designer.json` 规则 / `designer.form` 表单配置）+ 编辑器 + 下载。
 * - 切页签时重新取 `designer.setupState.getRule()/getOptions()`；
 * - 编辑失焦时若 `StructEditor.save()` 成功且内容变化，回写 `setRule`/`setOptions`；
 * - 下载把 `{rule, options}` 序列化成 `fc-json-<时间戳>.json`。
 */
import { Layout, Tooltip } from 'antd';
import { useEffect, useRef, useState } from 'react';

import StructEditor from './StructEditor';
import type { StructEditorRef } from './StructEditor';
import { useDesigner, useDesignerT } from '../designerState';
import { designerForm } from '../utils/form';

export interface JsonPreviewProps {
  [key: string]: any;
}

const { Header, Content } = Layout;

export function JsonPreview(_props: JsonPreviewProps) {
  const t = useDesignerT();
  const designer = useDesigner();
  const [active, setActive] = useState<'rule' | 'options'>('rule');
  const [value, setValue] = useState<any>(() =>
    designer.getRule ? designer.getRule() : designer.children || [],
  );
  const oldValueRef = useRef<string>('');
  const editorRef = useRef<StructEditorRef>(null);

  const updateValue = () => {
    if (active === 'rule') {
      setValue(designer.getRule ? designer.getRule() : designer.children || []);
    } else {
      setValue(designer.getOptions ? designer.getOptions() : designer.formOptions || {});
    }
  };

  useEffect(() => {
    updateValue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const changeKey = JSON.stringify(active === 'rule' ? designer.children : designer.formOptions);
  useEffect(() => {
    updateValue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changeKey]);

  const handleFocus = () => {
    oldValueRef.current = designerForm.toJson(value);
  };

  const handleBlur = () => {
    if (editorRef.current && editorRef.current.save()) {
      const str = designerForm.toJson(value);
      if (str !== oldValueRef.current) {
        if (active === 'rule') {
          designer.setRule && designer.setRule(value ? str : []);
        } else {
          designer.setOptions && designer.setOptions(value || {});
        }
      }
    }
  };

  const downloadJson = () => {
    if (typeof document === 'undefined') return;
    const data = {
      rule: designer.getRule ? designer.getRule() : designer.children,
      options: designer.getOptions ? designer.getOptions() : designer.formOptions,
    };
    const str = designerForm.toJson(data);
    const blob = new Blob([str], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fc-json-${Date.now()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <Layout className="_fc-json-preview">
      <Header className="_fc-l-tabs" style={{ height: 40 }}>
        <div className={'_fc-l-tab' + (active === 'rule' ? ' active' : '')} onClick={() => setActive('rule')}>
          {t('designer.json')}
        </div>
        <div
          className={'_fc-l-tab' + (active === 'options' ? ' active' : '')}
          onClick={() => setActive('options')}
        >
          {t('designer.form')}
        </div>
        <div className="_fc-json-preview-down">
          <Tooltip title={t('props.export')} placement="top">
            <i className="fc-icon icon-download" onClick={downloadJson} />
          </Tooltip>
        </div>
      </Header>
      <Content style={{ padding: 8 }}>
        <StructEditor
          ref={editorRef}
          value={value}
          format
          onChange={(v: any) => setValue(v)}
          onFocus={handleFocus}
          onBlur={handleBlur}
        />
      </Content>
    </Layout>
  );
}

JsonPreview.displayName = 'JsonPreview';

export default JsonPreview;
