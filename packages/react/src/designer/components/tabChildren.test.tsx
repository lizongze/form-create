import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { DesignerProvider } from '../designerState';
import { createDesignerState } from '../state';
import { PANEL_COMPONENTS } from '../panels';
import RightPanel from '../shell/RightPanel';
import TabChildren from './TabChildren';

const t = (key: string) => key;

function wrap(state: any, node: any) {
  return renderToStaticMarkup(createElement(DesignerProvider, { state: { ...state, t } }, node));
}

function realRule(rule: any) {
  return rule && rule.type === 'DragTool' ? rule.children[0] : rule;
}

function tabsBundle() {
  const d: any = createDesignerState({}, { t });
  const tabs = realRule(d.makeRule(d.state.dragRuleList.aTabs));
  d.addTabPane(tabs);
  d.state.activeRule = tabs;
  return { d, tabs };
}

function inputBundle() {
  const d: any = createDesignerState({}, { t });
  const rule = realRule(d.makeRule(d.state.dragRuleList.input));
  d.state.activeRule = rule;
  return { d, rule };
}

describe('designer/components：标签页子节点列表', () => {
  // @cost ~20ms
  it('TabChildren 渲染每个选项卡的标题输入与新增/删除按钮', () => {
    const { d } = tabsBundle();
    const html = wrap(d.state, createElement(TabChildren, { designer: d }));

    expect(html).toContain('designer.childrenList');
    expect(html).toContain('com.aTabPane.name1');
    expect(html).toContain('com.aTabPane.name2');
    expect(html).toContain('_fd-tab-child');
    expect(html).toContain('designer.addTab');
    expect(html).toContain('designer.removeTab');
  });

  // @cost ~20ms
  it('没有选项卡时渲染空态提示', () => {
    const { d, tabs } = tabsBundle();
    d.getTabPanes(tabs).splice(0);
    const html = wrap(d.state, createElement(TabChildren, { designer: d }));
    expect(html).toContain('designer.emptyTabs');
  });

  // @cost ~40ms
  it('右栏：选中标签页时出现子节点列表，选中普通字段时不出现', () => {
    const tabs = tabsBundle();
    const withTabs = wrap(tabs.d.state, createElement(RightPanel, { designer: tabs.d, panels: PANEL_COMPONENTS }));
    expect(withTabs).toContain('designer.childrenList');
    expect(withTabs).toContain('com.aTabPane.name1');

    const input = inputBundle();
    const withInput = wrap(input.d.state, createElement(RightPanel, { designer: input.d, panels: PANEL_COMPONENTS }));
    expect(withInput).not.toContain('designer.childrenList');
  });
});
