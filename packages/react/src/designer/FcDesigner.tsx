/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/FcDesigner.vue` 的模板部分
 * （2,647 行中的 `<template>` 395 行）；状态与 methods 在 `state.ts`（D5a–D5c）。
 *
 * 结构对照（类名保持上游不变，样式直接复用 `style/index.css`）：
 * ```
 * ._fc-designer
 * ├── ._fc-l-menu   左侧模块条：组件 / 语言 / JSON（AI 面板按需求不接）
 * ├── ._fc-l        左栏：菜单分组（物料）/ 树（StructTree，待 D4c）/ JSON 预览 / 语言配置
 * ├── ._fc-m        画布：工具条（设备、撤销重做、保存、预览、清空、录入数据开关）
 * │                + ._fc-m-drag[device]（DragForm 或数据录入 ViewForm）
 * └── ._fc-r        右栏：组件属性（TypeSelect/名称/隐藏 + base/props/style/event/validate）/ 表单配置
 * ```
 * 预览弹窗与「录入数据」模式照上游行为；预览代码为源码字符串（未接 highlight.js）。
 *
 * 与上游的差异（均已记录，非静默省略）：
 * - AI 面板（`activeModule==='ai'`）不接（用户明确不做）；
 * - 物料面板拖拽 DndContext 接线在 D6b（当前为点击添加；`DragBox` 已具备容器内排序）；
 * - 树面板在 D4c 的 `StructTree`/`FcTree` 到位后替换占位；
 * - Vue 具名插槽 `header`/`handle`/预览插槽 → React props（header/handle/previewSlots）。
 */
import { Layout } from 'antd';
import { registerDesignerComponents } from './components';
import { observer } from 'mobx-react-lite';
import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import type { ReactNode } from 'react';

import { DesignerProvider } from './designerState';
import type { DesignerState } from './designerState';
import { createDesignerState } from './state';
import type { DesignerConfig } from './state';
import { PANEL_COMPONENTS } from './panels';
import { designerForm, default as viewForm } from './utils/form';
import ZhCn from './locale/zh-cn';
import En from './locale/en';
import { translate } from './utils';
import MenuPanel from './shell/MenuPanel';
import LeftModuleBar from './shell/LeftModuleBar';
import CanvasToolbar from './shell/CanvasToolbar';
import RightPanel from './shell/RightPanel';
import PreviewModal from './shell/PreviewModal';
import { DesignerDragProvider } from './components/drag/DragProvider';
import { FcxContext } from './components/drag/DragTool';
import './styles';

const DragForm = designerForm.$form();
const ViewForm = viewForm.$form();

export interface FcDesignerProps {
  menu?: any[];
  height?: number | string;
  config?: DesignerConfig;
  mask?: boolean;
  locale?: any;
  handle?: any[];
  header?: ReactNode;
  footerHandle?: ReactNode;
  previewSlots?: Record<string, ReactNode>;
  onActive?: (rule: any) => void;
  onCreate?: (rule: any) => void;
  onCopy?: (rule: any) => void;
  onDelete?: (rule: any) => void;
  onDrag?: (payload: any) => void;
  onSave?: (payload: { rule: string; options: string }) => void;
  onClear?: () => void;
  onChangeDevice?: (device: string) => void;
  onCopyRule?: (payload: any) => void;
  onPasteRule?: (payload: any) => void;
  onSortUp?: (payload: any) => void;
  onSortDown?: (payload: any) => void;
  onPreviewSubmit?: (...args: any[]) => void;
  onPreviewReset?: (...args: any[]) => void;
  onInputData?: (data: any) => void;
  onChangeField?: (payload: any) => void;
}

export interface FcDesignerRef {
  getOption: () => Record<string, any>;
  setOption: (opt: any) => void;
  getRule: () => any[];
  setRule: (rules: any) => void;
  getJson: () => string;
  getHtml: () => string;
  getSQL: () => any[];
  getFormData: () => Record<string, any>;
  setFormData: (data: any) => void;
  addComponent: (component: any) => void;
  addDragRule: (component: any) => void;
  addMenu: (menu: any) => void;
  setMenuItem: (name: string, list: any[]) => void;
  appendMenuItem: (name: string, item: any) => void;
  removeMenuItem: (item: any) => void;
  undo: () => void;
  redo: () => void;
  save: () => void;
  openPreview: () => void;
  clearDragRule: () => void;
  toolHandle: (rule: any, event: string) => void;
  toolHidden: (rule: any) => void;
  triggerActive: (rule: any) => void;
  setDevice: (device: string) => void;
  setBaseRuleConfig: (...args: any[]) => void;
  setComponentRuleConfig: (...args: any[]) => void;
  setValidateRuleConfig: (...args: any[]) => void;
  setFormRuleConfig: (...args: any[]) => void;
  refreshSQL: () => void;
  getSQLDiff: (oldSql?: any) => any[];
}

function emitToProps(props: FcDesignerProps, event: string, payload?: any) {
  const map: Record<string, keyof FcDesignerProps> = {
    active: 'onActive',
    create: 'onCreate',
    copy: 'onCopy',
    delete: 'onDelete',
    drag: 'onDrag',
    save: 'onSave',
    clear: 'onClear',
    changeDevice: 'onChangeDevice',
    copyRule: 'onCopyRule',
    pasteRule: 'onPasteRule',
    sortUp: 'onSortUp',
    sortDown: 'onSortDown',
    previewSubmit: 'onPreviewSubmit',
    previewReset: 'onPreviewReset',
    inputData: 'onInputData',
    changeField: 'onChangeField',
  };
  const key = map[event];
  const fn = key ? (props[key] as any) : null;
  if (typeof fn === 'function') fn(payload);
}

// 设计器专属组件（FieldInput/LanguageInput/样式面板等）必须在面板创建前注册
registerDesignerComponents();

export const FcDesigner = observer(
  forwardRef<FcDesignerRef, FcDesignerProps>(function FcDesigner(props, ref) {
    const configRef = useRef(props.config || {});
    configRef.current = props.config || {};

    const bundleRef = useRef<any>(null);
    const localeRef = useRef(props.locale);
    localeRef.current = props.locale;

    if (!bundleRef.current) {
      const tfn = (path: string, option?: any) => {
        const locale = localeRef.current;
        if (locale && typeof locale.t === 'function') return locale.t(path, option);
        const name = typeof locale === 'string' ? locale : locale && locale.name;
        return translate(path, option, name === 'en' ? En : ZhCn);
      };
      bundleRef.current = createDesignerState(configRef.current, {
        t: tfn,
        locale: localeRef.current,
        emit: (event: string, payload?: any) => emitToProps(props, event, payload),
      });
    }

    const bundle = bundleRef.current;
    // 调试/自动化验收入口（仅开发环境）
    if (typeof window !== 'undefined' && (import.meta as any).env && (import.meta as any).env.DEV) {
      (window as any).__fcDesigner = bundle;
    }
    const state = bundle.state;

    // 供面板组件使用的 designer 上下文（getter 保证读到最新 state）
    const designerApi = useMemo<DesignerState>(() => {
      const api: any = {};
      const keys = [
        't', 'activeRule', 'activePermission', 'customForm', 'menuList', 'hiddenItem', 'hiddenMenu',
        'hiddenDragMenu', 'hiddenDragBtn', 'fieldList', 'fieldReadonly', 'formOptions', 'children',
        'bus', 'activeModule', 'activeTab', 'activeMenuTab', 'device', 'treeInfo', 'config',
        'baseForm', 'propsForm', 'styleForm', 'validateForm', 'form', 'preview', 'inputForm',
        'eventShow', 'operation', 'unloadStatus', 'dragRuleList',
      ];
      keys.forEach((key) => {
        Object.defineProperty(api, key, {
          enumerable: true,
          get: () => (key === 't' ? state.t : state[key]),
        });
      });
      [
        'getConfig', 'makeRule', 'updateTree', 'triggerActive', 'mergeRule', 'updateRuleFormData',
        'getSubFormChildren', 'getPermission', 'changeName', 'copyName', 'updateName', 'toolActive',
        'toolHidden', 'toolHandle', 'setRule', 'getRule', 'getJson', 'clearActiveRule', 'setDevice',
        'addComponent', 'addMenu', 'appendMenuItem', 'removeMenuItem', 'setMenuItem', 'clickMenu',
        'findRule', 'getTitle', 'fields', 'save', 'openPreview', 'refreshSQL', 'getSQLDiff',
        'getOptions', 'getOption', 'setOption', 'getDescription', 'getFormDescription',
        'getSubFormDescription', 'bindHotkey', 'bindPaste', 'undo', 'redo', 'changeEvent',
        'handleChange', 'baseChange', 'propChange', 'styleChange', 'validateChange',
        'customFormChange', 'formOptChange', 'formMounted', 'configFormOrderStyle',
        'dragMenu', 'dragAdd', 'dragEnd', 'dragStart', 'dragUnchoose', 'dragPut', 'checkAllowDrag',
        'addOperationRecord', 'inputSave', 'inputReset', 'inputClear', 'openInputData',
        'getParent', 'handleSortBefore', 'handleSortAfter', 'customActive', 'getTreeInfo',
        'refreshCanvas', 'refreshCanvasTree',
      ].forEach((key) => {
        Object.defineProperty(api, key, {
          enumerable: true,
          get: () => bundle[key],
        });
      });
      return api as DesignerState;
    }, [bundle, state]);

    useImperativeHandle(ref, () => ({
      getOption: () => bundle.getOption(),
      setOption: (opt: any) => bundle.setOption(opt),
      getRule: () => bundle.getRule(),
      setRule: (rules: any) => bundle.setRule(rules),
      getJson: () => bundle.getJson(),
      getHtml: () => bundle.getHtml(),
      getSQL: () => bundle.getSQL(),
      getFormData: () => bundle.getFormData(),
      setFormData: (data: any) => bundle.setFormData(data),
      addComponent: (component: any) => bundle.addComponent(component),
      addDragRule: (component: any) => bundle.addComponent(component),
      addMenu: (menu: any) => bundle.addMenu(menu),
      setMenuItem: (name: string, list: any[]) => bundle.setMenuItem(name, list),
      appendMenuItem: (name: string, item: any) => bundle.appendMenuItem(name, item),
      removeMenuItem: (item: any) => bundle.removeMenuItem(item),
      undo: () => bundle.undo(),
      redo: () => bundle.redo(),
      save: () => bundle.save(),
      openPreview: () => bundle.openPreview(),
      clearDragRule: () => bundle.clearDragRule(),
      toolHandle: (rule: any, event: string) => bundle.toolHandle(rule, event),
      toolHidden: (rule: any) => bundle.toolHidden(rule),
      triggerActive: (rule: any) => bundle.triggerActive(rule),
      setDevice: (device: string) => bundle.setDevice(device),
      setBaseRuleConfig: (...args: any[]) => bundle.setBaseRuleConfig(...args),
      setComponentRuleConfig: (...args: any[]) => bundle.setComponentRuleConfig(...args),
      setValidateRuleConfig: (...args: any[]) => bundle.setValidateRuleConfig(...args),
      setFormRuleConfig: (...args: any[]) => bundle.setFormRuleConfig(...args),
      refreshSQL: () => bundle.refreshSQL(),
      getSQLDiff: (oldSql?: any) => bundle.getSQLDiff(oldSql),
    }));

    const heightStyle = props.height
      ? { height: typeof props.height === 'number' ? `${props.height}px` : props.height, flex: 'initial' as const }
      : undefined;

    const dragOption = state.formOptions;

    // 关键：observer 只追踪“本组件渲染时读过”的 observable。MenuPanel/RightPanel 是子组件，
    // 它们自己读 activeMenuTab/activeTab 不足以在父组件不重渲染时刷新，所以这里显式读取这些 UI 状态，
    // 让「组件/大纲」页签与右栏页签切换、录入数据开关等都能触发整棵树重渲染。
    const uiSnapshot = [
      state.activeMenuTab,
      state.activeTab,
      state.activeModule,
      state.preview.state,
      state.inputForm.state,
      state.hiddenLeft,
      state.hiddenRight,
      state.device,
      state.activeRule,
      state.activeId,
      state.version,
    ];

    return (
      <DesignerProvider state={designerApi}>
        <DesignerDragProvider designer={designerApi}>
        <FcxContext.Provider
          value={{
            active: state.activeId || '',
            setActive: (next: string) => {
              state.activeId = next;
            },
          }}
        >
        <Layout data-ui={uiSnapshot.length} className="_fc-designer" hasSider style={{ ...heightStyle, flexDirection: 'row' }}>
          <LeftModuleBar designer={bundle} />
          <MenuPanel designer={bundle} />
          <Layout className="_fc-m">
            <CanvasToolbar
              designer={bundle}
              handle={props.handle}
              footerHandle={props.footerHandle}
              header={props.header}
            />
            <Layout.Content className="_fc-m-con">
              <div
                className={'_fc-m-drag ' + (state.device || 'pc')}
                style={
                  {
                    ['--fc-drag-empty' as any]: "'" + state.t('designer.dragEmpty') + "'",
                    ['--fc-child-empty' as any]: "'" + state.t('designer.childEmpty') + "'",
                  } as any
                }
              >
                {state.inputForm.state ? (
                  <div className="_fc-m-input">
                    <ViewForm
                      key={state.inputForm.key}
                      rule={state.inputForm.rule}
                      option={state.inputForm.option}
                      onReady={(api: any) => {
                        state.inputForm.api = api;
                      }}
                    />
                  </div>
                ) : (
                  <DragForm
                    rule={state.dragForm.rule}
                    option={dragOption}
                    onReady={(api: any) => {
                      state.dragForm.api = api;
                    }}
                  />
                )}
              </div>
              {state.inputForm.state ? (
                <div className="_fc-m-input-handle">
                  <button type="button" onClick={() => bundle.inputClear()}>
                    {state.t('props.clear')}
                  </button>
                  <button type="button" onClick={() => bundle.inputReset()}>
                    {state.t('props.reset')}
                  </button>
                  <button type="button" onClick={() => bundle.inputSave()}>
                    {state.t('props.save')}
                  </button>
                </div>
              ) : null}
            </Layout.Content>
          </Layout>
          <RightPanel designer={bundle} panels={PANEL_COMPONENTS} />
          {state.hiddenLeft ? (
            <div className="_fc-l-open" title="展开组件面板" onClick={() => { state.hiddenLeft = false; }}>
              <i className="fc-icon icon-arrow" />
            </div>
          ) : null}
          {state.hiddenRight ? (
            <div className="_fc-r-open" title="展开配置面板" onClick={() => { state.hiddenRight = false; }}>
              <i className="fc-icon icon-arrow" />
            </div>
          ) : null}
          <PreviewModal designer={bundle} previewSlots={props.previewSlots} />
        </Layout>
        </FcxContext.Provider>
        </DesignerDragProvider>
      </DesignerProvider>
    );
  }),
);

FcDesigner.displayName = 'FcDesigner';

export default FcDesigner;
