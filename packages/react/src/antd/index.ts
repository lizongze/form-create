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
 * - `parsers`（12 个）与 `frame/group/upload` 组件由 R6b/R7 注册，本文件只做骨架装配；
 * - `create()` 用独立 React root 挂载，拿不到应用根节点的 ConfigProvider 上下文，
 *   这里给这类「游离 root」套一层 ConfigProvider（默认 zh_CN），宿主可用
 *   `setAntdRootConfig` 覆盖 locale / theme。
 */
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { createElement } from 'react';

import FormCreateFactory from '../core/frame/index';
import alias from './alias';
import components from './components';
import maker from './maker';
import manager from './manager';
import modelFields from './modelFields';
import extendApi from './api';
import required from './provider';
import parsers from './parsers';

/**
 * 游离 root 的 antd 配置。
 *
 * 页面里的表单通常由 `formCreate.create(rules, { el })` 挂到宿主 div 上，内部走
 * `createRoot(div)`——这是新的 React root，**不继承应用外层 ConfigProvider 的 locale/theme**，
 * 于是日期/时间组件会退回英文 placeholder（Select date / Select time）。
 * 这里用一份模块级配置给游离 root 兜底：默认 zh_CN，宿主可覆盖。
 */
let antdRootConfig: Record<string, any> = { locale: zhCN };

/** 覆盖游离 root 的 antd 配置（合并进默认的 `locale: zhCN`） */
export function setAntdRootConfig(config: Record<string, any>): void {
  antdRootConfig = { locale: zhCN, ...(config || {}) };
}

export function getAntdRootConfig(): Record<string, any> {
  return antdRootConfig;
}

/** 游离 root 的包装器：把表单节点套进 ConfigProvider */
export function antdRootWrapper(node: any): any {
  return createElement(ConfigProvider, antdRootConfig, node);
}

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
    rootWrapper: antdRootWrapper,
    attrs: {
      normal: ['col', 'wrap'],
      array: ['className'],
      key: ['title', 'info'],
    },
  });
}

export * from './conf';
export { alias, components, manager, maker, modelFields, extendApi, required };