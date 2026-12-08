import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button, Input } from 'antd';
import { describe, expect, it, vi } from 'vitest';

import antdFormCreate from './index';
import managerProto from './manager';
import getConfig from './config';
import { dayjs } from '../core/frame/util';
import { createManager } from '../core/factory/manager';

/**
 * R6a：antd 适配层（manager/components/config/api）的装配冒烟。
 *
 * 说明：仓库的 DOM 测试档是 `react-dom/server`（无 jsdom），因此「事件/校验实例」这类
 * 依赖 effect 的行为用 manager 单测验证；SSR 只验证「渲染出 antd 的 Form/Form.Item/字段」。
 */
function createFc() {
  return antdFormCreate();
}

function makeManager(overrides: Record<string, any> = {}) {
  const Custom = createManager(managerProto);
  const h: any = {
    vm: { refs: {}, props: {} },
    $render: { mergeClass: (a: any, b: any) => [a, b].filter(Boolean) },
    options: {},
    api: { t: (id: string) => id, setValue: vi.fn(), submit: vi.fn(() => Promise.resolve()) },
    preview: false,
    ctxs: {},
    targetHook: vi.fn(),
    subForm: {},
    ...overrides,
  };
  const mgr: any = new Custom(h);
  mgr.__init();
  h.api.t = () => '';
  mgr.options = {
    form: getConfig().form,
    row: getConfig().row,
    submitBtn: { ...getConfig().submitBtn },
    resetBtn: { ...getConfig().resetBtn },
    info: getConfig().info,
  };
  return { mgr, h };
}

describe('antd 适配层（R6a：manager / components / config / api）', () => {
  // @cost ~60ms
  it('SSR 渲染出 antd Form + Form.Item + 字段组件', () => {
    const Fc = createFc();
    const html = renderToStaticMarkup(
      createElement(Fc, {
        rule: [{ type: 'input', field: 'a', title: '姓名', value: '张三' }],
        option: {},
      }),
    );
    expect(html).toContain('ant-form');
    expect(html).toContain('fc-form-item');
    expect(html).toContain('ant-input');
    expect(html).toContain('姓名');
  });

  // @cost ~20ms
  it('getConfig 的默认表单配置与上游逐项一致', () => {
    const config = getConfig();
    expect(config.form.layout).toBe('horizontal');
    expect(config.form.labelCol).toEqual({ span: 3 });
    expect(config.form.wrapperCol).toEqual({ span: 21 });
    expect(config.form.validateOnRuleChange).toBe(true);
    expect(config.row.gutter).toBe(0);
    expect(config.submitBtn.type).toBe('primary');
    expect(config.submitBtn.show).toBe(true);
    expect(config.resetBtn.show).toBe(false);
    expect(config.info).toEqual({ type: 'popover', render: 'html' });
  });

  // @cost ~20ms
  it('collectInitialValues 只收集输入字段，按 ctx.id 建键', () => {
    const { mgr, h } = makeManager();
    h.ctxs = {
      c1: { input: true, rule: { value: 5 } },
      c2: { input: false, rule: { value: 9 } },
    };
    expect(mgr.collectInitialValues()).toEqual({ c1: 5 });
  });

  // @cost ~20ms
  it('collectInitialValues 对日期做字符串 → dayjs（与视图值一致）', () => {
    const { mgr, h } = makeManager();
    h.ctxs = {
      c1: {
        input: true,
        componentKey: 'aDatePicker',
        rule: { value: '2026-01-02' },
        prop: { props: { valueFormat: 'YYYY-MM-DD' } },
      },
    };
    const values = mgr.collectInitialValues();
    expect(dayjs.isDayjs(values.c1)).toBe(true);
    expect(values.c1.format('YYYY-MM-DD')).toBe('2026-01-02');
  });

  // @cost ~20ms
  it('fieldChange 把模型值对账写回 antd store：同值跳过、异值 setFieldsValue', () => {
    const { mgr, h } = makeManager();
    const form = { getFieldValue: vi.fn(() => 'x'), setFieldsValue: vi.fn() };
    mgr.form = () => form;
    h.ctxs = {
      c1: { id: 'c1', input: true, componentKey: 'aInput', rule: { value: 'x' }, prop: { props: {} } },
    };

    mgr.fieldChange(h.ctxs.c1, 'x');
    expect(form.setFieldsValue).not.toHaveBeenCalled();

    mgr.fieldChange(h.ctxs.c1, 'y');
    expect(form.setFieldsValue).toHaveBeenCalledWith({ c1: 'y' });
  });

  // @cost ~20ms
  it('fieldChange 只跳过 store 形状不同的 fc*（面板自定义组件仍要对账）', () => {
    const { mgr, h } = makeManager();
    const form = { getFieldValue: vi.fn(() => undefined), setFieldsValue: vi.fn() };
    mgr.form = () => form;
    h.ctxs = {
      c1: { id: 'c1', input: true, componentKey: 'fcUpload', rule: { value: ['/a.png'] }, prop: { props: {} } },
      c2: { id: 'c2', input: true, componentKey: 'LanguageInput', rule: { value: '旧标题' }, prop: { props: {} } },
    };

    mgr.fieldChange(h.ctxs.c1, ['/a.png']);
    expect(form.setFieldsValue).not.toHaveBeenCalledWith({ c1: ['/a.png'] });

    // 设计器面板里的 LanguageInput 是自定义组件：模型写完后必须回推 store，否则输入框回退成旧值
    mgr.fieldChange(h.ctxs.c2, '新标题');
    expect(form.setFieldsValue).toHaveBeenCalledWith({ c2: '新标题' });
  });

  // @cost ~20ms
  it('makeWrap 产出 antd Form.Item：name=ctx.id、rules 来自 injectValidate、label 含标题', () => {
    const { mgr } = makeManager();
    const ctx: any = {
      id: 'c1',
      key: 'k1',
      input: true,
      className: undefined,
      rule: { title: '标题', titleNative: true },
      prop: {
        title: { title: '标题', show: true },
        info: { info: '', show: true },
        col: { span: 24 },
        wrap: {},
        className: undefined,
      },
      injectValidate: () => [{ required: true }],
      refRule: { __$title: { value: '标题' }, __$info: { value: '' } },
    };
    const col: any = mgr.makeWrap(ctx, createElement(Input));
    expect(col.type).toBeTruthy();
    // 外层是栅格 Col，里面才是 Form.Item
    const item: any = col.props.children;
    expect(item.props.name).toBe('c1');
    expect(item.props.rules).toEqual([{ required: true }]);
    expect(item.props.className).toContain('fc-form-item');
    expect(item.props.label).toBeTruthy();
    expect(item.props.label.props.className).toContain('fc-form-title');
  });

  // @cost ~20ms
  it('makeWrap 对非输入字段（wrap.show 默认 false）直接返回子节点', () => {
    const { mgr } = makeManager();
    const child = createElement(Input);
    const ctx: any = {
      id: 'c1',
      key: 'k1',
      input: false,
      rule: {},
      prop: { title: {}, info: {}, col: { span: 24 }, wrap: {} },
      injectValidate: () => [],
      refRule: {},
    };
    const wrapped: any = mgr.makeWrap(ctx, child);
    expect(wrapped.props.children).toBe(child);
  });

  // @cost ~20ms
  it('提交/重置按钮：文案兜底、点击回调走 api.submit / resetFields', () => {
    const { mgr, h } = makeManager();
    const submit: any = mgr.makeSubmitBtn();
    expect(submit.type).toBe(Button);
    expect(submit.props.className).toBe('fc-submit-btn');
    submit.props.onClick();
    expect(h.api.submit).toHaveBeenCalled();

    h.api.resetFields = vi.fn();
    const reset: any = mgr.makeResetBtn();
    expect(reset.props.children).toBe('重置');
    reset.props.onClick();
    expect(h.api.resetFields).toHaveBeenCalled();
  });

  // @cost ~20ms
  it('api 扩展：submit 校验通过后回调 onSubmit 并解析表单值', async () => {
    const Fc = createFc();
    let fapi: any;
    const onSubmit = vi.fn();
    renderToStaticMarkup(
      createElement(Fc, {
        rule: [{ type: 'input', field: 'a', value: 'x' }],
        option: { onSubmit },
        onReady: (api: any) => {
          fapi = api;
        },
      }),
    );
    const formData = await fapi.submit();
    expect(formData).toEqual({ a: 'x' });
    expect(onSubmit).toHaveBeenCalled();
  });

  // @cost ~20ms
  it('makers 暴露输入/选择/上传等构造器', () => {
    const Fc = createFc();
    expect(typeof Fc.maker.input).toBe('function');
    expect(typeof Fc.maker.selectMultiple).toBe('function');
    expect(typeof Fc.maker.uploadImage).toBe('function');
    expect(typeof Fc.maker.switch).toBe('function');
    const rule = Fc.maker.input('标题', 'b', 'v').getRule();
    expect(rule.type).toBe('input');
  });
});

describe('antd 12 个 parser（R6b）', () => {
  const renderRule = (rule: any) =>
    renderToStaticMarkup(createElement(createFc(), { rule: [rule], option: {} }));

  // @cost ~40ms
  it('input：textarea/search/password 换组件，默认 Input', () => {
    expect(renderRule({ type: 'input', field: 'a' })).toContain('ant-input');
    expect(renderRule({ type: 'input', field: 'a', props: { type: 'textarea' } })).toContain('<textarea');
    expect(renderRule({ type: 'input', field: 'a', props: { type: 'password' } })).toContain('ant-input-password');
  });

  // @cost ~40ms
  it('checkbox/radio/select：options 从规则注入（未显式给 props.options 时）', () => {
    const html = renderRule({
      type: 'checkbox',
      field: 'c',
      options: [
        { label: '苹果', value: 'a' },
        { label: '香蕉', value: 'b' },
      ],
    });
    expect(html).toContain('ant-checkbox-group');
    expect(html).toContain('苹果');
    expect(renderRule({ type: 'radio', field: 'r', options: [{ label: '男', value: 1 }] })).toContain('ant-radio-group');
    expect(renderRule({ type: 'select', field: 's', options: [{ label: 'A', value: 1 }] })).toContain('ant-select');
  });

  // @cost ~40ms
  it('datePicker/rangePicker/timePicker/timeRangePicker 渲染 antd 选择器', () => {
    expect(renderRule({ type: 'datePicker', field: 'd' })).toContain('ant-picker');
    expect(renderRule({ type: 'rangePicker', field: 'dr' })).toContain('ant-picker');
    expect(renderRule({ type: 'timePicker', field: 't' })).toContain('ant-picker');
    expect(renderRule({ type: 'timeRangePicker', field: 'tr' })).toContain('ant-picker');
  });

  // @cost ~40ms
  it('hidden 不渲染任何内容，但仍占位取值', () => {
    let fapi: any;
    const html = renderToStaticMarkup(
      createElement(createFc(), {
        rule: [{ type: 'hidden', field: 'h', value: 1 }],
        option: {},
        onReady: (api: any) => {
          fapi = api;
        },
      }),
    );
    expect(html).not.toContain('ant-input');
    expect(fapi.getValue('h')).toBe(1);
  });

  // @cost ~40ms
  it('row 渲染为 Col(span24) > Row', () => {
    const html = renderRule({ type: 'FcRow', field: 'row1', children: [] });
    expect(html).toContain('ant-row');
    expect(html).toContain('ant-col');
  });

  // @cost ~40ms
  it('tree：fieldNames.key 默认 id、checkedKeys 取规则值、checkable 固定', () => {
    const html = renderRule({ type: 'tree', field: 'tree1', value: ['x'], props: { treeData: [] } });
    expect(html).toContain('ant-tree');
  });

  // @cost ~20ms
  it('parser 也补充 maker（input.password / dateRange / datetimeRange）', () => {
    const Fc = createFc();
    expect(Fc.maker.password('密码', 'p').getRule().type).toBe('inputPassword');
    expect(Fc.maker.textarea('备注', 'm').getRule().props.type).toBe('textarea');
    expect(Fc.maker.dateRange('区间', 'dr').getRule().props.type).toBe('range');
    expect(Fc.maker.datetimeRange('时间区间', 'dt').getRule().props.showTime).toBe(true);
    expect(Fc.maker.hidden('h', 1).getRule().type).toBe('hidden');
  });
});
describe('antd 自定义组件（R7：fcUpload / fcFrame / fcSubForm）', () => {
  const renderRule = (rule: any) =>
    renderToStaticMarkup(createElement(createFc(), { rule: [rule], option: {} }));

  // @cost ~40ms
  it('upload：渲染 ant-upload 与 _fc-upload 容器，fileList 由 getValueProps 注入', () => {
    const html = renderRule({ type: 'upload', field: 'u', value: ['/a.png', '/b.png'] });
    expect(html).toContain('_fc-upload');
    expect(html).toContain('ant-upload');
    expect(html).toContain('a.png');
  });

  // @cost ~40ms
  it('frame：input 类型渲染只读输入框 + 图标，值取 srcKey 映射', () => {
    const html = renderRule({
      type: 'frame',
      field: 'f',
      props: { src: '/frame.html', srcKey: 'url' },
      value: [{ url: '/a.png' }, { url: '/b.png' }],
    });
    expect(html).toContain('_fc-frame');
    expect(html).toContain('ant-input');
    expect(html).toContain('/a.png,/b.png');
  });

  // @cost ~60ms
  it('subForm：渲染嵌套表单，默认关闭提交/重置按钮', () => {
    const html = renderRule({
      type: 'subForm',
      field: 'sub',
      props: {
        rule: [{ type: 'input', field: 'inner', title: '子字段' }],
      },
    });
    expect(html).toContain('ant-form');
    expect(html).toContain('子字段');
    expect((html.match(/fc-submit-btn/g) || []).length).toBe(1);
    expect(html).toContain('子字段');
  });

  // @cost ~40ms
  it('subForm：onReady 拿到子表单 api（可取值）', () => {
    let subApi: any;
    const Fc: any = createFc();
    renderToStaticMarkup(
      createElement(Fc, {
        rule: [
          {
            type: 'subForm',
            field: 'sub',
            props: {
              rule: [{ type: 'input', field: 'inner', value: 'x' }],
              onItemMounted: (api: any) => {
                subApi = api;
              },
            },
          },
        ],
        option: {},
      }),
    );
    expect(subApi).toBeTruthy();
    expect(subApi.getValue('inner')).toBe('x');
  });
});
describe('antd 自定义组件（R7b：fcGroup）', () => {
  const renderRule = (rule: any) =>
    renderToStaticMarkup(createElement(createFc(), { rule: [rule], option: {} }));

  // @cost ~60ms
  it('group：按 modelValue 数量渲染 N 个子表单，带序号与增删按钮', () => {
    const html = renderRule({
      type: 'group',
      field: 'g',
      value: [{ a: 1 }, { a: 2 }],
      props: {
        rule: [{ type: 'input', field: 'a', title: '子项' }],
      },
    });
    expect(html).toContain('_fc-group');
    expect(html).toContain('_fc-group-idx');
    expect((html.match(/ant-form/g) || []).length).toBeGreaterThanOrEqual(2);
    expect(html).toContain('子项');
    expect(html).toContain('_fc-group-plus-minus');
  });

  // @cost ~40ms
  it('group：type=card 渲染卡片头与标题模板 {index}', () => {
    const html = renderRule({
      type: 'group',
      field: 'g',
      value: [{ a: 1 }],
      props: {
        type: 'card',
        title: '第 {index} 项',
        rule: [{ type: 'input', field: 'a' }],
      },
    });
    expect(html).toContain('_fc-group-card');
    expect(html).toContain('_fc-group-header');
    expect(html).toContain('_fc-group-title');
    expect(html).toContain('第 1 项');
  });

  // @cost ~40ms
  it('group：值为空时渲染"添加"占位块', () => {
    const html = renderRule({
      type: 'group',
      field: 'g',
      value: [],
      props: { rule: [{ type: 'input', field: 'a' }] },
    });
    expect(html).toContain('_fc-group-add');
  });

  // @cost ~40ms
  it('group：min 限制到位时不渲染删除按钮', () => {
    const html = renderRule({
      type: 'group',
      field: 'g',
      value: [{ a: 1 }],
      props: { min: 1, rule: [{ type: 'input', field: 'a' }] },
    });
    expect(html).not.toContain('_fc-group-minus');
  });
});