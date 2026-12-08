/**
 * 预览弹窗（`FcDesigner.vue` 的 `._fd-preview-dialog`，D5d）。
 *
 * 四个页签：表单模式（真实渲染）/ 组件模式 / HTML 模式 / SQL 模式。
 * 源码页签带复制按钮；上游用 highlight.js 高亮，本仓未引入该依赖，直接展示源码（差异已记录）。
 *
 * 表单模式走 `createRuntimeForm`（内部是运行时实例 viewForm）直接挂到宿主 div：
 * Modal 内再套 FcForm 受挂载时序影响会偶发空白，这条路径更稳定；
 * 用 viewForm 而不是 designerForm，预览才不会带出画布专用组件（如「表单项」的虚线框与拖拽提示）。
 */
import { useEffect, useRef, useState } from 'react';

import { Modal, Tabs } from 'antd';

import { createRuntimeForm } from '../../runtime/create';

export interface PreviewModalProps {
  designer: any;
  previewSlots?: Record<string, any>;
}

export function PreviewModal(props: PreviewModalProps) {
  const { designer } = props;
  const state = designer.state;
  const t = state.t;
  const preview = state.preview;
  const visible = !!preview.state;
  const status = state.previewStatus;

  // 注意：所有 hooks 必须在任何 return 之前调用（弹窗开关会让本组件多次渲染）
  const [mounted, setMounted] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible) setMounted(false);
  }, [visible]);

  useEffect(() => {
    // 组件/HTML/SQL 页签下线后，历史状态里残留的 previewStatus 统一回到「表单模式」
    if (visible && status !== 'form') state.previewStatus = 'form';
  }, [visible, status]);

  useEffect(() => {
    const host = hostRef.current;
    if (!visible || !mounted || status !== 'form' || !host) return;
    host.innerHTML = '';
    // create() 内部用 flushSync 同步渲染，不能在 effect 里直接调用（React 会告警并可能抛错）
    const timer = setTimeout(() => {
      try {
        const option: any = { ...(preview.option || {}) };
        // 预览里的主按钮与画布顶部「保存」一致：文案用保存，点击走设计器的 save（页面再弹保存确认框）
        option.submitBtn = {
          ...(option.submitBtn || {}),
          innerText: t('props.save') || '保存',
          click: () => {
            if (designer.save) designer.save();
            else if (designer.handleSave) designer.handleSave();
          },
        };
        const api = createRuntimeForm(preview.rule || [], { ...option, el: host });
        if (api) preview.api = api;
      } catch (e) {
        // 预览失败不应影响弹窗本身
        // eslint-disable-next-line no-console
        console.error('[form-create designer] preview render failed', e);
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      if (host) host.innerHTML = '';
    };
  }, [visible, mounted, status, preview.key]);

  if (!visible) return null;

  const config = (key: string, def?: any) => designer.getConfig(key, def);

  // 暂时只保留「表单模式」：生成组件 / 生成 HTML / 生成 SQL 先下线（源码与导出逻辑保留，恢复时放开即可）
  const tabs = [
    { key: 'form', label: t('form.formMode'), visible: config('showPreviewForm', true) !== false },
  ].filter((tab) => tab.visible);

  const source = status === 'component' ? preview.component : status === 'html' ? preview.html : preview.sql;

  return (
    <Modal
      className="_fd-preview-dialog"
      open
      width="80%"
      centered
      destroyOnHidden
      footer={null}
      afterOpenChange={(open) => setMounted(open)}
      onCancel={() => {
        if (designer.closePreview) designer.closePreview();
      }}
    >
      {tabs.length > 1 ? (
        <Tabs
          className="_fd-preview-tabs"
          activeKey={status}
          onChange={(key) => {
            state.previewStatus = key;
          }}
          items={tabs.map((tab) => ({ key: tab.key, label: tab.label }))}
        />
      ) : null}
      {['component', 'html', 'sql'].indexOf(status) > -1 ? (
        <div className="_fd-preview-copy" onClick={() => designer.copyCode(String(source || ''))}>
          <i className="fc-icon icon-copy" />
        </div>
      ) : null}
      {status === 'form' ? (
        <div ref={hostRef} className="_fd-preview-form" />
      ) : (
        <pre className="_fd-preview-code">
          <code>{String(source || '')}</code>
        </pre>
      )}
    </Modal>
  );
}

export default PreviewModal;
