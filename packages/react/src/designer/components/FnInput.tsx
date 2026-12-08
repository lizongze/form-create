/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/FnInput.vue`。
 *
 * 函数值输入按钮：Badge（有值显示橙点）+ 弹窗 + `FnEditor`；确认时先 `editor.save()`，成功才回写。
 *
 * React 差异：`v-model="value"` → 内部 state + `emitFieldValue`；`$refs.editor.save()` →
 * `FnEditorRef`，并用 `getValue()` 取回保存后的源码，避免受控 state 的时序问题。
 */
import { Badge, Button, Modal } from 'antd';
import { useEffect, useRef, useState } from 'react';

import FnEditor from './FnEditor';
import type { FnEditorRef } from './FnEditor';
import { emitFieldValue, fieldValue, useDesignerT } from '../designerState';

export interface FnInputProps {
  value?: any;
  modelValue?: any;
  name?: string;
  args?: any[];
  title?: string;
  body?: boolean;
  fnx?: boolean;
  placeholder?: string;
  defaultValue?: any;
  validate?: (val: any) => boolean | undefined;
  children?: any;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
}

export function FnInput(props: FnInputProps) {
  const t = useDesignerT();
  const raw = fieldValue(props, '');
  // 核心 loadFn 会把 `$FNX:` 字符串编译成函数（带 __json 原件）。直接 useState(fn) 会被 React
  // 当成惰性初始化器执行，把函数体跑一遍（历史 bug：上传组件的属性面板整块渲染失败）。
  const current: any = typeof raw === 'function' ? (raw as any).__json || '' : raw;
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState<any>(() => current);
  const editorRef = useRef<FnEditorRef>(null);

  useEffect(() => {
    setValue(current);
  }, [JSON.stringify(current)]);

  const configured = !!current;

  const onOk = () => {
    if (editorRef.current && editorRef.current.save()) {
      emitFieldValue(props, editorRef.current.getValue());
      setVisible(false);
    }
  };

  return (
    <div className="_fd-fn-input">
      <Badge color="orange" dot={configured}>
        <Button className="_fd-plain-button" type="primary" size="small" ghost onClick={() => setVisible(true)}>
          {props.children !== undefined ? props.children : t('event.title')}
        </Button>
      </Badge>
      <Modal
        className="_fd-fn-input-dialog _fd-config-dialog"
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
          <FnEditor
            ref={editorRef}
            value={value}
            name={props.name}
            args={props.args}
            body={props.body}
            fnx={props.fnx}
            placeholder={props.placeholder}
            onChange={(v: any) => setValue(v)}
          />
        ) : null}
      </Modal>
    </div>
  );
}

FnInput.displayName = 'FnInput';

export default FnInput;
