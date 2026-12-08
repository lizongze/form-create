/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/core/config.ts`（上游 `config.js`，43 行）。
 *
 * 表单默认配置：`form` 布局、`row` 栅格、提交/重置按钮、`info` 提示形式。
 * **逐字保留**：`labelCol: {span:3}` / `wrapperCol: {span:21}`、`validateOnRuleChange: true`。
 */
const UNDEF = undefined;

export default function getConfig() {
  return {
    form: {
      hideRequiredMark: false,
      layout: 'horizontal',
      labelAlign: 'right',
      labelCol: {
        span: 3,
      },
      wrapperCol: {
        span: 21,
      },
      validateOnRuleChange: true,
    },
    row: {
      gutter: 0,
    },
    submitBtn: {
      disabled: false,
      loading: false,
      type: 'primary',
      innerText: '',
      show: true,
      col: UNDEF,
      click: UNDEF,
    },
    resetBtn: {
      disabled: false,
      loading: false,
      type: 'default',
      innerText: '',
      show: false,
      col: UNDEF,
      click: UNDEF,
    },
    info: {
      type: 'popover',
      render: 'html',
    },
  };
}
