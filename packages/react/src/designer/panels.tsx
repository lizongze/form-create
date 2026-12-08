/**
 * 属性面板（D5b-2）：把 `baseForm/propsForm/styleForm/validateForm/form` 五个面板渲染成 React 组件。
 *
 * 上游对应 `FcDesigner.vue` 模板里的 5 个 `<DragForm v-model="xxx.value" :rule="xxx.rule" @change=...>`
 * 以及 methods 里的 `baseChange/propChange/styleChange/validateChange/formOptChange`。
 *
 * React 侧的接线约定：
 * - 每个面板用 `designerForm.create()` 挂到宿主 div（与 canvas 同一官方路径），`onReady` 把 api 写回 `state.xxxForm.api`；
 * - `modelValue` 与 `state.xxxForm.value` 双向：外部（updateRuleFormData）写 state，面板内改动通过
 *   `onUpdateModelValue` 回写 state；
 * - 字段变化走 `onChange`（form-create 的 `change` 事件：field, value, rule, api）→ 转给 state 的
 *   `baseChange/propChange/...`，由它们负责写规则与操作记录；
 * - `key={formKey + store.key}`：`customActive` 换表单时用 key 强制重建。
 *
 * 注意：面板里 `hidden/disabled` 的字段配置由 `state.toolActive` 通过 api 下发（`api.hidden/disabled`），
 * 这里不再重复处理，保持与上游同一职责划分。
 */
import { useEffect, useRef } from 'react';

import { designerForm } from './utils/form';
import type { DesignerStateBundle } from './state';


export type PanelKey = 'baseForm' | 'propsForm' | 'styleForm' | 'validateForm' | 'form';

export function buildPanelOptions(designer: DesignerStateBundle, extra?: Record<string, any>) {
  const updateOnBlur = designer.getConfig('updateConfigOnBlur') !== false;
  return {
    global: {
      input: updateOnBlur ? { modelEmit: 'blur' } : {},
      select: { props: { allowClear: true } },
    },
    form: { layout: 'vertical', labelAlign: 'left', labelWrap: true, size: 'small' },
    submitBtn: false,
    mounted: (fapi: any) => {
      fapi.activeRule = designer.state.activeRule;
      if (fapi.setValue) fapi.setValue(fapi.options && fapi.options.formData ? fapi.options.formData : {});
    },
    ...(extra || {}),
  };
}

/** 面板字段变化回调（与上游 @change 的参数顺序一致） */
export type PanelChangeHandler = (
  field: string,
  value: any,
  rule: any,
  fapi: any,
  oldValue?: any,
) => void;

export interface PanelFormProps {
  designer: DesignerStateBundle;
  formKey: PanelKey;
  rule: any[];
  value?: any;
  option?: any;
  disabled?: boolean;
  className?: string;
  onChangeField?: PanelChangeHandler;
  onRemoveField?: (field: string, rule: any, fapi: any) => void;
  extra?: Record<string, any>;
}

export function PanelForm(props: PanelFormProps) {
  const { designer, formKey } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<any>(null);
  const valueRef = useRef<any>(props.value);
  valueRef.current = props.value;
  const ruleCount = (props.rule || []).length;
  // 切换选中的组件时重建面板（同一类物料的规则条数相同，只靠 count 不会刷新）
  const activeId = (designer.state.activeRule && designer.state.activeRule._fc_id) || '';

  // 面板表单用 formCreate.create() 直接挂到宿主 div：
  // 与 canvas 一样走官方 create 路径，避免 Modal/面板内 FcForm 生命周期的空表单竞态。
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = '';
    const option = buildPanelOptions(designer, {
      ...(props.option || {}),
      formData: valueRef.current || {},
    });
    let api: any = null;
    const timer = setTimeout(() => {
      try {
        api = designerForm.create(
          props.rule || [],
          { ...option, el: host },
          {
            value: valueRef.current || {},
            disabled: props.disabled,
            onChange: (field: string, value: any, rule: any, fapi: any) => {
              if (props.onChangeField) props.onChangeField(field, value, rule, fapi);
            },
            onUpdateModelValue: (value: any) => {
              if (!designer.state[formKey]) designer.state[formKey] = {};
              designer.state[formKey].value = value;
            },
            onRemoveField: (field: string, rule: any, fapi: any) => {
              if (props.onRemoveField) props.onRemoveField(field, rule, fapi);
            },
            onReady: (fapi: any) => {
              apiRef.current = fapi;
              if (!designer.state[formKey]) designer.state[formKey] = {};
              designer.state[formKey].api = fapi;
              // 标记这份面板表单是为哪条规则创建的：切换选中时旧表单会被卸载，
              // 卸载过程里核心的 rmCtx 会 emit remove-field/change，必须能和「当前规则」区分开，
              // 否则会把上一个规则的字段删到新规则上（栅格布局点第二个格子变窄就是这么来的）。
              const active = designer.state.activeRule;
              fapi.__activeRuleId = active ? active._fc_id : undefined;
              // 既有 guard 查的是「面板 api 里有没有这条规则」（fapi[rule._fc_id] === rule）：
              // toolActive 写的时候新面板还没挂载，写进了上一份 api，新 api 永远查不到 → 面板改动全部被丢。
              // 这里在真实挂载完成后补登记，面板的 change 才能落到当前规则上。
              if (active) fapi[active._fc_id] = active;
            },
            ...(props.extra || {}),
          },
        );
        if (api && api.__unmount == null && api.setValue) apiRef.current = api;
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('[designer panel] render failed', e);
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      // React 提交阶段同步 unmount 会告警；挪到微任务，宿主节点随组件卸载一起被移除
      const target = api;
      if (target && typeof target.__unmount === 'function') {
        queueMicrotask(() => {
          try {
            target.__unmount();
          } catch (e) {
            /* ignore */
          }
        });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formKey, ruleCount, activeId, JSON.stringify(props.option)]);

  // 外部（updateRuleFormData）改值时，同步到面板表单
  const valueKey = JSON.stringify(props.value || {});
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !api.setValue) return;
    api.setValue(props.value || {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueKey]);

  return <div className={props.className} ref={hostRef} data-rule-count={ruleCount} />;
}

export interface PanelProps {
  designer: DesignerStateBundle;
  className?: string;
}

/** 基础信息面板（field/title/info/labelCol/control） */
export function BasePanel(props: PanelProps) {
  const d = props.designer;
  const store = d.state.baseForm || {};
  return (
    <PanelForm
      designer={d}
      formKey="baseForm"
      className={props.className || '_fd-base-form'}
      // store.rule 初始是空数组（truthy），必须判空后再回退到默认规则列表，否则基础配置渲染为空
      rule={store.rule && store.rule.length ? store.rule : d.baseRuleList}
      value={store.value}
      disabled={!store.isShow}
      onChangeField={(field, value, rule, fapi) => d.baseChange(field, value, rule, fapi)}
      onRemoveField={(field, rule, fapi) => d.propRemoveField(field, rule, fapi)}
    />
  );
}

/** 组件属性面板（物料 props() 生成的规则） */
export function PropsPanel(props: PanelProps) {
  const d = props.designer;
  const store = d.state.propsForm || {};
  return (
    <PanelForm
      designer={d}
      formKey="propsForm"
      className={props.className || '_fd-props-form'}
      rule={store.rule || []}
      value={store.value}
      disabled={!store.isShow}
      onChangeField={(field, value, rule, fapi) => d.propChange(field, value, rule, fapi)}
      onRemoveField={(field, rule, fapi) => d.propRemoveField(field, rule, fapi)}
    />
  );
}

/** 样式面板（StyleConfig + 自定义 class/id） */
export function StylePanel(props: PanelProps) {
  const d = props.designer;
  const store = d.state.styleForm || {};
  return (
    <PanelForm
      designer={d}
      formKey="styleForm"
      className={props.className || '_fd-style-form'}
      rule={store.rule && store.rule.length ? store.rule : d.styleRuleList}
      value={store.value}
      disabled={!store.isShow}
      onChangeField={(field, value, rule, fapi) => d.styleChange(field, value, rule, fapi)}
      onRemoveField={(field, rule, fapi) => d.propRemoveField(field, rule, fapi)}
    />
  );
}

/** 校验规则面板 */
export function ValidatePanel(props: PanelProps) {
  const d = props.designer;
  const store = d.state.validateForm || {};
  return (
    <PanelForm
      designer={d}
      formKey="validateForm"
      className={props.className || '_fd-validate-form'}
      rule={store.rule && store.rule.length ? store.rule : d.validateRuleList}
      value={store.value}
      disabled={!store.isShow}
      onChangeField={(field, value, rule, fapi) => d.validateChange(field, value, rule, fapi)}
      onRemoveField={(field, rule, fapi) => d.propRemoveField(field, rule, fapi)}
    />
  );
}

/** 表单级配置面板（layout/size/labelWidth/提交重置按钮…） */
export function FormPanel(props: PanelProps) {
  const d = props.designer;
  const store = d.state.form || {};
  return (
    <PanelForm
      designer={d}
      formKey="form"
      className={props.className || '_fd-form-config'}
      rule={store.rule && store.rule.length ? store.rule : d.formRuleList}
      value={store.value}
      onChangeField={(field, value) => d.formOptChange(field, value)}
    />
  );
}

/** 事件面板容器：EventConfig 组件本身在 components/EventConfig，这里只给壳 */
export function EventPanel(props: PanelProps & { children?: any }) {
  const d = props.designer;
  if (!d.state.eventShow) return null;
  return <div className={props.className || '_fd-event-form'}>{props.children}</div>;
}

export const PANEL_COMPONENTS = {
  base: BasePanel,
  props: PropsPanel,
  style: StylePanel,
  validate: ValidatePanel,
  form: FormPanel,
  event: EventPanel,
};

export default PANEL_COMPONENTS;
