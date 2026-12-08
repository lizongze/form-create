/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/parsers/tree.ts`（上游 `tree.js`）。
 *
 * `fieldNames.key` 默认 `id`、`checkedKeys` 取规则值、固定 `checkable`。
 * React 侧 `Tree` 的受控字段同 antd-vue，故逻辑不变；`modelField` 为 `checkedKeys`。
 */
export default {
  name: 'tree',
  modelField: 'checkedKeys',
  mergeProp(ctx: any) {
    const props = ctx.prop.props;
    if (!props.fieldNames) {
      props.fieldNames = { key: 'id' };
    } else if (!props.fieldNames.key) {
      props.fieldNames.key = 'id';
    }
    props.checkedKeys = ctx.rule.value;
    props.checkable = true;
  },
};
