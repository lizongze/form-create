import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import antdFormCreate from './index';
import {
  buildFormData,
  decodeConf,
  decodeFields,
  encodeConf,
  encodeFields,
  parseFormData,
} from './conf';
import { linkageFields, simpleConf, simpleFields, uploadFields } from './fixtures';

/**
 * R8 集成：用真实的存储形态（`conf: string` + `fields: string[]`）跑通「解码 → 渲染 → 取值 → 联动」。
 *
 * 这些夹具按设计器计划 §4.2 的已知键手写（`$required`、`info: ''`、`modelField` 等），
 * 因此这条测试同时是 I1/I2/I3 三条不变量的守门测试。
 */
function createFc(): any {
  return antdFormCreate();
}

function renderPayload(payload: { conf: string; fields: string[] }) {
  const Fc = createFc();
  let fapi: any;
  const { rule, option } = parseFormData(payload);
  const html = renderToStaticMarkup(
    createElement(Fc, {
      rule,
      option,
      onReady: (api: any) => {
        fapi = api;
      },
    }),
  );
  return { html, fapi, Fc };
}

describe('R8 集成：conf/fields 编解码（不变量 I1/I2/I3）', () => {
  // @cost ~1ms
  it('I3 往返等价：decode(encode(x)) 深比较相等且数组顺序不变', () => {
    const fields = encodeFields(simpleFields);
    const conf = encodeConf(simpleConf);
    expect(decodeFields(fields)).toEqual(simpleFields);
    expect(decodeConf(conf)).toEqual(simpleConf);
    // 键序也要保持（字符串相等即顺序一致）
    expect(encodeFields(decodeFields(fields))).toEqual(fields);
    expect(encodeConf(decodeConf(conf))).toBe(conf);
  });

  // @cost ~1ms
  it('I1 未知键透传：源里没见过的键编解码后原样保留', () => {
    const rule = {
      type: 'input',
      field: 'x',
      title: 'X',
      $required: true,
      customMeta: { a: 1, b: [2, 3] },
      props: { placeholder: 'p' },
    };
    const decoded = decodeFields(encodeFields([rule]));
    expect(decoded).toEqual([rule]);
    expect((decoded[0] as any).customMeta).toEqual({ a: 1, b: [2, 3] });
  });

  // @cost ~1ms
  it('I2 只写已知键：encode 不新增键、不改名（$required/modelField 原样）', () => {
    const payload = buildFormData(uploadFields, simpleConf);
    const decoded = decodeFields(payload.fields);
    expect(decoded[0].$required).toBeUndefined();
    expect(decoded[0].modelField).toBe('value');
    expect(Object.keys(decoded[0])).toEqual(Object.keys(uploadFields[0]));
  });

  // @cost ~1ms
  it('空/非法 conf 归一为 {}，空 fields 归一为 []', () => {
    expect(decodeConf('')).toEqual({});
    expect(decodeConf(undefined)).toEqual({});
    expect(decodeFields([])).toEqual([]);
    expect(decodeFields(undefined)).toEqual([]);
  });
});

describe('R8 集成：真实 conf/fields 渲染与取值', () => {
  // @cost ~80ms
  it('simple：三个字段按序渲染，标题/占位/必填标记齐全', () => {
    const payload = buildFormData(simpleFields, simpleConf);
    const { html } = renderPayload(payload);
    expect(html).toContain('姓名');
    expect(html).toContain('年龄');
    expect(html).toContain('城市');
    expect(html).toContain('ant-input-number');
    expect(html).toContain('ant-select');
    expect((html.match(/ant-form-item/g) || []).length).toBeGreaterThanOrEqual(3);
  });

  // @cost ~80ms
  it('simple：fapi 能按字段取值/改值，formData 结构与 fields 对齐', () => {
    const payload = buildFormData(simpleFields, simpleConf);
    const { fapi } = renderPayload(payload);
    expect(fapi.fields()).toEqual(['name', 'age', 'city']);
    fapi.setValue({ name: '张三', age: 30, city: 'bj' });
    expect(fapi.formData()).toEqual({ name: '张三', age: 30, city: 'bj' });
    fapi.setValue('city', 'sh');
    expect(fapi.getValue('city')).toBe('sh');
  });

  // @cost ~80ms
  it('linkage：control 条件不成立时被控字段隐藏，成立时不隐藏', () => {
    // 条件不成立（kind=1，期望 ==2）→ company 隐藏
    const first = renderPayload(buildFormData(linkageFields, {}));
    expect(first.fapi.fields()).toEqual(['kind', 'company', 'birthday']);
    expect(first.fapi.getRule('company').hidden).toBe(true);

    // 条件成立（kind=2）→ company 不隐藏
    const showFields = linkageFields.map((f: any) =>
      f.field === 'kind' ? { ...f, value: 2 } : f,
    );
    const second = renderPayload(buildFormData(showFields, {}));
    expect(second.fapi.getRule('company').hidden).not.toBe(true);
    expect(second.html).toContain('企业名称');
  });

  // @cost ~60ms
  it('linkage：程序化 setValue 不触发 control 重算（与上游 api.setValue 语义一致）', () => {
    const payload = buildFormData(linkageFields, {});
    const { fapi } = renderPayload(payload);
    expect(fapi.getRule('company').hidden).toBe(true);
    fapi.setValue('kind', 2);
    // 上游 api.setValue 直接写 rule.value，不走 valueChange → refreshControl；
    // 只有 UI 输入（onInput → setValue → valueChange）才会重算显隐。
    expect(fapi.getRule('company').hidden).toBe(true);
  });

  // @cost ~80ms
  it('upload：自定义组件进入真实渲染，值为数组', () => {
    const payload = buildFormData(uploadFields, {});
    const { html, fapi } = renderPayload(payload);
    expect(html).toContain('_fc-upload');
    expect(html).toContain('ant-upload');
    expect(fapi.getValue('avatar') ?? []).toEqual([]);
  });

  // @cost ~80ms
  it('保存回后端形态：从 fapi.getRule() 再编码，可再次渲染（闭环）', () => {
    const payload = buildFormData(simpleFields, simpleConf);
    const { fapi } = renderPayload(payload);
    const rules = fapi.fields().map((field: string) => fapi.getRule(field));
    const saved = buildFormData(rules, fapi.config);
    const { html } = renderPayload(saved);
    expect(html).toContain('姓名');
    expect(decodeFields(saved.fields).map((r: any) => r.field)).toEqual(['name', 'age', 'city']);
  });
});
