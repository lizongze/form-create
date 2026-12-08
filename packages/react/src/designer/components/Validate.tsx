/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/Validate.vue`。
 *
 * 校验规则列表：每条规则 = 触发时机（blur/change/submit）+ 模式（len/maxLen/pattern/email/…/validator）
 * + 值 + 错误文案（`LanguageInput`）。
 * 关键语义（逐行保留）：
 * - `modes` 随当前规则类型变化：`object` 子表单只有 `validator` 一种模式；
 * - `parseValue` 把历史数据反解成带 `mode` 的项（有 `validator` 优先；否则取第一个非
 *   `message/type/trigger/mode` 的键）；
 * - 新增项的默认值：布尔类 `true`、数值类 `0`、`pattern` 空串、`adapter: true`；
 * - `onInput` 回写时删掉空 `message`；
 * - `getSpan`：pattern/validator/布尔类占满 24，其余 12。
 */
import { Button, Col, Dropdown, Form, Input, InputNumber, Row, Select } from 'antd';
import { useEffect, useRef, useState } from 'react';

import FnInput from './FnInput';
import LanguageInput from './LanguageInput';
import { deepCopy } from '../../utils';
import { localeOptions } from '../utils';
import { emitFieldValue, fieldValue, useDesigner, useDesignerT } from '../designerState';

export interface ValidateProps {
  value?: any[];
  modelValue?: any[];
  onChange?: (value: any[]) => void;
  onUpdateValue?: (value: any[]) => void;
}

const VALIDATOR_PLACEHOLDER = `const api = this.api;

if (!value) {
  callback('请输入');
  return;
}
callback();`;

const BOOL_MODES = [
  'uppercase',
  'lowercase',
  'email',
  'url',
  'ip',
  'phone',
  'positive',
  'negative',
  'integer',
  'number',
];

const NUMBER_MODES = ['min', 'max', 'len', 'minLen', 'maxLen'];

const FULL_SPAN_MODES = ['pattern', 'validator', ...BOOL_MODES];

export function parseValidateValue(val: any[]): any[] {
  return deepCopy(
    (val || []).map((item) => {
      const v = { ...item };
      if (v.validator) {
        v.mode = 'validator';
      }
      if (!v.mode) {
        Object.keys(v).forEach((k) => {
          if (['message', 'type', 'trigger', 'mode'].indexOf(k) < 0) {
            v.mode = k;
          }
        });
      }
      return v;
    }),
  );
}

export function Validate(props: ValidateProps) {
  const t = useDesignerT();
  const designer = useDesigner();
  const current = fieldValue(props, []) as any[];
  const [list, setList] = useState<any[]>(() => parseValidateValue(current));
  const listRef = useRef(list);
  listRef.current = list;

  useEffect(() => {
    setList(parseValidateValue(fieldValue(props, []) as any[]));
  }, [JSON.stringify(current)]);

  const activeRule = designer.activeRule;
  const isObjectSubForm = !!(activeRule && activeRule._menu && activeRule._menu.subForm === 'object');

  const modes: Record<string, any> = isObjectSubForm
    ? { validator: t('validate.modes.validator') }
    : {
        len: t('validate.modes.len'),
        maxLen: t('validate.modes.maxLen'),
        minLen: t('validate.modes.minLen'),
        pattern: t('validate.modes.pattern'),
        uppercase: t('validate.modes.uppercase'),
        lowercase: t('validate.modes.lowercase'),
        email: t('validate.modes.email'),
        url: t('validate.modes.url'),
        ip: t('validate.modes.ip'),
        phone: t('validate.modes.phone'),
        min: t('validate.modes.min'),
        max: t('validate.modes.max'),
        positive: t('validate.modes.positive'),
        negative: t('validate.modes.negative'),
        integer: t('validate.modes.integer'),
        number: t('validate.modes.number'),
        validator: t('validate.modes.validator'),
      };

  const triggers = localeOptions(t, [
    { label: 'blur', value: 'blur' },
    { label: 'change', value: 'change' },
    { label: 'submit', value: 'submit' },
  ]);

  const onInput = (nextList?: any[]) => {
    const source = nextList || listRef.current;
    emitFieldValue(
      props,
      source.map((item) => {
        const next = { ...item };
        if (!next.message) {
          delete next.message;
        }
        return next;
      }),
    );
  };

  const updateItem = (index: number, key: string, value: any, immediate?: boolean) => {
    const next = list.map((item, i) => (i === index ? { ...item, [key]: value } : item));
    setList(next);
    listRef.current = next;
    if (immediate) {
      onInput(next);
    }
  };

  const add = (mode: string) => {
    const newItem: any = { mode, trigger: 'blur', adapter: true };
    if (BOOL_MODES.includes(mode)) {
      newItem[mode] = true;
    } else if (NUMBER_MODES.includes(mode)) {
      newItem[mode] = 0;
    } else if (mode === 'pattern') {
      newItem[mode] = '';
    }
    const next = [...list, newItem];
    setList(next);
    listRef.current = next;
    onInput(next);
  };

  const remove = (index: number) => {
    const next = list.filter((_, i) => i !== index);
    setList(next);
    listRef.current = next;
    onInput(next);
  };

  const getSpan = (item: any) => (FULL_SPAN_MODES.indexOf(item.mode) > -1 ? 24 : 12);

  return (
    <div className="_fd-validate">
      {list.map((item, index) => (
        <div className="_fd-validate-item" key={index}>
          <div className="_fd-validate-title">
            <div>
              <span>{index + 1}</span>
              {modes[item.mode]}
            </div>
            <i className="fc-icon icon-delete-circle" onClick={() => remove(index)} />
          </div>
          <Row>
            <Col span={getSpan(item)}>
              <Form.Item label={t('validate.mode')}>
                <Select
                  value={item.trigger}
                  onChange={(v) => updateItem(index, 'trigger', v, true)}
                  options={triggers.map((tr: any) => ({ value: tr.value, label: tr.label }))}
                />
              </Form.Item>
            </Col>
            {['required', ...BOOL_MODES].indexOf(item.mode) === -1 ? (
              <Col span={getSpan(item)}>
                <Form.Item label={modes[item.mode]}>
                  {item.mode === 'pattern' ? (
                    <Input
                      value={item.pattern}
                      onChange={(e) => updateItem(index, 'pattern', e.target.value, true)}
                    />
                  ) : item.mode === 'validator' ? (
                    <FnInput
                      value={item.validator}
                      name="validator"
                      args={item.adapter ? ['value', 'callback'] : ['rule', 'value', 'callback']}
                      placeholder={VALIDATOR_PLACEHOLDER}
                      onChange={(v: any) => updateItem(index, 'validator', v, true)}
                    >
                      {t('validate.modes.validator')}
                    </FnInput>
                  ) : (
                    <InputNumber
                      value={item[item.mode]}
                      onChange={(v) => updateItem(index, item.mode, v, true)}
                    />
                  )}
                </Form.Item>
              </Col>
            ) : null}
            <Col span={24}>
              <Form.Item label={t('validate.message')}>
                <LanguageInput
                  value={item.message}
                  placeholder={t('validate.requiredPlaceholder')}
                  onChange={(v: string) => updateItem(index, 'message', v, true)}
                />
              </Form.Item>
            </Col>
          </Row>
        </div>
      ))}
      <Dropdown
        trigger={['click']}
        menu={{
          items: Object.keys(modes).map((value) => ({
            key: value,
            label: (
              <div className="_fd-validate-mode">
                <div className="_fd-validate-mode-label">{modes[value]}</div>
                <div className="_fd-validate-mode-desc">{t('validate.modeDesc.' + value)}</div>
              </div>
            ),
            onClick: () => add(value),
          })),
          className: '_fd-validate-pop',
        }}
      >
        <Button className="_fd-validate-btn _fd-plain-button" type="primary" ghost>
          {t('validate.rule')} +
        </Button>
      </Dropdown>
    </div>
  );
}

Validate.displayName = 'Validate';

export default Validate;
