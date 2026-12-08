import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import Validate, { parseValidateValue } from './Validate';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k, activeRule: { _menu: { subForm: false }, title: '字段' } };
const wrap = (state: any, node: any) => createElement(DesignerProvider, { state }, node);

describe('designer/components（D3d-1：Validate）', () => {
  // @cost ~1ms
  it('parseValidateValue：validator 优先，否则取第一个非保留键作为 mode', () => {
    expect(parseValidateValue([{ validator: 'fn' }])[0].mode).toBe('validator');
    expect(parseValidateValue([{ len: 3, message: 'x' }])[0].mode).toBe('len');
    expect(parseValidateValue([{ max: 5, trigger: 'blur' }])[0].mode).toBe('max');
    expect(parseValidateValue([])).toEqual([]);
  });

  // @cost ~20ms
  it('Validate：每条规则渲染序号/模式/触发时机/文案/删除按钮', () => {
    const html = renderToStaticMarkup(
      wrap(
        baseState,
        createElement(Validate, {
          value: [
            { mode: 'len', len: 3, trigger: 'blur', message: '长度' },
            { mode: 'pattern', pattern: '^a', trigger: 'change' },
          ],
        }),
      ),
    );
    expect(html).toContain('_fd-validate');
    expect((html.match(/_fd-validate-item/g) || []).length).toBe(2);
    expect(html).toContain('icon-delete-circle');
    expect(html).toContain('ant-input-number');
    expect(html).toContain('validate.rule');
  });

  // @cost ~10ms
  it('Validate：object 子表单只保留 validator 模式，空列表只渲染新增按钮', () => {
    const html = renderToStaticMarkup(
      wrap(
        { ...baseState, activeRule: { _menu: { subForm: 'object' }, title: '字段' } },
        createElement(Validate, { value: [] }),
      ),
    );
    expect(html).toContain('_fd-validate');
    expect(html).not.toContain('_fd-validate-item');
  });

  // @cost ~10ms
  it('注册：Validate 可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('Validate')).toBe(Validate);
  });
});
