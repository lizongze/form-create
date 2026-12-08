/**
 * 「表单项」容器空态计数：画布规则（子级包在 DragBox 里）与运行时规则（children 即子字段）都要正确。
 */
import { describe, expect, it } from 'vitest';

import { formItemChildCount } from './FormItemView';

describe('formItemChildCount', () => {
  // @cost ~1ms
  it('空规则 / 无 children 记 0', () => {
    expect(formItemChildCount({})).toBe(0);
    expect(formItemChildCount({ children: [] })).toBe(0);
    expect(formItemChildCount(null)).toBe(0);
  });

  // @cost ~1ms
  it('运行时规则：children 就是真实子字段', () => {
    expect(
      formItemChildCount({
        children: [{ type: 'input', field: 'a' }, { type: 'input', field: 'b' }],
      }),
    ).toBe(2);
  });

  // @cost ~1ms
  it('画布规则：子级包在 DragBox 里，按它自己的 children 计数', () => {
    expect(
      formItemChildCount({
        children: [{ type: 'DragBox', children: [{ type: 'input', field: 'a' }, { type: 'input', field: 'b' }] }],
      }),
    ).toBe(2);
    expect(formItemChildCount({ children: [{ type: 'DragBox', children: [] }] })).toBe(0);
  });
});
