import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';

import ruleList, { defaultDrag } from './index';
import menus from './menu';
import fieldBase from './base/field';
import formBase from './base/form';
import styleBase from './base/style';
import validateBase from './base/validate';
import { designerForm } from '../utils/form';

const t = (key: string, _opt?: any) => key;

describe('designer/config（D2：44 个物料定义）', () => {
  // @cost ~5ms
  it('44 个物料：name 唯一、menu 合法、rule()/props() 结构完整', () => {
    expect(ruleList).toHaveLength(44);
    const names = ruleList.map((c: any) => c.name);
    expect(new Set(names).size).toBe(44);
    const menuNames = menus.map((m: any) => m.name);
    ruleList.forEach((config: any) => {
      // 少数辅助物料（如 tableFormColumn）用 `aide: true` 标记，不挂主菜单
      // 子级/辅助物料（col/tabPane/collapseItem/tableFormColumn）不挂主菜单，由父容器吸入
      if (config.menu) {
        expect(menuNames).toContain(config.menu);
      }
      expect(config.label || config.name, config.name).toBeTruthy();
      expect(typeof config.rule, config.name).toBe('function');
      expect(typeof config.props, config.name).toBe('function');
      const rule = config.rule({ t, h: () => undefined, resolveComponent: () => undefined, subRule: {} });
      expect(rule && typeof rule.type).toBe('string');
      const props = config.props({}, { t, h: () => undefined, resolveComponent: () => undefined, subRule: {} });
      expect(Array.isArray(props), config.name).toBe(true);
    });
  });

  // @cost ~2ms
  it('defaultDrag：icon/label/mask/handleBtn 与 rule()/props() 兜底', () => {
    const rule = { type: 'input', field: 'a' };
    const drag = defaultDrag(rule);
    expect(drag.icon).toBe('icon-input');
    expect(drag.label).toBe('a');
    expect(drag.mask).toBe(true);
    expect(drag.handleBtn).toEqual(['delete']);
    expect(drag.rule()).toBe(rule);
    expect(drag.props()).toEqual([]);
    expect(defaultDrag({ type: 'row' }).icon).toBe('icon-cell');
  });

  // @cost ~3ms
  it('base 面板：field/form/style/validate 返回规则数组且字段名符合约定', () => {
    const field = fieldBase({ t } as any);
    expect(field.map((r: any) => r.field)).toEqual([
      'field',
      'title',
      'info',
      'formCreateWrap>labelCol>style>width',
      '_control',
    ]);
    const form = formBase({ t } as any);
    expect(form.length).toBeGreaterThan(10);
    expect(form.map((r: any) => r.field)).toContain('formCreateFormName');
    const style = styleBase({ t } as any);
    expect(Array.isArray(style)).toBe(true);
    const validate = validateBase({ t } as any);
    expect(Array.isArray(validate)).toBe(true);
  });

  // @cost ~80ms
  it('物料 rule() 能直接用运行时渲染出 antd 组件（input/select/date/switch）', () => {
    const Form = designerForm.$form();
    const make = (name: string) => {
      const config = ruleList.find((c: any) => c.name === name) as any;
      const rule = config.rule({ t, h: () => undefined, resolveComponent: () => undefined, subRule: {} });
      const html = renderToStaticMarkup(createElement(Form, { rule: [rule], option: {} }));
      return html;
    };
    expect(make('input')).toContain('ant-input');
    expect(make('select')).toContain('ant-select');
    expect(make('datePicker')).toContain('ant-picker');
    expect(make('timePicker')).toContain('ant-picker');
    expect(make('switch')).toContain('ant-switch');
    expect(make('textarea')).toContain('<textarea');
  });
});
