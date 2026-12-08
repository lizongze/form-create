/**
 * @form-create/react（React + antd 移植版）对外唯一出口。
 *
 * 分层与上游一致：
 * - `utils`：`@form-create/utils` v3.3.6 的 19 个模块；
 * - `core`：规则模型（frame/factory）+ 表单实例（frame）+ 生命周期（handler）+ 渲染（render）+ 组件壳（components）；
 * - `antd`：`@form-create/ant-design-vue` 的 React 适配层（12 个 parser、manager/maker/api/provider/config）与组件；
 * - `designer`：`form-create-designer` v3.6.0 的 React 移植（43 个物料 + 面板 + 主壳）；
 * - `runtime`：`conf` + `fields` 存储契约 → 运行时表单的通用入口。
 *
 * 约束：
 * - 不引入 `vue` 及其任何运行时包；响应式由 MobX 适配层承担（`core/reactivity.ts`）；
 * - 本包不依赖任何业务工程（页面、HTTP 客户端留在使用方）。
 */
export * from './utils';
export * from './core';

export { default as antdFormCreate } from './antd';
export { install as antdInstall } from './antd';
export { getAntdRootConfig, setAntdRootConfig } from './antd';
export {
  decodeConf,
  decodeFields,
  encodeConf,
  encodeFields,
  parseFormData,
  buildFormData,
} from './antd/conf';

export * as designer from './designer';
export { FcDesigner } from './designer/FcDesigner';
export type { FcDesignerProps, FcDesignerRef } from './designer/FcDesigner';
export { designerForm } from './designer/utils/form';

export { FormRuntime } from './runtime/FormRuntime';
export type { FormRuntimeProps } from './runtime/FormRuntime';
