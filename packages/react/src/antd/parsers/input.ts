/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/parsers/input.ts`（上游 `input.js`）。
 *
 * `type` 为 `textarea/search/password` 时换渲染组件，其余一律 `Input`。
 * React 侧组件名直接使用适配层注册的名字（`Textarea` / `InputSearch` / `InputPassword` / `Input`）。
 */
import { creatorFactory } from '../../core/factory/creator';

const name = 'input';

export default {
  name,
  maker: (() => {
    const types = ['password', 'url', 'email', 'text', 'textarea', 'search'];
    const result: Record<string, any> = types.reduce((maker: Record<string, any>, type) => {
      maker[type] = creatorFactory(name, { type });
      return maker;
    }, {});
    result.idate = creatorFactory(name, { type: 'date' });
    return result;
  })(),
  modelField: 'value',
  render(children: any, ctx: any) {
    let type = ctx.prop.props.type;
    if (['textarea', 'search', 'password'].indexOf(type) === -1) type = 'input';
    const map: Record<string, string> = {
      textarea: 'aTextarea',
      search: 'aInputSearch',
      password: 'aInputPassword',
    };
    type = map[type] || 'aInput';
    return ctx.$render.vNode.make(type, ctx.prop, children);
  },
};
