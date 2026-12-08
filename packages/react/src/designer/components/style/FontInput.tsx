/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/FontInput.vue`。
 *
 * 字体配置：预览块 + 字体族/字号/字重/装饰/对齐/行高/字间距。
 * - 预览块的 style 由非空项经 `toLine` 生成（`fontSize` → `font-size`）；
 * - 字体族来自 `getConfig('fontFamily')`（缺省 8 项），可返回字符串或 `{label, value}`；
 * - 字重 300/400/500/700、装饰 underline/line-through/overline、对齐 left/center/right 的文案走语言包。
 */
import { Form, Select } from 'antd';
import { useEffect, useState } from 'react';

import ConfigItem from './ConfigItem';
import SizeInput from './SizeInput';
import { toLine } from '../../../utils';
import { emitFieldValue, fieldValue, useDesigner, useDesignerT } from '../../designerState';

export interface FontInputProps {
  value?: Record<string, any>;
  modelValue?: Record<string, any>;
  onChange?: (value: Record<string, any>) => void;
  onUpdateValue?: (value: Record<string, any>) => void;
}

const FONT_KEYS = [
  'fontSize',
  'fontFamily',
  'fontWeight',
  'fontStyle',
  'textDecoration',
  'textAlign',
  'lineHeight',
  'letterSpacing',
];

const DEFAULT_FAMILY = [
  'Microsoft YaHei',
  'SimSun',
  'SimHei',
  'KaiTi',
  'FangSong',
  'Arial',
  'sans-serif',
  'monospace',
];

export function tidyFontValue(value: Record<string, any>): Record<string, string> {
  const style: Record<string, string> = {};
  FONT_KEYS.forEach((k) => {
    style[k] = (value || {})[k] || '';
  });
  return style;
}

export function buildFontValue(style: Record<string, string>): Record<string, string> {
  return Object.keys(style).reduce((acc: Record<string, string>, key) => {
    if (style[key] !== '') {
      acc[key] = style[key];
    }
    return acc;
  }, {});
}

export function fontStyleObject(style: Record<string, string>): Record<string, string> {
  const obj: Record<string, string> = {};
  Object.keys(style).forEach((key) => {
    if (style[key] !== '') {
      obj[toLine(key)] = style[key];
    }
  });
  return obj;
}

export function FontInput(props: FontInputProps) {
  const t = useDesignerT();
  const designer = useDesigner();
  const current = fieldValue(props, {});
  const [fontStyle, setFontStyle] = useState<Record<string, string>>(() => tidyFontValue(current));

  useEffect(() => {
    setFontStyle(tidyFontValue(fieldValue(props, {})));
  }, [JSON.stringify(current)]);

  const patch = (next: Record<string, string>) => {
    setFontStyle(next);
    emitFieldValue(props, buildFontValue(next));
  };

  const getConfig = designer.getConfig || ((_k: string, def?: any) => def);
  const familyList = getConfig('fontFamily') || DEFAULT_FAMILY;
  const familyType = familyList.map((v: any) =>
    typeof v === 'string' ? { label: t('style.family.' + v) || v, value: v } : v,
  );
  const weightType = [300, 400, 500, 700].map((v) => ({ label: t('style.weight.' + v), value: v }));
  const decorationType = ['underline', 'line-through', 'overline'].map((v) => ({
    label: t('style.decoration.' + v),
    value: v,
  }));
  const alignType = ['left', 'center', 'right'].map((v) => ({ label: t('props.' + v), value: v }));

  const set = (key: string, value: any) => patch({ ...fontStyle, [key]: value === undefined ? '' : value });

  const selectOptions = (list: any[], styleKey?: string) =>
    list.map((item) => ({
      value: item.value,
      label: styleKey ? <span style={{ [styleKey]: item.value } as any}>{item.label}</span> : item.label,
    }));

  return (
    <ConfigItem
      label={t('style.font.name')}
      append={
        <div className="_fd-font-input">
          <Form size="small" layout="vertical">
            <Form.Item label={t('style.font.family')}>
              <Select
                allowClear
                value={fontStyle.fontFamily || undefined}
                onChange={(v) => set('fontFamily', v)}
                options={familyType.map((item: any) => ({
                  value: item.value,
                  label: <span style={{ fontFamily: item.value }}>{item.label}</span>,
                }))}
              />
            </Form.Item>
            <Form.Item label={t('style.font.size')}>
              <SizeInput size="small" value={fontStyle.fontSize} onChange={(v) => set('fontSize', v)} />
            </Form.Item>
            <Form.Item label={t('style.weight.name')}>
              <Select
                allowClear
                value={fontStyle.fontWeight || undefined}
                onChange={(v) => set('fontWeight', v)}
                options={selectOptions(weightType, 'fontWeight')}
              />
            </Form.Item>
            <Form.Item label={t('style.decoration.name')}>
              <Select
                allowClear
                value={fontStyle.textDecoration || undefined}
                onChange={(v) => set('textDecoration', v)}
                options={selectOptions(decorationType, 'textDecoration')}
              />
            </Form.Item>
            <Form.Item label={t('style.font.align')}>
              <Select
                allowClear
                value={fontStyle.textAlign || undefined}
                onChange={(v) => set('textAlign', v)}
                options={alignType}
              />
            </Form.Item>
            <Form.Item label={t('style.font.height')}>
              <SizeInput size="small" value={fontStyle.lineHeight} onChange={(v) => set('lineHeight', v)} />
            </Form.Item>
            <Form.Item label={t('style.font.spacing')}>
              <SizeInput
                size="small"
                value={fontStyle.letterSpacing}
                onChange={(v) => set('letterSpacing', v)}
              />
            </Form.Item>
          </Form>
        </div>
      }
    >
      <div className="_fd-fi-box" style={fontStyleObject(fontStyle) as any}>
        {t('style.font.preview')}
      </div>
    </ConfigItem>
  );
}

FontInput.displayName = 'FontInput';

export default FontInput;
