/**
 * 移植自 `@form-create/component-antdv-frame` v3.3.6 `src/component.tsx`（上游 `component.jsx`，348 行）。
 *
 * `fcFrame`：iframe 取数控件。支持 `input`（只读输入框 + 弹窗选择）、`image`（缩略图列表）、`file`（文件列表）。
 * 关键行为逐条保留：
 * - `maxLength` 限制条数（0 = 不限；1 = 单值），`input()` 按 `maxLength===1` 决定回传标量还是数组；
 * - `allowRemove` / `handleIcon` 控制悬浮图标（预览、删除），`onBeforeRemove === false` 时阻止删除；
 * - iframe 内注入 `form_create_helper`（`api/close/set/get/onOk/onClose`），`valid(field)` 校验字段名；
 * - 弹窗底部按钮 `okBtn/closeBtn/footer` 与文案兜底；
 * - `fc:closeModal:<name|field>` 总线事件在挂载时注册、卸载时注销。
 *
 * React 差异：`this.$emit('update:modelValue', v)` 在 Vue 里同时通知父级监听器；React 没有 emit，
 * 这里两条通道都走：先 `props.onUpdateValue(v)`（form-create 模型，触发 change 链路），
 * 再 `props.onChange(v)`（antd Form.Item 注入的触发器，维护 store 与校验状态）。
 */
import { Button, Input, Modal } from 'antd';
import {
  CloseCircleOutlined,
  DeleteOutlined,
  EyeOutlined,
  FileOutlined,
  FolderOutlined,
} from '@ant-design/icons';
import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';

import { Mitt, toArray } from '../../utils';
import '../styles/frame.css';

const ICONS: Record<string, any> = {
  FolderOutlined,
  EyeOutlined,
  FileOutlined,
  DeleteOutlined,
  CloseCircleOutlined,
};

function iconOf(name: any): any {
  if (!name) return FolderOutlined;
  if (typeof name !== 'string') return name;
  return ICONS[name] || FolderOutlined;
}

function emitValue(props: any, value: any): void {
  // 先写 form-create 模型（触发 change 链路），再通知 antd Form.Item 的触发器（store + 校验）
  if (typeof props.onUpdateValue === 'function') {
    props.onUpdateValue(value);
  }
  if (typeof props.onChange === 'function') {
    props.onChange(value);
  }
}

export const FcFrame = forwardRef(function FcFrame(props: any, ref: any) {
  const {
    type = 'input',
    field,
    helper = true,
    disabled = false,
    src,
    icon = 'FolderOutlined',
    width = 500,
    height = '370px',
    maxLength = 0,
    okBtnText = '',
    closeBtnText = '',
    modalTitle,
    handleIcon,
    title,
    allowRemove = true,
    onOpen,
    onOk,
    onCancel,
    onLoad,
    onBeforeRemove,
    onRemove,
    onHandle,
    modal = {},
    srcKey,
    previewMask,
    footer = true,
    reload = true,
    closeBtn = true,
    okBtn = true,
    formCreateInject,
  } = props;

  const [fileList, setFileList] = useState<any[]>(() => toArray(props.value));
  const [previewVisible, setPreviewVisible] = useState(false);
  const [frameVisible, setFrameVisible] = useState(false);
  const [previewImage, setPreviewImage] = useState('');
  const busRef = useRef<any>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  if (!busRef.current) busRef.current = Mitt();

  const valueKey = JSON.stringify(props.value || []);
  useEffect(() => {
    setFileList(toArray(props.value));
  }, [valueKey]);

  const close = () => closeModal(true);

  const closeModal = (isClose?: boolean) => {
    const bus = busRef.current;
    bus.$emit(isClose ? '$close' : '$ok');
    if (reload) {
      bus.$off('$ok');
      bus.$off('$close');
    }
    setFrameVisible(false);
  };

  const showModal = () => {
    if (disabled || (onOpen && false === onOpen())) return;
    setFrameVisible(true);
  };

  const input = () => {
    const n = fileList;
    const val = maxLength === 1 ? n[0] || '' : n;
    emitValue(props, val);
  };

  const handleCancel = () => setPreviewVisible(false);

  const getSrc = (srcVal: any) => (!srcKey ? srcVal : srcVal && srcVal[srcKey]);

  const valid = (f?: string) => {
    const target = (formCreateInject && formCreateInject.field) || field;
    if (target && f !== target) {
      throw new Error('[frame]无效的字段值');
    }
  };

  const handleClick = (srcVal: any) => {
    if (onHandle) return onHandle(srcVal);
    setPreviewImage(getSrc(srcVal));
    setPreviewVisible(true);
    return undefined;
  };

  const removeAt = (srcVal: any) => {
    const next = fileList.slice();
    const idx = next.indexOf(srcVal);
    if (idx > -1) next.splice(idx, 1);
    setFileList(next);
    emitValue(props, maxLength === 1 ? next[0] || '' : next);
  };

  const handleRemove = (srcVal: any) => {
    if (disabled) return;
    if (onBeforeRemove && false === onBeforeRemove(srcVal)) return;
    removeAt(srcVal);
    onRemove && onRemove(srcVal);
  };

  const frameLoad = (iframe: any) => {
    onLoad && onLoad(iframe);
    try {
      if (helper === true) {
        iframe['form_create_helper'] = {
          api: formCreateInject && formCreateInject.api,
          close: (f?: string) => {
            valid(f);
            closeModal();
          },
          set: (f: string, value: any) => {
            valid(f);
            if (!disabled) emitValue(props, value);
          },
          get: (f?: string) => {
            valid(f);
            return props.value;
          },
          onOk: (fn: any) => busRef.current.$on('$ok', fn),
          onClose: (fn: any) => busRef.current.$on('$close', fn),
        };
      }
    } catch (e) {
      console.error(e);
    }
  };

  const onFrameLoad = (e: any) => frameLoad(e.target.contentWindow || {});

  // 挂载/卸载时与 fapi 的事件总线联动
  useEffect(() => {
    const inject = formCreateInject || {};
    const api = inject.api;
    if (!api || !api.on) return undefined;
    const closeFn = () => close();
    inject.name && api.on('fc:closeModal:' + inject.name, closeFn);
    inject.field && api.on('fc:closeModal:' + inject.field, closeFn);
    return () => {
      inject.name && api.off('fc:closeModal:' + inject.name, closeFn);
      inject.field && api.off('fc:closeModal:' + inject.field, closeFn);
    };
  }, []);

  useEffect(() => {
    if (typeof ref === 'function') ref(iframeRef.current || null);
  }, []);

  const Type = useMemo(() => iconOf(icon), [icon]);

  const makeIcons = (val: any, index: number) => {
    if (!(handleIcon !== false || allowRemove === true)) return undefined;
    const icons: any[] = [];
    if ((type !== 'file' && handleIcon !== false) || (type === 'file' && handleIcon)) {
      const HandleType = iconOf(handleIcon === true || handleIcon === undefined ? 'EyeOutlined' : handleIcon);
      icons.push(
        <HandleType className="_fc-frame-icon" onClick={() => handleClick(val)} key={'5' + index} />,
      );
    }
    if (allowRemove) {
      icons.push(
        <DeleteOutlined className="_fc-frame-icon" onClick={() => handleRemove(val)} key={'6' + index} />,
      );
    }
    return (
      <div className="_fc-upload-cover" key={4}>
        {icons}
      </div>
    );
  };

  const makeInput = () => {
    return (
      <Input
        key={1}
        readOnly
        value={fileList.map((v) => getSrc(v)).toString()}
        suffix={
          <>
            <Type className="_fc-frame-icon" onClick={showModal} />
            {fileList.length && !disabled ? (
              <CloseCircleOutlined
                className="_fc-frame-icon"
                onClick={() => {
                  setFileList([]);
                  emitValue(props, maxLength === 1 ? '' : []);
                }}
              />
            ) : null}
          </>
        }
      />
    );
  };

  const makeBtn = () => (
    <div className="_fc-upload-btn" onClick={() => showModal()} key={7}>
      <Type className="_fc-frame-icon" />
    </div>
  );

  const makeGroup = (children: any[]) => {
    if (!maxLength || fileList.length < maxLength) children.push(makeBtn());
    return <div key={2}>{children}</div>;
  };

  const makeFiles = () =>
    makeGroup(
      fileList.map((srcVal, index) => (
        <div className="_fc-files" key={'3' + index}>
          <FileOutlined className="_fc-frame-icon" onClick={() => handleClick(srcVal)} />
          {makeIcons(srcVal, index)}
        </div>
      )),
    );

  const makeImages = () =>
    makeGroup(
      fileList.map((srcVal, index) => (
        <div className="_fc-files" key={'4' + index}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <img src={getSrc(srcVal)} />
          {makeIcons(srcVal, index)}
        </div>
      )),
    );

  const makeFooter = () => {
    const node: any[] = [];
    if (!footer) return node;
    if (closeBtn) {
      node.push(
        <Button
          key="close"
          onClick={() => {
            if (onCancel && false === onCancel()) return;
            closeModal(true);
          }}
        >
          {closeBtnText || (formCreateInject && formCreateInject.t && formCreateInject.t('close')) || '关闭'}
        </Button>,
      );
    }
    if (okBtn) {
      node.push(
        <Button
          key="ok"
          type="primary"
          onClick={() => {
            if (onOk && false === onOk()) return;
            closeModal();
          }}
        >
          {okBtnText || (formCreateInject && formCreateInject.t && formCreateInject.t('ok')) || '确定'}
        </Button>,
      );
    }
    return node;
  };

  const node = type === 'input' ? makeInput() : type === 'image' ? makeImages() : makeFiles();

  return (
    <div className={['_fc-frame', disabled ? '_fc-disabled' : ''].filter(Boolean).join(' ')}>
      {node}
      <Modal
        open={previewVisible}
        mask={previewMask}
        title={modalTitle}
        onCancel={handleCancel}
        footer={null}
      >
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <img style={{ width: '100%' }} src={previewImage} />
      </Modal>
      <Modal
        {...{ width, title, ...modal }}
        open={frameVisible}
        onCancel={() => closeModal(true)}
        footer={makeFooter()}
      >
        {frameVisible || !reload ? (
          <iframe
            ref={iframeRef}
            src={src}
            frameBorder="0"
            onLoad={onFrameLoad}
            style={{ height, border: '0 none', width: '100%' }}
          />
        ) : null}
      </Modal>
    </div>
  );
});

FcFrame.displayName = 'fcFrame';

export default FcFrame;
