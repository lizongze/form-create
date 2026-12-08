// @vitest-environment jsdom
/**
 * 「表单项」容器（`fcFormItem`）在设计态与运行时的分流。
 *
 * 回归的缺陷：填报 / 预览用的是 `designerForm`（画布实例），于是「表单项」渲染成了设计态视图
 * （虚线框 + 「拖拽左侧列表中的组件到此处」），且因为运行时规则没有 DragBox 包装，空态计数
 * 误判为 0，有子字段也显示提示文案。
 *
 * 约定：运行时（预览弹窗 / FormRuntime / 填报 / 单据详情）一律走 `runtime/create` 的
 * `createRuntimeForm`（内部是 viewForm）；`designerForm` 只给画布与属性面板用。
 */
import { afterEach, describe, expect, it } from 'vitest';

import { installDomShims } from '../antd/testEnv';
import antdFormCreate from '../antd';
import { createRuntimeForm } from '../runtime/create';
import { designerForm } from './utils/form';
// 触发设计态组件注册（addComponent('fcFormItem', FcFormItem, FormItemView)）
import './components';

installDomShims();

const RUNTIME_RULE = [
  {
    type: 'fcFormItem',
    props: { label: '表单项' },
    children: [{ type: 'input', field: 'name', title: '输入框' }],
  },
];

const EMPTY_RULE = [{ type: 'fcFormItem', props: { label: '表单项' }, children: [] }];

let mounted: any[] = [];

function mountDesigner(rule: any[]) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const api = designerForm.create(rule, { el: host, submitBtn: false, resetBtn: false });
  mounted.push(api);
  return host;
}

function mountRuntime(rule: any[]) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const api = createRuntimeForm(rule, { el: host, submitBtn: false, resetBtn: false });
  mounted.push(api);
  return host;
}

afterEach(() => {
  mounted.forEach((api) => {
    try {
      api && typeof api.__unmount === 'function' && api.__unmount();
    } catch {
      /* ignore */
    }
  });
  mounted = [];
  document.body.innerHTML = '';
});

describe('fcFormItem：运行时与设计态分流', () => {
  // @cost ~120ms
  it('适配层自带运行时组件（不依赖设计器模块是否加载）', () => {
    expect(antdFormCreate().component('fcFormItem')).toBeTruthy();
  });

  // @cost ~200ms
  it('运行时入口渲染 antd Form.Item 容器：无虚线框、无拖拽提示', () => {
    const host = mountRuntime(RUNTIME_RULE);

    expect(host.querySelector('.fc-form-item-container')).toBeTruthy();
    expect(host.textContent).toContain('表单项');
    expect(host.textContent).toContain('输入框');
    expect(host.querySelector('._fd-form-item-design')).toBeNull();
    expect(host.querySelector('._fd-form-item-empty')).toBeNull();
    expect(host.textContent).not.toContain('拖拽左侧列表中的组件到此处');
  });

  // @cost ~200ms
  it('designerForm（画布）空容器仍显示设计态视图与拖拽提示', () => {
    const host = mountDesigner(EMPTY_RULE);

    expect(host.querySelector('._fd-form-item-design')).toBeTruthy();
    expect(host.textContent).toContain('拖拽左侧列表中的组件到此处');
  });

  // @cost ~200ms
  it('designerForm 拿到运行时形态的规则时，有子字段就不再显示拖拽提示', () => {
    const host = mountDesigner(RUNTIME_RULE);

    expect(host.querySelector('._fd-form-item-design')).toBeTruthy();
    expect(host.textContent).not.toContain('拖拽左侧列表中的组件到此处');
  });
});
