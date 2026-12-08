/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/core/modelFields.ts`。
 *
 * 组件类型 → 受控字段名（React 侧 `value` 仍是默认，`switch` 用 `checked`、`transfer` 用 `targetKeys`）。
 */
const modelFields: Record<string, string> = {
  autoComplete: 'value',
  cascader: 'value',
  inputNumber: 'value',
  inputPassword: 'value',
  textarea: 'value',
  rate: 'value',
  slider: 'value',
  treeSelect: 'value',
  transfer: 'targetKeys',
  mentions: 'value',
  switch: 'checked',
};

export default modelFields;
