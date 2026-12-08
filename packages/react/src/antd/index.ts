/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/core/index.ts`（上游 `index.js`，54 行）。
 *
 * 适配层入口：把别名、模型字段、组件、`required` provider、`maker` 注册进核心工厂，
 * 然后用这份配置创建独立的 formCreate 工厂（`FormCreateFactory({manager, install, extendApi, attrs})`）。
 *
 * React 差异：
 * - 上游的 `install(FormCreate)` 直接接收 Vue 工厂；这里同样接收 React 工厂，
 *   通过 `create.use(config)` 触发（与上游一致）；
 * - `window.antd` 的 `useApp(app.use)` 是 Vue 插件机制，React 没有对应物，已移除；
 * - `parsers`（12 个）与 `frame/group/upload` 组件由 R6b/R7 注册，本文件只做骨架装配。
 */
import FormCreateFactory from '../core/frame/index';
import alias from './alias';
import components from './components';
import maker from './maker';
import manager from './manager';
import modelFields from './modelFields';
import extendApi from './api';
import required from './provider';
import parsers from './parsers';

export function install(FormCreate: any): void {
  FormCreate.componentAlias(alias);

  Object.keys(modelFields).forEach((k) => {
    FormCreate.setModelField(k, modelFields[k]);
  });

  Object.keys(components).forEach((name) => {
    FormCreate.component(name, components[name]);
  });

  FormCreate.register(required);

  parsers.forEach((p: any) => FormCreate.parser(p));

  Object.keys(maker).forEach((name) => {
    (FormCreate.maker as any)[name] = (maker as any)[name];
  });
}

export default function antdFormCreate(): any {
  return FormCreateFactory({
    ui: 'antd',
    version: '3.3.6',
    manager,
    install,
    extendApi,
    attrs: {
      normal: ['col', 'wrap'],
      array: ['className'],
      key: ['title', 'info'],
    },
  });
}

export * from './conf';
export { alias, components, manager, maker, modelFields, extendApi, required };
