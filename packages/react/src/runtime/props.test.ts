import { describe, expect, it } from 'vitest';

import { buildRuntimeProps } from './props';

describe('form-create runtime/props（D7）', () => {
  // @cost ~1ms
  it('buildRuntimeProps：conf 字符串/对象、fields 字符串数组都还原成渲染参数', () => {
    const conf = JSON.stringify({ form: { layout: 'vertical' }, submitBtn: false });
    const fields = [
      JSON.stringify({ type: 'input', field: 'a', title: 'A', props: {} }),
      JSON.stringify({ type: 'input', field: 'b', title: 'B', props: {} }),
    ];
    const out = buildRuntimeProps(conf, fields);
    expect(out.option.form.layout).toBe('vertical');
    expect(out.rule.map((r: any) => r.field)).toEqual(['a', 'b']);
    expect(out.invalidCount).toBe(0);
  });

  // @cost ~1ms
  it('buildRuntimeProps：非法/空字段跳过并计数，conf 解析失败退化为空对象', () => {
    const out = buildRuntimeProps('not-json', ['', '{"type":"input","field":"ok"}', '{bad']);
    expect(out.option).toEqual({});
    expect(out.rule.map((r: any) => r.field)).toEqual(['ok']);
    expect(out.invalidCount).toBe(2);
  });

  // @cost ~1ms
  it('buildRuntimeProps：已解析的规则对象数组直接透传（预览场景）', () => {
    const out = buildRuntimeProps({ form: { layout: 'vertical' } } as any, [
      { type: 'input', field: 'a', title: 'A' } as any,
      { type: 'input', field: 'b' } as any,
    ]);
    expect(out.rule.map((r: any) => r.field)).toEqual(['a', 'b']);
    expect(out.invalidCount).toBe(0);
  });

  // @cost ~1ms
  it('buildRuntimeProps：缺省入参返回空配置与空规则', () => {
    const out = buildRuntimeProps(undefined, undefined);
    expect(out.option).toEqual({});
    expect(out.rule).toEqual([]);
    expect(out.invalidCount).toBe(0);
  });
});
