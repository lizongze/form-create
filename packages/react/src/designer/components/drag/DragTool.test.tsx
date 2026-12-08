// @vitest-environment jsdom
/**
 * DragTool 的激活语义：
 * - 有 `onActive`（canvas 规则由 makeRule 注入的 `on.active`、TableView 的单元格选中）时，只发事件，
 *   由规则自己决定选中谁 —— 这正是「表格布局」双击后点另一格的崩溃点；
 * - 没有 `onActive` 时才本地兜底，并且只激活带 `_menu` 的真规则（不把 DragTool/DragBox 壳写进 activeRule）。
 */
import { createElement } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { installDomShims } from '../../../antd/testEnv';
import { DesignerProvider } from '../../designerState';
import { DragTool, FcxContext } from './DragTool';

installDomShims();

afterEach(() => {
  cleanup();
});

function mount(dragToolProps: any, designer: any = {}) {
  const state = { t: (k: string) => k, getPermission: () => ({}), ...designer };
  const setActive = vi.fn();
  const utils = render(
    createElement(
      DesignerProvider,
      { state },
      createElement(
        FcxContext.Provider,
        { value: { active: '', setActive } },
        createElement(DragTool, { ...dragToolProps, children: createElement('span', null, 'x') } as any),
      ),
    ),
  );
  return { ...utils, setActive };
}

describe('DragTool：激活规则', () => {
  // @cost ~40ms
  it('有 onActive 时只发事件（TableView 单元格选中），不再直接调 toolActive', () => {
    const onActive = vi.fn();
    const toolActive = vi.fn();
    const wrapper = { type: 'fcTable', _menu: {}, children: [{ type: 'DragTool', children: [{ type: 'text' }] }] };
    const { container, setActive } = mount(
      { formCreateInject: { id: 'cell1', rule: wrapper }, onActive },
      { toolActive },
    );

    fireEvent.click(container.querySelector('._fd-drag-tool') as Element);

    expect(setActive).toHaveBeenCalledWith('cell1');
    expect(onActive).toHaveBeenCalledWith({ self: wrapper });
    expect(toolActive).not.toHaveBeenCalled();
  });

  // @cost ~40ms
  it('没有 onActive 时本地兜底：只激活带 _menu 的真规则', () => {
    const inner = { type: 'input', _menu: {} };
    const toolActive = vi.fn();
    const { container } = mount(
      { formCreateInject: { id: 'a', rule: { type: 'DragTool', children: [inner] } } },
      { toolActive },
    );

    fireEvent.click(container.querySelector('._fd-drag-tool') as Element);

    expect(toolActive).toHaveBeenCalledWith(inner);
  });

  // @cost ~40ms
  it('兜底也拿不到 _menu 时安静跳过（不把包装规则写成 activeRule）', () => {
    const toolActive = vi.fn();
    const { container } = mount(
      { formCreateInject: { id: 'a', rule: { type: 'DragTool', children: [{ type: 'DragBox' }] } } },
      { toolActive },
    );

    expect(() => fireEvent.click(container.querySelector('._fd-drag-tool') as Element)).not.toThrow();
    expect(toolActive).not.toHaveBeenCalled();
  });
});
