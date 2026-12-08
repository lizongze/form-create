/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/StructEditor.vue`。
 *
 * 内联 JS 编辑器（用于 JSON/函数类值）。上游 CodeMirror；这里换成 `Input.TextArea`，
 * `save()` 通过 ref 暴露（`useImperativeHandle`），解析/校验/回写逻辑保留。
 */
import { Input } from 'antd';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

import { toJSON } from '../utils';
import errorMessage from '../utils/message';
import { emitFieldValue, fieldValue, useDesignerT } from '../designerState';
import { designerForm } from '../utils/form';

export interface StructEditorProps {
  value?: any;
  modelValue?: any;
  format?: boolean;
  defaultValue?: any;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  validate?: (val: any) => boolean | undefined;
  [key: string]: any;
}

export interface StructEditorRef {
  save: () => boolean;
  getValue: () => string;
}

export const StructEditor = forwardRef<StructEditorRef, StructEditorProps>(function StructEditor(props, ref) {
  const t = useDesignerT();
  const current = fieldValue(props, undefined);
  const [text, setText] = useState(() => (current ? (props.format && designerForm.toJson ? designerForm.toJson(current, 2) : toJSON(current)) : ''));
  const oldValRef = useRef<string>('');

  const toJson = (val: any): string => {
    if (props.format && designerForm.toJson) {
      return designerForm.toJson(val, 2);
    }
    return toJSON(val);
  };

  useEffect(() => {
    const val = current ? toJson(current) : '';
    oldValRef.current = val;
    setText(val);
  }, [JSON.stringify(current)]);

  const save = (): boolean => {
    const str = (text || '').trim();
    let val: any;
    try {
      val = new Function('return ' + str)();
    } catch (e) {
      console.error(e);
      errorMessage(t('struct.errorMsg'));
      return false;
    }
    if (props.validate && false === props.validate(val)) {
      return false;
    }
    if (toJson(val) !== oldValRef.current) {
      emitFieldValue(props, val);
    }
    return true;
  };

  useImperativeHandle(ref, () => ({ save, getValue: () => text }));

  return (
    <div className={['_fd-struct-editor', props.className].filter(Boolean).join(' ')}>
      <Input.TextArea
        className="_fd-struct-editor-textarea"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => props.onBlur && props.onBlur()}
        onFocus={() => props.onFocus && props.onFocus()}
        autoSize={{ minRows: 12, maxRows: 30 }}
        spellCheck={false}
      />
    </div>
  );
});

StructEditor.displayName = 'StructEditor';

export default StructEditor;
