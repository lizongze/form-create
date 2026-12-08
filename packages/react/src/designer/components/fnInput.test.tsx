/**
 * FnInput 收到「函数值」时的兜底（设计器面板）。
 *
 * 核心 `loadFn` 会把规则里的 `$FNX:` 字符串编译成函数（函数上带 `__json` 原件），
 * 面板拿到的就可能是函数。`useState(fn)` 会被 React 当作惰性初始化器**执行**，
 * 历史上导致上传组件的整个属性面板渲染失败（pageerror: reading 'response'）。
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { DesignerProvider } from '../designerState';
import FnInput from './FnInput';

const t = (key: string) => key;

function wrap(node: any) {
  return renderToStaticMarkup(createElement(DesignerProvider, { state: { t } as any }, node));
}

describe('designer/components：FnInput 函数值兜底', () => {
  // @cost ~20ms
  it('value 是函数时不执行它，按 __json 显示为已配置', () => {
    const fn: any = () => {
      throw new Error('FnInput 不应执行函数值');
    };
    fn.__json = '$FNX:const file = $inject.args[0];';

    const html = wrap(createElement(FnInput, { value: fn, name: 'onSuccess' }));

    expect(html).toContain('_fd-fn-input');
    expect(html).toContain('ant-badge-dot');
  });

  // @cost ~20ms
  it('普通字符串值照常渲染', () => {
    const html = wrap(createElement(FnInput, { value: '$FNX:return 1;', name: 'onSuccess' }));
    expect(html).toContain('_fd-fn-input');
  });
});
