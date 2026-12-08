/**
 * 存储契约解码的归一化：空 `wrap.labelCol` 必须清掉。
 *
 * antd 里规则一旦给出 `labelCol`（哪怕是 `{style:{}}`）就不再继承表单级 labelCol；
 * 历史数据里清空「标签的宽度」会留下这种空对象，运行时就会与预览/画布的标签宽度不一致。
 */
import { describe, expect, it } from 'vitest';

import { decodeFields, encodeFields } from './conf';

describe('decodeFields：空 wrap.labelCol 归一化', () => {
  // @cost ~2ms
  it('清掉 style 里没有宽度的 wrap.labelCol，并删掉空 wrap', () => {
    const [rule] = decodeFields([JSON.stringify({ type: 'input', field: 'a', wrap: { labelCol: { style: {} } } })]);
    expect(rule.wrap).toBeUndefined();
  });

  // @cost ~2ms
  it('保留有效的标签宽度', () => {
    const [rule] = decodeFields([
      JSON.stringify({ type: 'input', field: 'a', wrap: { labelCol: { style: { width: '90px' } } } }),
    ]);
    expect(rule.wrap.labelCol.style.width).toBe('90px');
  });

  // @cost ~2ms
  it('递归处理容器子规则（表单项容器的历史数据形态）', () => {
    const [rule] = decodeFields([
      JSON.stringify({
        type: 'fcFormItem',
        props: { label: '表单项' },
        children: [
          { type: 'input', field: 'a', title: '输入框' },
          { type: 'input', field: 'b', title: '多行输入框', wrap: { labelCol: { style: {} } } },
          { type: 'input', field: 'c', title: '单选框', wrap: { labelCol: { style: {} } } },
        ],
      }),
    ]);
    expect(rule.wrap).toBeUndefined();
    expect(rule.children[0].wrap).toBeUndefined();
    expect(rule.children[1].wrap).toBeUndefined();
    expect(rule.children[2].wrap).toBeUndefined();
  });

  // @cost ~2ms
  it('空的 labelCol（无 style）也清掉', () => {
    const [rule] = decodeFields([JSON.stringify({ type: 'input', field: 'a', wrap: { labelCol: {} } })]);
    expect(rule.wrap).toBeUndefined();
  });

  // @cost ~2ms
  it('编码不做归一化，保持 I2「只写已知键」的往返语义', () => {
    const fields = encodeFields([{ type: 'input', field: 'a' }]);
    expect(JSON.parse(fields[0])).toEqual({ type: 'input', field: 'a' });
  });
});
