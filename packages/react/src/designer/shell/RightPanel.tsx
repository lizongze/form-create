/**
 * 右栏（`FcDesigner.vue` 的 `._fc-r`，D5d）：组件属性 / 表单配置两个页签。
 *
 * 组件页签：类型选择（TypeSelect）、名称（可复制/自动生成，config.nameReadonly 控制只读）、
 * 隐藏开关，以及按 `configFormOrder` 排布的 5 个区块（base/props/style/event/validate）。
 * 表单页签：表单级配置面板（FormPanel）。
 * 面板本体在 `panels.tsx`（D5b-2），事件区用 `EventConfig` 组件。
 */
import { Divider, Input, Switch } from 'antd';
import { useEffect, useRef, useState } from 'react';

/** antd 的 Divider 不接受 id（上游用它做锚点），这里包一层容器保留锚点 */
function SectionDivider(props: { id?: string; children?: any }) {
  return (
    <div id={props.id}>
      <Divider>{props.children}</Divider>
    </div>
  );
}

import EventConfig from '../components/EventConfig';
import PropsInput from '../components/PropsInput';
import TabChildren from '../components/TabChildren';
import TypeSelect from '../components/TypeSelect';
import Warning from '../components/Warning';

export interface RightPanelProps {
  designer: any;
  panels: Record<string, any>;
}

/** 右栏宽度范围：比默认 320 窄一点也行，宽到 760（再宽会把画布挤没） */
export function clampRightWidth(width: number): number {
  const viewportMax =
    typeof window !== 'undefined' && window.innerWidth ? Math.max(320, window.innerWidth - 360) : 760;
  return Math.min(Math.max(240, Math.round(Number(width) || 320)), Math.min(760, viewportMax));
}

export function RightPanel(props: RightPanelProps) {
  const { designer, panels } = props;
  const state = designer.state;
  const t = state.t;
  const config = (key: string, def?: any) => designer.getConfig(key, def);
  const [width, setWidth] = useState(() => clampRightWidth(Number(state.rightWidth) || 320));
  const dragRef = useRef<{ startX: number; startWidth: number; moved: boolean } | null>(null);

  useEffect(() => {
    // 组件卸载（收起）时清掉拖拽期的全局副作用
    return () => {
      dragRef.current = null;
      if (typeof document !== 'undefined') document.body.classList.remove('_fc-r-resizing');
    };
  }, []);

  if (state.hiddenRight) return null;
  if (config('showConfig') === false) return null;

  const showPropsTab = !!state.activeRule || state.customForm.isShow || config('showFormConfig') === false;
  const showFormTab = config('showFormConfig') !== false;
  const activeTab = state.activeTab;

  // PANEL_COMPONENTS 的键是区块名（base/props/style/validate/form），不是组件名
  const BasePanel = panels.base;
  const PropsPanel = panels.props;
  const StylePanel = panels.style;
  const ValidatePanel = panels.validate;
  const FormPanel = panels.form;

  const configAreas = {
    gridTemplateAreas: designer.configFormOrderStyle(),
    // 列宽跟随面板宽度（原来固定 280px，拖动加宽后表单不会跟着变宽）
    gridTemplateColumns: 'minmax(0, 1fr)',
  } as any;

  /** 按住左侧收起按钮拖动 = 调面板宽度；不移动直接松开 = 收起面板（保持原行为） */
  const startResize = (event: any) => {
    if (event.button !== 0 && event.button !== undefined) return;
    event.preventDefault?.();
    const startX = event.clientX;
    const startWidth = width;
    dragRef.current = { startX, startWidth, moved: false };
    if (typeof document !== 'undefined') document.body.classList.add('_fc-r-resizing');

    const onMove = (ev: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const delta = drag.startX - ev.clientX;
      if (!drag.moved && Math.abs(delta) <= 3) return;
      drag.moved = true;
      const next = clampRightWidth(drag.startWidth + delta);
      state.rightWidth = next;
      setWidth(next);
    };
    const onUp = () => {
      const drag = dragRef.current;
      dragRef.current = null;
      if (typeof document !== 'undefined') document.body.classList.remove('_fc-r-resizing');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (drag && !drag.moved) {
        state.hiddenRight = true;
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const ruleTitle = (rule: any) =>
    rule && rule.warning ? <Warning tooltip={rule.warning}>{rule.title}</Warning> : rule && rule.title;

  return (
    <div className="_fc-r" style={{ width, flex: `0 0 ${width}px` }}>
      <div
        className="_fc-r-close"
        title={t('designer.resize') || '拖动调整宽度，点击收起'}
        onPointerDown={startResize}
      >
        <i className="fc-icon icon-arrow" />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div className="_fc-r-tabs" style={{ height: 'auto' }}>
          {showPropsTab ? (
            <div
              className={'_fc-r-tab' + (activeTab === 'props' ? ' active' : '')}
              onClick={() => {
                if (state.activeTab === 'props' && state.activeRule) {
                  // 再次点击已激活页签 = 收起右栏（与上游关闭按钮等效，点击目标更大）
                  state.hiddenRight = true;
                  return;
                }
                state.activeTab = 'props';
              }}
            >
              {t('designer.component')}
            </div>
          ) : null}
          {showFormTab ? (
            <div
              className={
                '_fc-r-tab' + (activeTab === 'form' && (!!state.activeRule || state.customForm.isShow) ? ' active' : '')
              }
              onClick={() => {
                if (state.activeTab === 'form') {
                  state.hiddenRight = true;
                  return;
                }
                state.activeTab = 'form';
              }}
            >
              {t('designer.form')}
            </div>
          ) : null}
        </div>
        {showFormTab ? (
          <div className="_fc-r-tab-form" style={{ display: activeTab === 'form' ? 'block' : 'none' }}>
            <FormPanel designer={designer} />
          </div>
        ) : null}
        <div className="_fc-r-tab-props" style={{ display: activeTab === 'props' ? 'block' : 'none' }}>
          <div className="_fc-r-tools-close" onClick={() => designer.clearActiveRule()}>
            <i className="fc-icon icon-add2" />
          </div>
          {state.activeRule || (state.customForm.config && (state.customForm.config.name || state.customForm.config.label)) ? (
            <>
              <p className="_fc-r-title">{t('designer.type')}</p>
              <TypeSelect disabled={state.activePermission.switchType === false} />
              {state.activePermission.name !== false &&
              state.activeRule &&
              state.activeRule._menu &&
              state.activeRule._menu.aide !== true &&
              config('showComponentName') !== false ? (
                <>
                  <p className="_fc-r-title">
                    <Warning tooltip={t('warning.name')}>{t('designer.name')}</Warning>
                  </p>
                  <Input
                    size="small"
                    className="_fc-r-name-input"
                    value={state.activeRule.name}
                    readOnly={config('nameReadonly') !== false}
                    onChange={(e) => {
                      state.activeRule.name = e.target.value.trim();
                      designer.changeName();
                    }}
                    suffix={
                      <>
                        <i className="fc-icon icon-group" onClick={() => designer.copyName()} />
                        <i className="fc-icon icon-auto" onClick={() => designer.updateName()} />
                      </>
                    }
                  />
                </>
              ) : null}
              {state.activeRule ? (
                <div className="_fd-ci">
                  <div className="_fd-ci-label">{t('props.hide')}</div>
                  <div className="_fd-ci-con">
                    <Switch
                      size="small"
                      checked={!!state.activeRule._hidden}
                      onChange={() => designer.toolHidden(state.activeRule)}
                    />
                  </div>
                </div>
              ) : null}
              {/* 容器类物料（标签页）的子节点列表：商业版能力，上游设计器没有 */}
              {state.activeRule && state.activeRule._menu && state.activeRule._menu.children === 'aTabPane' ? (
                <TabChildren designer={designer} />
              ) : null}
            </>
          ) : null}
          <div className="_fc-r-config" style={configAreas}>
            <div style={{ gridArea: 'base' }}>
              {state.baseForm.isShow ? <SectionDivider id="_fd-config-base">{t('designer.rule')}</SectionDivider> : null}
              {state.baseForm.isShow ? <BasePanel designer={designer} /> : null}
            </div>
            <div style={{ gridArea: 'props' }}>
              {state.propsForm.isShow ? (
                <SectionDivider id="_fd-config-props">
                  {t('designer.props')}
                  {state.activeRule && config('showCustomProps', true) ? <PropsInput /> : null}
                </SectionDivider>
              ) : null}
              {state.propsForm.isShow ? <PropsPanel designer={designer} /> : null}
            </div>
            <div style={{ gridArea: 'style' }}>
              {state.styleForm.isShow ? <SectionDivider id="_fd-config-style">{t('designer.style')}</SectionDivider> : null}
              {state.styleForm.isShow ? <StylePanel designer={designer} /> : null}
            </div>
            <div style={{ gridArea: 'event' }}>
              {state.eventShow ? <SectionDivider id="_fd-config-event">{t('designer.event')}</SectionDivider> : null}
              {state.eventShow ? (
                <EventConfig
                  eventName={(state.activeRule && state.activeRule._menu.event) || []}
                  componentName={(state.activeRule && state.activeRule._menu.name) || ''}
                  value={(state.activeRule && state.activeRule._on) || {}}
                  onChange={(on: any) => designer.changeEvent(on)}
                />
              ) : null}
            </div>
            {state.activeRule ? (
              <div style={{ gridArea: 'validate' }}>
                {state.validateForm.isShow ? (
                  <SectionDivider id="_fd-config-validate">{t('designer.validate')}</SectionDivider>
                ) : null}
                {state.validateForm.isShow ? <ValidatePanel designer={designer} /> : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export default RightPanel;
