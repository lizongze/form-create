/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/HtmlEditor.vue`。
 *
 * HTML 编辑器弹窗：`open()` 打开，确认前用 `DOMParser` 做一次 HTML 校验，失败提示、成功才回写。
 *
 * **与上游的唯一差异**：上游用 CodeMirror（`codemirror/lib/codemirror` + xml 模式 + lint）做编辑区；
 * 本仓未引入 codemirror，这里用 antd `Input.TextArea` 代替（等宽字体），校验与回写逻辑逐行保留。
 * 若后续 L3 需要语法高亮，再按计划补 codemirror 依赖即可，组件接口（`open()`/`value`/`onUpdateValue`）不变。
 */
import { Button, Input, Modal } from 'antd';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

import errorMessage from '../utils/message';
import { emitFieldValue, fieldValue, useDesignerT } from '../designerState';

export interface HtmlEditorProps {
  value?: string;
  modelValue?: string;
  title?: string;
  defaultValue?: any;
  children?: any;
  className?: string;
  onChange?: (value: string) => void;
  onUpdateValue?: (value: string) => void;
  [key: string]: any;
}

export interface HtmlEditorRef {
  open: () => void;
}

export const HtmlEditor = forwardRef<HtmlEditorRef, HtmlEditorProps>(function HtmlEditor(props, ref) {
  const t = useDesignerT();
  const current = fieldValue(props, '');
  const [visible, setVisible] = useState(false);
  const [text, setText] = useState(current == null ? '' : String(current));
  const oldValRef = useRef<any>(null);

  useEffect(() => {
    setText(current == null ? '' : String(current));
  }, [JSON.stringify(current)]);

  const open = () => setVisible(true);

  useImperativeHandle(ref, () => ({ open }));

  const validateXML = (xmlString: string): string => {
    if (typeof DOMParser === 'undefined') {
      return '';
    }
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlString, 'text/html');
    const parseErrors = xmlDoc.getElementsByTagName('parsererror');
    if (parseErrors.length > 0) {
      return (parseErrors[0] as any).innerText.split('\n')[0] ?? '';
    }
    return '';
  };

  const onOk = () => {
    if (validateXML(text)) {
      errorMessage(t('struct.errorMsg'));
      return;
    }
    setVisible(false);
    if (text !== oldValRef.current) {
      emitFieldValue(props, text);
    }
  };

  return (
    <div className={['_fd-html-editor', props.className].filter(Boolean).join(' ')}>
      <div
        className="_fd-html-editor-trigger"
        onClick={(e) => {
          e.stopPropagation();
          oldValRef.current = current;
          open();
        }}
      >
        {props.children !== undefined ? (
          props.children
        ) : (
          <Button className="_fd-plain-button" type="primary" size="small" ghost>
            {props.title || t('struct.title')}
          </Button>
        )}
      </div>
      <Modal
        className="_fd-html-editor-con"
        title={props.title || t('struct.title')}
        open={visible}
        centered
        mask={{ closable: false }}
        destroyOnHidden
        width="800px"
        onCancel={() => setVisible(false)}
        footer={
          <div>
            <Button size="middle" onClick={() => setVisible(false)}>
              {t('props.cancel')}
            </Button>
            <Button type="primary" size="middle" onClick={onOk}>
              {t('props.ok')}
            </Button>
          </div>
        }
      >
        {visible ? (
          <Input.TextArea
            className="_fd-html-editor-textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoSize={{ minRows: 18, maxRows: 24 }}
            spellCheck={false}
          />
        ) : null}
      </Modal>
    </div>
  );
});

HtmlEditor.displayName = 'HtmlEditor';

export default HtmlEditor;
