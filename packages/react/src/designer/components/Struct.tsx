/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/Struct.vue`。
 *
 * 结构化值编辑按钮：点击弹窗编辑 JS/JSON，确认时用 `new Function('return ...')` 求值，
 * 再走 `validate` 校验，最后比较序列化结果决定是否回写。
 * `configured` 时右上角显示橙色小圆点（Badge dot）。
 *
 * **与上游的差异（统一处理）**：编辑器从 CodeMirror + js-beautify 换成 antd `Input.TextArea`，
 * 展示文本用核心的 `toJSON`（本身就是多行缩进格式），不再做二次 beautify；其余逻辑逐行保留。
 */
import { Badge, Button, Input, Modal } from 'antd';
import { useEffect, useRef, useState } from 'react';

import { deepCopy, is } from '../../utils';
import { deepParseFn, toJSON } from '../utils';
import errorMessage from '../utils/message';
import { emitFieldValue, fieldValue, useDesignerT } from '../designerState';

export interface StructProps {
  value?: any;
  modelValue?: any;
  title?: string;
  placeholder?: string;
  defaultValue?: any;
  validate?: (val: any) => boolean | undefined;
  text?: boolean;
  children?: any;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
  [key: string]: any;
}

export function formatStructValue(val: any, text?: boolean): string {
  if (text) {
    return val == null ? '' : String(val);
  }
  if (val == null) {
    return '';
  }
  return toJSON(deepParseFn(deepCopy(val)));
}

export function Struct(props: StructProps) {
  const t = useDesignerT();
  const current = fieldValue(props, undefined);
  const [visible, setVisible] = useState(false);
  const [text, setText] = useState('');
  const oldValRef = useRef<string>('');

  const configured = !is.empty(current) && Object.keys(current || {}).length > 0;

  const load = () => {
    const val = props.text
      ? current || props.defaultValue
      : formatStructValue(current ? deepCopy(current) : props.defaultValue);
    oldValRef.current = val == null ? '' : String(val);
    setText((val == null ? '' : String(val)) as string);
  };

  useEffect(() => {
    if (visible) {
      load();
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      load();
    }
  }, [JSON.stringify(current)]);

  const onOk = () => {
    const str = (text || '').trim();
    let val: any;
    if (props.text) {
      val = str;
    } else {
      try {
        val = new Function('return ' + str)();
      } catch (e) {
        console.error(e);
        errorMessage(t('struct.errorMsg'));
        return;
      }
    }
    if (props.validate && false === props.validate(val)) {
      errorMessage(t('struct.errorMsg'));
      return;
    }
    setVisible(false);
    if (formatStructValue(val, props.text) !== oldValRef.current) {
      emitFieldValue(props, val);
    }
  };

  return (
    <div className={['_fd-struct', props.className].filter(Boolean).join(' ')}>
      <Badge color="orange" dot={configured}>
        <div onClick={() => setVisible(true)}>
          {props.children !== undefined ? (
            props.children
          ) : (
            <Button className="_fd-plain-button" type="primary" size="small" ghost>
              {props.title || t('struct.title')}
            </Button>
          )}
        </div>
      </Badge>
      <Modal
        className="_fd-struct-dialog _fd-config-dialog"
        open={visible}
        title={props.title || t('struct.title')}
        width="800px"
        centered
        mask={{ closable: false }}
        destroyOnHidden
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
            className="_fd-struct-textarea"
            value={text}
            placeholder={props.placeholder}
            onChange={(e) => setText(e.target.value)}
            autoSize={{ minRows: 20, maxRows: 26 }}
            spellCheck={false}
          />
        ) : null}
      </Modal>
    </div>
  );
}

Struct.displayName = 'Struct';

export default Struct;
