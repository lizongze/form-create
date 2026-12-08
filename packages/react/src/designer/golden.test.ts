/**
 * D7 黄金不变量（logic 档）：把"存储契约 → 设计器 → 导出"这条链路钉死。
 *
 * 依据：
 * - 库层计划 §4/§5（conf/fields 契约、I1 未知键透传、I2 只写已知键、I3 往返等价）；
 * - 应用层计划 §4.1（`conf` 是 option 的 JSON 字符串，`fields` 是每个顶层 rule 一个 JSON 字符串）。
 *
 * 说明：真实线上样本（用户未提供）到位后，把 `FIELDS` 换成真实导出即可；这里的夹具按
 * `form-create` 已知键构造，覆盖 `$required`、`props`、`control`、`on`、`hidden`、`display`、
 * 容器 `props.rule` 与一个"未知扩展键"（I1）。
 */
import { describe, expect, it } from 'vitest';

import designerForm from './utils/form';
import { createDesignerState } from './state';
import { decodeConf, decodeFields, encodeConf, encodeFields } from '../antd/conf';

const t = (key: string) => key;

const FIELDS = [
  {
    type: 'input',
    field: 'name',
    title: '姓名',
    $required: true,
    props: { placeholder: '请输入姓名', allowClear: true },
    control: [{ value: 'a', rule: [{ type: 'input', field: 'name' }] }],
    on: { change: '$FNX:return 1' },
    hidden: false,
    display: true,
    customExt: { keep: 'me' },
  },
  {
    type: 'select',
    field: 'city',
    title: '城市',
    props: { options: [{ label: '北京', value: 'bj' }] },
  },
  {
    type: 'group',
    field: 'g',
    title: '子表单',
    props: { rule: [{ type: 'input', field: 'inner', title: '内部字段', props: {} }] },
  },
];

const CONF = {
  form: { layout: 'vertical', labelAlign: 'left' },
  submitBtn: { show: true, innerText: '提交' },
  resetBtn: { show: false },
  language: { 'zh-cn': { name: '姓名' } },
};

describe('form-create D7 黄金不变量（conf/fields 契约）', () => {
  // @cost ~2ms
  it('encode/decodeFields：I3 存储往返稳定（函数字段 decode 成函数、再编码回到同一 JSON）', () => {
    const json = encodeFields(FIELDS as any);
    expect(Array.isArray(json)).toBe(true);
    expect(json).toHaveLength(3);
    expect(typeof json[0]).toBe('string');
    const decoded = decodeFields(json);
    // decodeFields 会把 `$FNX:` 反序列化成函数（设计器事件面板需要函数），所以对象级比较
    // 用再编码后的字符串；未知扩展键（I1）在对象上原样保留。
    expect(typeof decoded[0].on.change).toBe('function');
    expect(decoded[0].customExt).toEqual({ keep: 'me' });
    expect(decoded.map((r: any) => r.field)).toEqual(['name', 'city', 'g']);
    expect(encodeFields(decoded as any)).toEqual(json);
  });

  // @cost ~2ms
  it('encode/decodeConf：字符串与对象双向、未知键透传（I1）', () => {
    const confStr = encodeConf(CONF as any);
    expect(typeof confStr).toBe('string');
    const decoded = decodeConf(confStr);
    expect(decoded).toEqual(CONF);
    // 未知键不被丢
    expect(decodeConf('{"foo":{"bar":1}}' as any)).toEqual({ foo: { bar: 1 } });
  });

  // @cost ~3ms
  it('设计器往返：setRule → getJson → 再 setRule → 再导出，字段顺序与 id 稳定、JSON 可解析', () => {
    const d = createDesignerState({}, { t });
    d.setRule(decodeFields(encodeFields(FIELDS as any)));
    const json1 = d.getJson();
    expect(() => JSON.parse(json1)).not.toThrow();

    const d2 = createDesignerState({}, { t });
    d2.setRule(JSON.parse(json1));
    const json2 = d2.getJson();
    expect(JSON.parse(json2).map((r: any) => r.field)).toEqual(JSON.parse(json1).map((r: any) => r.field));
    // 二次导出不再变化（幂等）
    expect(JSON.parse(json2)).toEqual(JSON.parse(json1));
  });

  // @cost ~2ms
  it('设计器往返：容器子级在 props.rule，导出后仍可被 form-create 解析', () => {
    const d = createDesignerState({}, { t });
    d.setRule(decodeFields(encodeFields(FIELDS as any)));
    const out = JSON.parse(d.getJson());
    const group = out.find((r: any) => r.field === 'g');
    expect(group.type).toBe('group');
    expect(Array.isArray(group.props.rule)).toBe(true);
    expect(group.props.rule[0].field).toBe('inner');
    const parsed = designerForm.parseJson(d.getJson());
    expect(parsed).toHaveLength(3);
  });

  // @cost ~2ms
  it('conf 往返：getOption/setOption 后关键配置不丢', () => {
    const d = createDesignerState({}, { t });
    d.setOption(decodeConf(encodeConf(CONF as any)) as any);
    const opt = d.getOption();
    expect(opt.form.layout).toBe('vertical');
    expect(opt.submitBtn.show).toBe(true);
    expect(opt.resetBtn.show).toBe(false);
    expect(opt.language['zh-cn'].name).toBe('姓名');
  });
});
