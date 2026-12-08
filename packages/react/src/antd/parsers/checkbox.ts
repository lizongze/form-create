/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/parsers/checkbox.ts`（上游 `checkbox.js`）。
 * `radio` / `select` 复用同一份实现（只换 name），与上游 `{...checkbox, name}` 一致。
 */
import { hasProperty } from '../../utils';

const checkbox = {
  name: 'checkbox',
  modelField: 'value',
  mergeProp(ctx: any) {
    const props = ctx.prop.props;
    if (!hasProperty(props, 'options')) {
      props.options = ctx.prop.options || [];
    }
  },
};

export default checkbox;

export const radio = { ...checkbox, name: 'radio' };
export const select = { ...checkbox, name: 'select' };
