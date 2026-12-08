/**
 * D7 集成渲染（dom 档，仅断言 SSR 结构，不依赖真实浏览器）：
 * - 主壳三块（左菜单 / 画布工具条 / 右栏配置）+ 面板上下文能真实渲染；
 * - TableView 渲染单元格/拖拽把手/内嵌 DragBox；
 * - StructTree 按 treeInfo 渲染节点；
 * - FormRuntime 按 conf/fields 渲染出字段。
 *
 * 真正的视觉验收（1920×1080 截图、交互）在 D7 收尾由用户确认；这里只守"结构不塌"。
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { DesignerProvider } from './designerState';
import { createDesignerState } from './state';
import MenuPanel from './shell/MenuPanel';
import CanvasToolbar from './shell/CanvasToolbar';
import RightPanel from './shell/RightPanel';
import { PANEL_COMPONENTS } from './panels';
import TableView from './components/table/TableView';
import StructTree from './components/tree/StructTree';
import { FormRuntime } from '../runtime/FormRuntime';
import { getRuleTree } from './utils';

const t = (key: string) => key;

function makeBundle() {
  try {
    return makeBundleInner();
  } catch (e: any) {
    console.error('MAKE_BUNDLE_FAIL', e && e.stack);
    throw e;
  }
}

/** getRuleTree 读运行时的 rule.__fc__.id；SSR/测试里造一份最小 ctx */
function stubCtx(children: any[], prefix = '') {
  (children || []).forEach((rule: any, index: number) => {
    if (!rule || typeof rule !== 'object') return;
    rule.__fc__ = { id: prefix + index };
    stubCtx(rule.children || [], prefix + index + '-');
  });
}

function makeBundleInner() {
  const bundle: any = createDesignerState({}, { t });
  bundle.setRule([
    { type: 'input', field: 'name', title: '姓名', props: { placeholder: '请输入' } },
    { type: 'input', field: 'city', title: '城市', props: {} },
  ]);
  stubCtx(bundle.state.dragForm.rule[0].children);
  const dragTool = bundle.state.dragForm.rule[0].children[0];
  const rule = dragTool.children[0];
  bundle.state.treeInfo = getRuleTree(bundle.state.dragForm.rule[0].children);
  bundle.toolActive(rule);
  return bundle;
}

function apiOf(bundle: any) {
  return {
    ...bundle.state,
    t,
    getConfig: bundle.getConfig,
    configFormOrderStyle: bundle.configFormOrderStyle,
    triggerActive: bundle.triggerActive,
    toolHandle: bundle.toolHandle,
    updateTree: bundle.updateTree,
    getPermission: bundle.getPermission,
    handleSortBefore: bundle.handleSortBefore,
    handleSortAfter: bundle.handleSortAfter,
    addOperationRecord: bundle.addOperationRecord,
    customActive: bundle.customActive,
    clearActiveRule: bundle.clearActiveRule,
  } as any;
}

const wrap = (bundle: any, node: any) =>
  createElement(DesignerProvider, { state: apiOf(bundle) }, node);

describe('form-create D7 集成渲染', () => {
  // @cost ~40ms
  it('左菜单：渲染 43 个物料的分组与物料项', () => {
    const bundle = makeBundle();
    const html = renderToStaticMarkup(wrap(bundle, createElement(MenuPanel, { designer: bundle })));
    expect(html).toContain('_fc-l');
    expect(html).toContain('_fc-l-group');
    expect(html).toContain('_fc-l-item');
    expect(html).toContain('com.input.name');
  });

  // @cost ~30ms
  it('画布工具条：设备切换/撤销重做/预览/清空/录入数据开关', () => {
    const bundle = makeBundle();
    const html = renderToStaticMarkup(wrap(bundle, createElement(CanvasToolbar, { designer: bundle })));
    expect(html).toContain('devices');
    expect(html).toContain('icon-pre-step');
    expect(html).toContain('icon-preview');
    expect(html).toContain('props.inputData');
  });

  // @cost ~60ms
  it('右栏：类型选择/名称/隐藏开关 + 规则/属性/样式/校验区块', () => {
    const bundle = makeBundle();
    const html = renderToStaticMarkup(
      wrap(bundle, createElement(RightPanel, { designer: bundle, panels: PANEL_COMPONENTS })),
    );
    expect(html).toContain('_fc-r');
    expect(html).toContain('designer.type');
    expect(html).toContain('designer.name');
    expect(html).toContain('_fc-r-config');
    expect(html).toContain('_fd-config-base');
    expect(html).toContain('_fd-config-validate');
  });

  // @cost ~40ms
  it('TableView：渲染单元格、行列把手与内嵌 DragBox', () => {
    const rule: any = { row: 1, col: 2, style: {}, class: {}, layout: [] };
    const html = renderToStaticMarkup(
      wrap(
        makeBundle(),
        createElement(TableView, {
          rule,
          border: true,
          formCreateInject: {
            children: [{ _fc_id: 'r1', slot: '0:0', type: 'input', props: {} }],
            rule: { props: {} },
          },
          fcSlots: {
            '0:0': () => createElement('span', { key: 'r1', className: 'cell-a' }, 'A'),
          },
        }),
      ),
    );
    expect(html).toContain('_fd-table-view');
    expect(html).toContain('_fd-table-col-handle');
    expect(html).toContain('_fd-drag-box');
    expect(html).toContain('cell-a');
  });

  // @cost ~30ms
  it('StructTree：按 treeInfo 渲染节点标题', () => {
    const bundle = makeBundle();
    const html = renderToStaticMarkup(wrap(bundle, createElement(StructTree, {})));
    expect(html).toContain('_fd-tree-block');
    expect(html).toContain('姓名');
    expect(html).toContain('城市');
  });

  // @cost ~60ms
  it('FormRuntime：文本/日期/多行组合的规则对象都能渲染（设计器预览样本）', () => {
    const html = renderToStaticMarkup(
      createElement(FormRuntime, {
        conf: { form: { layout: 'vertical' } } as any,
        fields: [
          { type: 'input', field: 'a', title: '报名编号' },
          { type: 'datePicker', field: 'b', title: '报名日期' },
          { type: 'textarea', field: 'c', title: '备注' },
        ] as any,
      }),
    );
    expect(html).toContain('报名编号');
    expect(html).toContain('报名日期');
    expect(html).toContain('备注');
  });

  // @cost ~50ms
  it('FormRuntime：已解析的规则对象也能渲染（预览场景）', () => {
    const html = renderToStaticMarkup(
      createElement(FormRuntime, {
        conf: { form: { layout: 'horizontal' } } as any,
        fields: [{ type: 'input', field: 'name', title: '姓名', props: {} }] as any,
      }),
    );
    expect(html).toContain('姓名');
    expect(html).toContain('ant-input');
  });

  // @cost ~50ms
  it('FormRuntime：conf/fields 直接渲染出字段与标签', () => {
    const conf = JSON.stringify({ form: { layout: 'vertical' }, submitBtn: false });
    const fields = [
      JSON.stringify({ type: 'input', field: 'name', title: '姓名', props: { placeholder: '请输入' } }),
      JSON.stringify({ type: 'input', field: 'code', title: '编号', props: {} }),
    ];
    const html = renderToStaticMarkup(
      createElement(FormRuntime, { conf, fields }),
    );
    expect(html).toContain('form');
    expect(html).toContain('姓名');
    expect(html).toContain('编号');
    expect(html).toContain('ant-input');
  });
});
