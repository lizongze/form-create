/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/FnEditor.vue`。
 *
 * 函数体编辑器：头部打印 `function name(args) {`（参数带说明 Popover / 表格），中间是编辑区，尾部 `}`。
 * `save()` 用 `new Function('return function (' + argStr + '){\n' + str + '\n}')` 校验并生成函数；
 * 输出形态三种（与上游一致）：
 * - `body` 且 `fnx`：`$FNX:` + 源码（快捷方式，由核心 `parseFn` 解析）；
 * - `body`：源码；
 * - 否则：`[[FORM-CREATE-PREFIX-…-FORM-CREATE-SUFFIX]]` 包裹的 `fn.toString()`。
 *
 * **与上游的差异**：CodeMirror（含 JS 语法高亮、自动补全、hint 防抖）换成 antd `Input.TextArea`；
 * 参数说明、函数校验、输出格式、`tidyValue`（`__json`/`$FNX:`/函数反解）全部保留。
 */
import { Button, Input, Popover, Table } from 'antd';
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import type { ReactNode } from 'react';

import { toJSON } from '../utils';
import errorMessage from '../utils/message';
import { emitFieldValue, fieldValue, useDesignerT } from '../designerState';

export const FN_PREFIX = '[[FORM-CREATE-PREFIX-';
export const FN_SUFFIX = '-FORM-CREATE-SUFFIX]]';

export interface FnArg {
  name: string;
  type?: string;
  info?: string;
  columns?: any[];
}

export interface FnEditorProps {
  value?: any;
  modelValue?: any;
  name?: string;
  args?: Array<string | FnArg>;
  body?: boolean;
  button?: boolean;
  fnx?: boolean;
  placeholder?: string;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
  [key: string]: any;
}

export interface FnEditorRef {
  save: () => boolean;
  getValue: () => string;
}

function trimString(input: string): string {
  const firstIndex = input.indexOf('{');
  const lastIndex = input.lastIndexOf('}');
  if (firstIndex === -1 || lastIndex === -1 || firstIndex >= lastIndex) {
    return input;
  }
  return input.slice(firstIndex + 1, lastIndex).replace(/^\n+|\n+$/g, '');
}

export function fnTidyValue(props: FnEditorProps): string {
  let value: any = fieldValue(props, '') || '';
  if (value && value.__json) {
    value = value.__json;
  }
  if (props.fnx && typeof value === 'string' && value.indexOf('$FNX:') === 0) {
    value = value.slice(5);
  }
  if (typeof value === 'function') {
    value = trimString(toJSON(value)).trim();
  } else if (!props.body) {
    value = trimString(value).trim();
  }
  return value;
}

export function fnArgList(args?: Array<string | FnArg>): FnArg[] {
  return (args || []).map((arg) => (typeof arg === 'string' ? { name: arg, type: 'string' } : arg));
}

export const FnEditor = forwardRef<FnEditorRef, FnEditorProps>(function FnEditor(props, ref) {
  const t = useDesignerT();
  const [text, setText] = useState(() => fnTidyValue(props));
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setText(fnTidyValue(props));
  }, [JSON.stringify(fieldValue(props, ''))]);

  const argList = fnArgList(props.args);
  const argStr = argList.map((arg) => arg.name).join(', ');

  const columns = [
    { title: t('props.field'), dataIndex: 'label', width: '120px' },
    { title: t('event.info'), dataIndex: 'info' },
    { title: t('event.type'), dataIndex: 'type', width: '80px' },
  ];

  const save = (): boolean => {
    const str = text || '';
    let fn: any = '';
    if (str.trim() !== '') {
      try {
        fn = new Function('return function (' + argStr + '){\n' + str + '\n}')();
      } catch (e) {
        console.error(e);
        errorMessage(t('struct.errorMsg'));
        return false;
      }
      if (props.body) {
        fn = (props.fnx ? '$FNX:' : '') + str;
      } else {
        fn = FN_PREFIX + fn + FN_SUFFIX;
      }
    }
    emitFieldValue(props, fn);
    setDirty(false);
    return true;
  };

  useImperativeHandle(ref, () => ({ save, getValue: () => text }));

  const argNode = (item: FnArg, idx: number): ReactNode => {
    if (item.type === 'string') {
      return (
        <span key={item.name + idx}>
          <span>{item.name}</span>{' '}
        </span>
      );
    }
    return (
      <Popover
        key={item.name + idx}
        trigger="click"
        title={item.name}
        content={
          <div>
            {item.info ? <div className="_fd-fn-info" dangerouslySetInnerHTML={{ __html: item.info }} /> : null}
            {item.columns ? (
              <Table
                dataSource={item.columns}
                columns={columns}
                size="small"
                bordered
                pagination={false}
                style={{ width: '400px' }}
                rowKey={(_r: any, i?: number) => String(i)}
              />
            ) : null}
          </div>
        }
      >
        <span className="_fd-fn-arg">
          {item.name}
          <i className="fc-icon icon-question" />
        </span>
      </Popover>
    );
  };

  return (
    <div className="_fd-fn">
      <div className="_fd-fn-tip">
        <div className="_fd-fn-ind" />
        <div className="cm-keyword">
          <span>
            function {props.name}(
            {argList.map((item, idx) => (
              <span key={item.name + idx}>
                {idx > 0 ? ', ' : ''}
                {argNode(item, idx)}
              </span>
            ))}
            ) {'{'}
          </span>
        </div>
      </div>
      <Input.TextArea
        className="_fd-fn-editor"
        value={text}
        placeholder={props.placeholder}
        onChange={(e) => {
          setText(e.target.value);
          setDirty(true);
        }}
        autoSize={{ minRows: 12, maxRows: 24 }}
        spellCheck={false}
      />
      <div className="_fd-fn-tip">
        <div className="_fd-fn-ind" />
        <div className="cm-keyword">{'}'}</div>
      </div>
      {props.button && dirty ? (
        <Button type="primary" size="small" onClick={() => save()}>
          {t('props.save')}
        </Button>
      ) : null}
    </div>
  );
});

FnEditor.displayName = 'FnEditor';

export default FnEditor;
