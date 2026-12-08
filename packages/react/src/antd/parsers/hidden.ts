/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/parsers/hidden.ts`（上游 `hidden.js`）。
 * 隐藏字段不渲染任何东西（值为 `[]`），但仍参与取值。
 */
import { creatorFactory } from '../../core/factory/creator';

const name = 'hidden';

export default {
  name,
  maker: {
    [name]: (field: string, value: any) => creatorFactory(name)('', field, value),
  },
  render() {
    return [];
  },
};
