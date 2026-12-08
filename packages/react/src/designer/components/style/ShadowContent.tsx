/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/ShadowContent.vue`。
 *
 * 阴影内容：模式（external/inset）、颜色、x/y/模糊/扩展（各自带单位）+ 一个 250×250 的拖拽取点方块。
 * 关键语义（逐行保留）：
 * - `initStyle`：从 `inset` 标记判断模式；用 `rgba` 切分颜色与数值；数值取整、单位用「去掉数字和负号」推导；
 * - 方块坐标 ↔ x/y 用 `max=24` 的线性映射，并夹在 ±max/2；
 * - `onInput`：x/y/vague/extend 都是 0 → 空串；inset 追加 ` inset`；
 * - 拖拽：mousedown 取点并标记 down，mousemove 时更新，mouseup 结束并回写。
 */
import { Form, Input, Radio, Select, Tooltip } from 'antd';
import { useEffect, useRef, useState } from 'react';

import ColorInput from './ColorInput';
import { emitFieldValue, fieldValue, useDesignerT } from '../../designerState';

export interface ShadowContentProps {
  value?: string;
  modelValue?: string;
  onChange?: (value: string) => void;
  onUpdateValue?: (value: string) => void;
}

const MAX = 24;
const BOX_SIZE = 250;
const UNITS = ['px', '%', 'rem', 'em', 'vw', 'vh'];
const OPTIONS = [
  { key: 'external', icon: 'shadow' },
  { key: 'inset', icon: 'shadow-inset' },
];

export interface ShadowForm {
  color: string;
  type: string;
  x: number;
  y: number;
  vague: number;
  extend: number;
  x_unit: string;
  y_unit: string;
  vague_unit: string;
  extend_unit: string;
}

export function parseShadow(value: string): { form: ShadowForm; position: { left: number; top: number } } {
  let model = value || '';
  const form: ShadowForm = {
    color: '',
    type: 'external',
    x: 0,
    y: 0,
    vague: 0,
    extend: 0,
    x_unit: 'px',
    y_unit: 'px',
    vague_unit: 'px',
    extend_unit: 'px',
  };
  if (model.indexOf(' inset') > -1) {
    form.type = 'inset';
    model = model.replace(' inset', '');
  }
  const shadowData = model.split('rgba');
  let color: string | undefined;
  let shadowValues: string[];
  if (shadowData.length > 1) {
    color = 'rgba' + shadowData[1].trim();
    shadowValues = shadowData[0].trim().split(' ');
  } else {
    shadowValues = shadowData[0].trim().split(' ');
    color = shadowValues.pop();
  }
  form.color = color || '#000';
  form.x = parseInt(shadowValues[0], 10) || 0;
  form.y = parseInt(shadowValues[1], 10) || 0;
  form.vague = parseInt(shadowValues[2], 10) || 0;
  form.extend = parseInt(shadowValues[3], 10) || 0;
  const getUnit = (v?: string) => (v ? v.replace(/[-\d.]/g, '') : '') || 'px';
  form.x_unit = getUnit(shadowValues[0]);
  form.y_unit = getUnit(shadowValues[1]);
  form.vague_unit = getUnit(shadowValues[2]);
  form.extend_unit = getUnit(shadowValues[3]);

  return {
    form,
    position: {
      left: BOX_SIZE / 2 + (form.x / MAX) * BOX_SIZE || 0,
      top: BOX_SIZE / 2 + (form.y / MAX) * BOX_SIZE || 0,
    },
  };
}

export function buildShadow(form: ShadowForm): string {
  const n = form;
  let value = `${n.x}${n.x_unit} ${n.y}${n.y_unit} ${n.vague}${n.vague_unit} ${n.extend}${n.extend_unit} ${n.color}`;
  if (`${n.x}${n.y}${n.vague}${n.extend}`.replace(/0/g, '') === '') {
    value = '';
  } else if (n.type === 'inset') {
    value += ' inset';
  }
  return value;
}

export function ShadowContent(props: ShadowContentProps) {
  const t = useDesignerT();
  const current = fieldValue(props, '');
  const initial = parseShadow(current);
  const [form, setForm] = useState<ShadowForm>(initial.form);
  const [position, setPosition] = useState(initial.position);
  const [down, setDown] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const next = parseShadow(fieldValue(props, ''));
    setForm(next.form);
    setPosition(next.position);
  }, [JSON.stringify(current)]);

  const onInput = (next?: ShadowForm) => {
    emitFieldValue(props, buildShadow(next || form));
  };

  const patch = (next: Partial<ShadowForm>) => {
    const merged = { ...form, ...next } as ShadowForm;
    setForm(merged);
    onInput(merged);
  };

  const applyPosition = (left: number, top: number) => {
    const nextPosition = { left, top };
    setPosition(nextPosition);
    let x = parseInt(String(((left - BOX_SIZE / 2) / BOX_SIZE) * MAX), 10);
    let y = parseInt(String(((top - BOX_SIZE / 2) / BOX_SIZE) * MAX), 10);
    const i = MAX / 2;
    x = x < 0 ? Math.max(x, i * -1) : Math.min(x, i);
    y = y < 0 ? Math.max(y, i * -1) : Math.min(y, i);
    setForm({ ...form, x, y });
  };

  const getMouseXY = (e: any) => {
    if (!boxRef.current) return;
    const box = boxRef.current.getBoundingClientRect();
    applyPosition(parseInt(String(e.clientX - box.x), 10), parseInt(String(e.clientY - box.y), 10));
  };

  const onMouseDown = (e: any) => {
    getMouseXY(e);
    setDown(true);
  };

  const onMouseMove = (e: any) => {
    if (down) {
      getMouseXY(e);
    }
  };

  const onMouseUp = () => {
    setDown(false);
    onInput();
  };

  const unitInput = (key: keyof ShadowForm, unitKey: keyof ShadowForm, label: string) => (
    <Form.Item label={label}>
      <Input
        type="number"
        value={form[key] as any}
        onChange={(e) => patch({ [key]: e.target.value } as any)}
        suffix={
          <Select
            value={form[unitKey]}
            onChange={(v) => patch({ [unitKey]: v } as any)}
            options={UNITS.map((u) => ({ value: u, label: u }))}
          />
        }
      />
    </Form.Item>
  );

  return (
    <div className="_fd-shadow-content">
      <Form size="small" layout="vertical" className="_fd-sc-form">
        <Form.Item label={t('style.shadow.mode')}>
          <Radio.Group
            size="small"
            className="_fd-sc-radio"
            value={form.type}
            onChange={(e) => patch({ type: e.target.value })}
          >
            {OPTIONS.map((item) => (
              <Tooltip title={t('style.shadow.' + item.key)} placement="top" key={item.key}>
                <Radio.Button value={item.key}>
                  <i className={'fc-icon icon-' + item.icon} />
                </Radio.Button>
              </Tooltip>
            ))}
          </Radio.Group>
        </Form.Item>
        <Form.Item label={t('style.color')}>
          <ColorInput value={form.color} onChange={(v) => patch({ color: v })} />
        </Form.Item>
        {unitInput('x', 'x_unit', t('style.shadow.x'))}
        {unitInput('y', 'y_unit', t('style.shadow.y'))}
        {unitInput('vague', 'vague_unit', t('style.shadow.vague'))}
        {unitInput('extend', 'extend_unit', t('style.shadow.extend'))}
      </Form>
      <div className="_fd-sc-right">
        <div
          ref={boxRef}
          className={'_fd-sc-box' + (down ? ' down' : '')}
          onMouseDown={onMouseDown}
          onMouseUp={onMouseUp}
          onMouseMove={onMouseMove}
        >
          <span className="spot" style={{ left: position.left + 'px', top: position.top + 'px' }}>
            <i className="spot-id" />
          </span>
          <span className="center-spot" />
          <div className="x-hr" />
          <div className="y-hr" />
        </div>
      </div>
    </div>
  );
}

ShadowContent.displayName = 'ShadowContent';

export default ShadowContent;
