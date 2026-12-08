/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/core/manager.ts`（上游 `manager.js`，329 行）。
 *
 * antd 适配器的 manager：负责表单壳、Form.Item 包装、标题/提示、栅格、提交/重置按钮、校验桥接。
 *
 * React/antd 6 适配（与上游的对应关系写在每个方法里）：
 * - `render()` 返回 `<AntdFormShell>`，由它创建 antd `Form` 实例并挂到 `vm.refs.fcForm`；
 * - `makeWrap()` 直接产出 antd `Form.Item`（`name=ctx.id`），并按 `bindings.ts` 配好
 *   `valuePropName` / `trigger`（tree 是 `checkedKeys`/`onCheck`、switch 是 `checked`、
 *   transfer 是 `targetKeys`），校验由 antd Form 承接；
 * - 值只有两条通道、方向单一：组件事件 → `antdCompat` → `handle.setValue`（写模型并触发
 *   form-create 的 change 链路）；模型 → 视图靠 `fieldChange()` 对账写回 antd store
 *   （`setValue` / `coverValue` / `resetFields` 以及组件事件都会走它）；
 * - 不再用 antd `onValuesChange` 回写模型：那会与组件事件通道双写，且绕过 change 链路。
 * - `beforeRender()` 不再设置 `model`（antd Form 自己管理值），只拼 class。
 */
import { Button, Col, Form, Popover, Row, Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { createElement } from 'react';

import { extend, hasProperty, is, mergeProps } from '../utils';
import { bindingOf, sameView, toViewValue } from './bindings';
import getConfig from './config';
import { AntdFormShell } from './components/AntdFormShell';

/**
 * 这些自定义组件的 store 形状与模型值不同（upload 的 fileList / frame 的弹窗结果 / group、subForm 的子表单），
 * 由组件自己的 onChange 维护 store，适配层不再回推，避免两种形状互相覆盖。
 */
const SKIP_STORE_SYNC = new Set(['fcUpload', 'fcFrame', 'fcGroup', 'fcSubForm']);

/** 是否需要把模型值回推到 antd Form store（面板里的 LanguageInput / SizeInput 等自定义组件也走这里） */
function canSyncStore(key: string | undefined): boolean {
  return !SKIP_STORE_SYNC.has(String(key || ''));
}

function isTooltip(info: any) {
  return info.type === 'tooltip';
}

function isInfoText(info: any) {
  return info.render === 'text' || info.render === 'innerText';
}

function tidy(props: any, name: string) {
  if (!hasProperty(props, name)) return;
  if (is.String(props[name])) {
    props[name] = { [name]: props[name], show: true };
  }
}

function isFalse(val: any) {
  return val === false;
}

function tidyBool(opt: any, name: string) {
  if (hasProperty(opt, name) && !is.Object(opt[name])) {
    opt[name] = { show: !!opt[name] };
  }
}

function tidyRule(rule: any) {
  const _rule = { ...rule };
  delete _rule.children;
  return _rule;
}

const manager: Record<string, any> = {
  validate() {
    const form = this.form();
    return form ? form.validateFields() : Promise.resolve();
  },
  validateField(field: any) {
    const form = this.form();
    return form ? form.validateFields([field]) : Promise.resolve();
  },
  clearValidateState(ctx: any) {
    const form = this.form();
    if (form && ctx) {
      try {
        form.setFields([{ name: ctx.id, errors: [] }]);
      } catch (e) {
        console.warn(e);
      }
    }
  },
  tidyOptions(options: any) {
    ['submitBtn', 'resetBtn', 'row', 'info', 'wrap', 'col', 'title'].forEach((name) => {
      tidyBool(options, name);
    });
    return options;
  },
  tidyRule({ prop }: any) {
    tidy(prop, 'title');
    tidy(prop, 'info');
    return prop;
  },
  mergeProp(ctx: any) {
    const def: any = {
      info: {
        type: 'popover',
        render: 'html',
        placement: 'topLeft',
        icon: 'QuestionCircleOutlined',
      },
      title: {},
      col: { span: 24 },
      wrap: {},
    };
    ['info', 'wrap', 'col', 'title'].forEach((name) => {
      ctx.prop[name] = mergeProps([this.options[name] || {}, ctx.prop[name] || {}], def[name]);
    });
  },
  getDefaultOptions() {
    return getConfig();
  },
  adapterValidate(validate: any, validator: any) {
    validate.validator = (_rule: any, value: any) => {
      return new Promise((resolve, reject) => {
        const callback = (err: any) => {
          if (err) {
            reject(err);
          } else {
            resolve(undefined);
          }
        };
        return validator(value, callback);
      });
    };
    return validate;
  },
  update() {
    const form = this.options.form || {};
    this.rule = {
      props: { ...form },
      style: form.style,
      type: 'form',
    };
  },
  beforeRender() {
    const { key } = this;
    const form = this.options.form || {};
    extend(this.rule || {}, {
      key,
      class: [form.className, form.class, 'form-create', this.$handle.preview ? 'is-preview' : ''].filter(Boolean),
    });
    this.rule = this.rule || { props: {} };
    this.rule.props = { ...(this.rule.props || {}) };
  },
  /** 首次渲染时把已有值灌进 antd Form（键是 ctx.id，与 Form.Item 的 name 对齐） */
  collectInitialValues() {
    const values: Record<string, any> = {};
    Object.keys(this.$handle.ctxs || {}).forEach((id) => {
      const ctx = this.$handle.ctxs[id];
      if (ctx && ctx.input) {
        // 日期等组件要先把模型值转成视图值（字符串 → dayjs），与 fieldChange 用同一套转换
        values[id] = toViewValue(ctx.componentKey, ctx.rule.value, ctx.prop && ctx.prop.props);
      }
    });
    return values;
  },
  /** 模型值 → antd Form store：模型侧写入（setValue/coverValue/resetFields）与组件事件都靠它对齐 */
  fieldChange(ctx: any, value: any) {
    const form = this.form();
    if (!form || !ctx || !ctx.input) return;
    if (!canSyncStore(ctx.componentKey)) return;
    const view = toViewValue(ctx.componentKey, value, ctx.prop && ctx.prop.props);
    let current: any;
    try {
      current = form.getFieldValue(ctx.id);
    } catch (e) {
      // 字段尚未注册时 getFieldValue 会告警，忽略即可
      return;
    }
    if (sameView(current, view)) return;
    try {
      form.setFieldsValue({ [ctx.id]: view });
    } catch (e) {
      // 表单已卸载时忽略
    }
  },
  render(children: any) {
    if (children.slotLen() && !this.$handle.preview) {
      children.setSlot(undefined, () => this.makeFormBtn());
    }
    const slots = isFalse(this.options.row?.show) ? children.getSlots() : { default: () => this.makeRow(children) };
    return createElement(AntdFormShell, { manager: this, rule: this.rule || { props: {} }, slots });
  },
  makeWrap(ctx: any, children: any) {
    const rule = ctx.prop;
    const uni = `${this.key}${ctx.key}`;
    const col = rule.col || {};
    const isTitle = this.isTitle(rule) && rule.wrap.title !== false;
    const layout = this.rule && this.rule.props ? this.rule.props.layout : undefined;
    const cls = rule.wrap.class;
    delete rule.wrap.class;
    delete rule.wrap.title;
    const hiddenWrap = is.Undef(rule.wrap.show) ? !ctx.input : isFalse(rule.wrap.show);
    // wrap 上的 show/title 是渲染决策，不是 Form.Item 的合法 props（会落到内部 div 上告警）
    const wrapProps = tidyRule(rule.wrap || {}) as any;
    delete wrapProps.show;
    delete wrapProps.title;
    const binding = ctx.input ? bindingOf(ctx.componentKey) : undefined;
    const item = hiddenWrap
      ? children
      : createElement(
          Form.Item,
          {
            ...wrapProps,
            ...(binding ? { valuePropName: binding.valueField, trigger: binding.event } : {}),
            ...(rule.formItemProps || {}),
            name: ctx.id,
            rules: ctx.injectValidate(),
            label: isTitle ? this.makeInfo(rule, uni, ctx) : undefined,
            className: this.$render.mergeClass(cls || rule.className, 'fc-form-item'),
            key: `${uni}fi`,
            ...(layout !== 'horizontal' ? { labelCol: {}, wrapperCol: {} } : {}),
          },
          children,
        );
    return layout === 'inline' || isFalse(col) || isFalse(col.show) ? item : this.makeCol(rule, uni, [item]);
  },
  isTitle(rule: any) {
    if (this.options.form.title === false) return false;
    const title = rule.title || {};
    return !((!title.title && !title.native) || isFalse(title.show));
  },
  makeInfo(rule: any, uni: string, ctx: any) {
    const titleProp = { ...(rule.title || {}) };
    const infoProp = { ...(rule.info || {}) };
    if (this.options.form.title === false) return undefined;
    if ((!titleProp.title && !titleProp.native) || isFalse(titleProp.show)) return undefined;
    const children: any[] = [this.titleText(ctx, titleProp.title)];

    if (!isFalse(infoProp.show) && (infoProp.info || infoProp.native) && !isFalse(infoProp.icon)) {
      const infoValue = ctx.refRule?.__$info?.value;
      const iconNode = createElement(QuestionCircleOutlined);
      const contentNode = isInfoText(infoProp)
        ? infoValue == null
          ? ''
          : String(infoValue)
        : createElement('div', {
            dangerouslySetInnerHTML: { __html: infoValue == null ? '' : String(infoValue) },
          });
      const wrapper = isTooltip(infoProp)
        ? createElement(Tooltip, { title: contentNode, placement: infoProp.placement, key: `${uni}pop` }, iconNode)
        : createElement(Popover, { content: contentNode, placement: infoProp.placement, key: `${uni}pop` }, iconNode);
      children[infoProp.align !== 'left' ? 'unshift' : 'push'](wrapper);
    }

    return createElement(
      titleProp.type || 'span',
      {
        key: `${uni}tit`,
        className: this.$render.mergeClass(titleProp.class, 'fc-form-title'),
        onClick: (...args: any[]) => {
          this.$handle.targetHook(ctx, 'titleClick', { args });
        },
      },
      ...children,
    );
  },
  /**
   * 标签文案：优先按 `ctx.rule` 现算。
   *
   * `__$title` 是 MobX computed，而规则对象不是 observable，computed 不会失效 —— 设计器里改
   * 「字段名称」后规则已更新、标签却一直显示旧值。这里直接读实时规则，并按需翻译
   * `{{$t.key}}`，语义与 `__$title` 保持一致。
   */
  titleText(ctx: any, fallback?: any) {
    const rule = ctx && ctx.rule;
    const raw = rule ? (typeof rule.title === 'object' ? rule.title && rule.title.title : rule.title) : undefined;
    let text = raw == null ? fallback : raw;
    if (typeof text === 'string') {
      const match = text.match(/^\{\{\s*\$t\.(.+)\s*\}\}$/);
      if (match) {
        const api = this.$handle && this.$handle.api;
        text = api && typeof api.t === 'function' ? api.t(match[1]) : text;
      }
    }
    return text;
  },
  makeCol(rule: any, uni: string, children: any[]) {
    const col = { ...(rule.col || {}) };
    delete col.show;
    return createElement(
      Col,
      {
        ...col,
        className: this.$render.mergeClass(col.class, 'fc-form-col'),
        key: `${uni}col`,
      },
      ...children,
    );
  },
  makeRow(children: any) {
    const row = this.options.row || {};
    const slots = children && children.getSlots ? children.getSlots() : {};
    const items = slots.default ? slots.default() : [];
    return createElement(
      Row,
      {
        ...(row.props || row),
        className: this.$render.mergeClass(row.class, 'fc-form-row'),
        key: `${this.key}row`,
      },
      ...items,
    );
  },
  makeFormBtn() {
    const vn: any[] = [];
    if (!isFalse(this.options.submitBtn?.show)) {
      vn.push(this.makeSubmitBtn());
    }
    if (!isFalse(this.options.resetBtn?.show)) {
      vn.push(this.makeResetBtn());
    }
    if (!vn.length) {
      return undefined;
    }
    const layout = this.rule && this.rule.props ? this.rule.props.layout : undefined;
    const labelCol = layout !== 'horizontal' ? {} : this.rule.props.labelCol;
    const wrapperCol = layout !== 'horizontal' ? {} : this.rule.props.wrapperCol;
    const item = createElement(
      Form.Item,
      {
        className: 'fc-form-item fc-form-footer',
        key: `${this.key}fb`,
        // 按钮行与最后一个字段留出间距（「表单项」这类字段自身 margin-bottom 为 0 时不至于贴住）
        style: { marginTop: 16 },
        labelCol,
        wrapperCol,
        label: ' ',
        colon: false,
      },
      ...vn,
    );

    return layout === 'inline'
      ? item
      : createElement(Col, { className: 'fc-form-col', span: 24, key: `${this.key}fc` }, item);
  },

  makeResetBtn() {
    const resetBtn = { ...(this.options.resetBtn || {}) };
    const innerText = resetBtn.innerText || this.$handle.api.t('reset') || '重置';
    delete resetBtn.innerText;
    delete resetBtn.click;
    delete resetBtn.col;
    delete resetBtn.show;
    return createElement(
      Button,
      {
        ...resetBtn,
        className: 'fc-reset-btn',
        style: { width: resetBtn.width, marginLeft: '10px' },
        key: `${this.key}b2`,
        onClick: () => {
          const fApi = this.$handle.api;
          this.options.resetBtn?.click ? this.options.resetBtn.click(fApi) : fApi.resetFields();
        },
      },
      innerText,
    );
  },
  makeSubmitBtn() {
    const submitBtn = { ...(this.options.submitBtn || {}) };
    const innerText = submitBtn.innerText || this.$handle.api.t('submit') || '提交';
    delete submitBtn.innerText;
    delete submitBtn.click;
    delete submitBtn.col;
    delete submitBtn.show;
    return createElement(
      Button,
      {
        ...submitBtn,
        className: 'fc-submit-btn',
        style: { width: submitBtn.width },
        key: `${this.key}b1`,
        onClick: () => {
          const fApi = this.$handle.api;
          this.options.submitBtn?.click ? this.options.submitBtn.click(fApi) : fApi.submit().catch(() => undefined);
        },
      },
      innerText,
    );
  },
};

export default manager;
