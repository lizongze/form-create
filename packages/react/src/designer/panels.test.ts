import { describe, expect, it } from 'vitest';

import { buildPanelOptions } from './panels';
import { createDesignerState } from './state';

const t = (key: string) => key;

describe('designer/panels（D5b-2：面板选项构造）', () => {
  // @cost ~3ms
  it('buildPanelOptions：输入 blur 提交、select allowClear、表单布局与按钮', () => {
    const d = createDesignerState({}, { t });
    const opt: any = buildPanelOptions(d);
    expect(opt.global.input.modelEmit).toBe('blur');
    expect(opt.global.select.props.allowClear).toBe(true);
    expect(opt.form.layout).toBe('vertical');
    expect(opt.form.labelWrap).toBe(true);
    expect(opt.submitBtn).toBe(false);
  });

  // @cost ~2ms
  it('buildPanelOptions：updateConfigOnBlur=false 时不注入 modelEmit', () => {
    const d = createDesignerState({ updateConfigOnBlur: false }, { t });
    const opt: any = buildPanelOptions(d);
    expect(opt.global.input.modelEmit).toBeUndefined();
  });

  // @cost ~2ms
  it('mounted 钩子：写入 activeRule 并按 formData 初始化值', () => {
    const d = createDesignerState({}, { t });
    d.state.activeRule = { _fc_id: 'id_x' } as any;
    const opt: any = buildPanelOptions(d);
    const calls: any[] = [];
    const fapi: any = {
      options: { formData: { a: 1 } },
      setValue: (v: any) => calls.push(v),
    };
    opt.mounted(fapi);
    expect(fapi.activeRule).toBe(d.state.activeRule);
    expect(calls).toEqual([{ a: 1 }]);
  });

  // @cost ~1ms
  it('extra 选项可覆盖默认值', () => {
    const d = createDesignerState({}, { t });
    const opt: any = buildPanelOptions(d, { submitBtn: { show: true } });
    expect(opt.submitBtn).toEqual({ show: true });
  });
});
