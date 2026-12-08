/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/core/alias.ts`（上游 `alias.js`，38 行）。
 *
 * 规则里的 `type`（`input` / `select` / `formItem` …）到 antd 组件别名的映射。
 * **与上游逐键一致**：antd 基础组件保留 `a` 前缀（`aInput`/`aUpload`…），自定义组件为 `fcUpload`/`fcFrame`/`fcGroup`/`fcSubForm`。
 * 前缀不是装饰：`component(name)` 注册时会 `delete aliasMap[toCase(name)]`，用裸名 `Upload` 会把 `upload` 别名删掉。
 */
const alias: Record<string, string> = {
  tooltip: 'aTooltip',
  popover: 'aPopover',
  button: 'aButton',
  icon: 'aIcon',
  slider: 'aSlider',
  rate: 'aRate',
  upload: 'fcUpload',
  cascader: 'aCascader',
  timePicker: 'aTimePicker',
  timeRangePicker: 'aTimeRangePicker',
  datePicker: 'aDatePicker',
  rangePicker: 'aRangePicker',
  switch: 'aSwitch',
  select: 'aSelect',
  checkbox: 'aCheckboxGroup',
  radio: 'aRadioGroup',
  input: 'aInput',
  inputNumber: 'aInputNumber',
  treeSelect: 'aTreeSelect',
  transfer: 'aTransfer',
  mentions: 'aMentions',
  search: 'aInputSearch',
  inputPassword: 'aInputPassword',
  textarea: 'aTextarea',
  formItem: 'aFormItem',
  form: 'aForm',
  frame: 'fcFrame',
  col: 'aCol',
  row: 'aRow',
  tree: 'aTree',
  autoComplete: 'aAutoComplete',
  group: 'fcGroup',
  array: 'fcGroup',
  subForm: 'fcSubForm',
  object: 'fcSubForm',
};

export default alias;
