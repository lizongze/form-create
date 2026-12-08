/**
 * 移植自 `@form-create/component-antdv-upload` v3.3.6 `src/component.tsx`（上游 `component.jsx`，129 行）。
 *
 * `fcUpload`：把 antd `Upload` 的 `fileList` 与 form-create 的"值数组"互转。
 * - `formCreateParser.toFormValue/toValue`：表单值 ↔ 规则值（`limit===1` 时取首项，与上游一致）；
 * - `customRequest` 缺省走 `formCreateInject.api.fetch(option)`（核心的 fetch 通道）；
 * - 上游 `fc.el` 事件在 React 由渲染层的 `ref` 回调承担（`mounted` 时已经拿到 DOM/实例）。
 *
 * React 差异：antd 6 的 `Upload` 用 `fileList` 受控；这里同时兼容两种来源——
 * Form.Item 经 `getValueProps` 注入的 `fileList` 优先，其次才是 `props.value`。
 * 变更时同时通知 antd（`props.onChange`）与 form-create 模型（`props.onUpdateValue`）。
 */
import { Button, Upload as AntUpload, Modal } from 'antd';
import { PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';

import { toArray } from '../../utils';

export interface FcUploadFile {
  url?: string;
  name?: string;
  status?: string;
  uid?: number;
  is_string?: boolean;
  value?: any;
  file?: any;
  [key: string]: any;
}

export function getFileName(file: any): string {
  return ('' + file).split('/').pop() as string;
}

export function parseFile(file: any, uid: number): FcUploadFile {
  if (typeof file === 'object') {
    return file;
  }
  return {
    url: file,
    is_string: true,
    name: getFileName(file),
    status: 'done',
    uid: -1 * (uid + 1),
  };
}

export function parseUpload(file: FcUploadFile): FcUploadFile {
  return { ...file, file, value: file };
}

export function uploadValueOf(list: FcUploadFile[]): any[] {
  return list.map((v) => (v.is_string ? v.url : v.value || v.url));
}

function emitValue(props: any, value: any): void {
  if (typeof props.onUpdateValue === 'function') {
    props.onUpdateValue(value);
  }
}

export const FcUpload = forwardRef(function FcUpload(props: any, ref: any) {
  const {
    limit = 0,
    listType,
    uploadText,
    modalTitle,
    customRequest,
    previewMask,
    formCreateInject,
    // antd Upload 的请求相关 props：不传下去的话 rc-upload 组出来的 customRequest option 里没有
    // action（上传地址），核心 fetch 通道就会 POST 到空地址 —— 面板里配「上传的地址」等于没配。
    action,
    method,
    headers,
    data,
    withCredentials,
    accept,
    multiple,
    name,
    beforeUpload,
    disabled,
  } = props;
  const initial = props.fileList || toArray(props.value);
  const [uploadList, setUploadList] = useState<FcUploadFile[]>(() =>
    toArray(initial).map(parseFile).map(parseUpload),
  );
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewImage, setPreviewImage] = useState('');
  const uploadRef = useRef<any>(null);

  const valueKey = JSON.stringify(props.fileList || props.value || []);
  useEffect(() => {
    if (props.fileList) {
      setUploadList(toArray(props.fileList).map(parseFile).map(parseUpload));
    } else {
      setUploadList(toArray(props.value).map(parseFile).map(parseUpload));
    }
  }, [valueKey]);

  useEffect(() => {
    if (typeof ref === 'function') {
      ref(uploadRef.current);
    } else if (ref) {
      ref.current = uploadRef.current;
    }
  }, []);

  const handlePreview = (file: any) => {
    if (props.onPreview) {
      props.onPreview(file);
    } else {
      setPreviewImage(file.url || file.thumbUrl);
      setPreviewVisible(true);
    }
  };

  const handleChange = (info: any) => {
    const { file, fileList } = info;
    if (typeof props.onChange === 'function') {
      props.onChange(info);
    }
    setUploadList(fileList);
    if (file.status === 'done') {
      props.onSuccess && props.onSuccess(file, fileList);
      emitValue(props, uploadValueOf(fileList));
    } else if (file.status === 'removed') {
      const next = fileList.filter((v: any) => v.file !== file);
      setUploadList(next);
      emitValue(props, uploadValueOf(next));
    }
  };

  const doCustomRequest = (option: any) => {
    if (customRequest) {
      return customRequest(option);
    }
    option.source = 'upload';
    formCreateInject && formCreateInject.api && formCreateInject.api.fetch
      ? formCreateInject.api.fetch(option)
      : undefined;
    return undefined;
  };

  const isShow = !limit || limit > uploadList.length;
  const t = (formCreateInject && formCreateInject.t) || (() => '');
  const icon = useMemo(
    () => <PlusOutlined style={{ fontSize: 16, width: 16 }} />,
    [],
  );

  return (
    <div className="_fc-upload">
      <AntUpload
        ref={uploadRef}
        action={action}
        method={method || 'post'}
        headers={headers}
        data={data}
        withCredentials={withCredentials}
        accept={accept}
        multiple={multiple}
        name={name || 'file'}
        beforeUpload={beforeUpload}
        disabled={disabled}
        maxCount={limit}
        listType={listType || 'picture-card'}
        fileList={uploadList as any}
        onPreview={handlePreview}
        onChange={handleChange}
        customRequest={doCustomRequest as any}
      >
        {isShow
          ? props.children ||
            (['text', 'picture'].indexOf(listType) === -1 ? (
              icon
            ) : (
              <Button>
                <UploadOutlined />
                {t('clickToUpload') || uploadText || '点击上传'}
              </Button>
            ))
          : null}
      </AntUpload>
      <Modal
        open={previewVisible}
        mask={previewMask}
        title={modalTitle}
        onCancel={() => setPreviewVisible(false)}
        footer={null}
      >
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <img style={{ width: '100%' }} src={previewImage} />
      </Modal>
    </div>
  );
});

FcUpload.displayName = 'fcUpload';

/** 上游组件的 `formCreateParser`（组件与解析器的组合方式保持一致） */
export const uploadParser = {
  toFormValue(value: any) {
    return toArray(value);
  },
  toValue(formValue: any, ctx: any) {
    return ctx.prop.props.limit === 1 ? formValue[0] || '' : formValue;
  },
};

(FcUpload as any).formCreateParser = uploadParser;

export default FcUpload;
