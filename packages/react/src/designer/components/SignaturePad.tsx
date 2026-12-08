/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/SignaturePad.vue`。
 *
 * 手写签名：有值显示预览图（可删除），无值显示"点击添加"；弹窗内 canvas 手写。
 *
 * **与上游的差异**：上游用 `signature_pad` 包；本仓未引入该依赖，这里实现了等价的最小画板
 * （pointer 事件绘线、`isEmpty` 判定、`toDataURL`、`clear`）。行为与调用面一致：
 * `isEmpty` 在首次落笔后为 false、`toDataURL('image/png')` 产出 PNG dataURL、
 * `beforeRemove` 可异步否决删除。
 */
import { Button, Modal } from 'antd';
import { useEffect, useRef, useState } from 'react';

import { emitFieldValue, fieldValue } from '../designerState';

export interface SignaturePadProps {
  value?: string;
  modelValue?: string;
  penColor?: string;
  disabled?: boolean;
  tip?: string;
  padTitle?: string;
  formCreateInject?: any;
  beforeRemove?: () => any;
  onChange?: (value: string) => void;
  onUpdateValue?: (value: string) => void;
  onRemove?: () => void;
}

export function SignaturePad(props: SignaturePadProps) {
  const current = fieldValue(props, '');
  const [visible, setVisible] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const inkedRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);

  const inject = props.formCreateInject || {};
  const t = inject.t || ((k: string) => k);
  const tipText = props.tip || t('signaturePadTip') || '点击添加手写签名';
  const padTitleText = props.padTitle || t('signaturePadTitle') || '请在虚线框内书写';

  const reset = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    inkedRef.current = false;
    setIsEmpty(true);
    lastRef.current = null;
  };

  useEffect(() => {
    if (visible) {
      reset();
    }
  }, [visible]);

  const pos = (e: any) => {
    const canvas = canvasRef.current as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const onDown = (e: any) => {
    (e.target as HTMLElement).setPointerCapture && (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastRef.current = pos(e);
  };

  const onMove = (e: any) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const next = pos(e);
    const last = lastRef.current || next;
    ctx.strokeStyle = props.penColor || '#000000';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    lastRef.current = next;
    if (!inkedRef.current) {
      inkedRef.current = true;
      setIsEmpty(false);
    }
  };

  const onUp = () => {
    drawingRef.current = false;
  };

  const open = () => {
    if (!props.disabled) {
      setVisible(true);
    }
  };

  const clear = () => {
    reset();
  };

  const submit = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const res = canvas.toDataURL('image/png');
    emitFieldValue(props, res);
    setVisible(false);
  };

  const remove = async () => {
    if (props.disabled) return;
    if (props.beforeRemove) {
      const result = await props.beforeRemove();
      if (result === false) {
        return;
      }
    }
    emitFieldValue(props, '');
    props.onRemove && props.onRemove();
  };

  return (
    <div className={'_fc-signature' + (props.disabled ? ' disabled' : '')}>
      {current ? (
        <div className="_fc-signature-preview">
          {!props.disabled ? (
            <i className="fc-icon icon-delete2" onClick={remove} />
          ) : null}
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <img src={current} alt="signature" />
        </div>
      ) : (
        <div className="_fc-signature-btn" onClick={open}>
          <i className="fc-icon icon-edit2" /> {tipText}
        </div>
      )}
      <Modal
        className="_fc-signature-dialog"
        title={padTitleText}
        open={visible}
        centered
        mask={{ closable: false }}
        destroyOnHidden
        width="640px"
        onCancel={() => setVisible(false)}
        footer={
          <div>
            <Button onClick={clear}>{t('reset') || '重置'}</Button>
            <Button type="primary" disabled={isEmpty} onClick={submit}>
              {t('ok') || '确定'}
            </Button>
          </div>
        }
      >
        <canvas
          ref={canvasRef}
          className="_fc-signature-pad"
          width="600"
          height="270"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
        />
      </Modal>
    </div>
  );
}

SignaturePad.displayName = 'SignaturePad';

export default SignaturePad;
