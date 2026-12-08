/**
 * 规则模型层（← 上游 `core/src/{frame/attrs,frame/util,factory/parser,factory/creator,factory/maker}`）。
 *
 * 与计划 §8 的差异（已记入模块 README）：
 * - `factory/node.js`（CreateNode）与 `factory/manager.js`（Manager 基类）依赖 Vue 的
 *   `createVNode / resolveComponent / withDirectives` 与 `vm.refs / vm.slots`，随渲染层一起在 R5 重写，
 *   不放在本层。
 *
 * 注意：`frame/util` 里 re-export 的 `parseJson/parseFn/toJson` 不在这里再导出（避免与 `utils` 重复，
 * 上层直接从 `core/frame/util` 引用即可，与上游 handler 的 import 路径一致）。
 */
export { attrs, keyAttrs, arrayAttrs, normalAttrs } from './frame/attrs';
export {
  byCtx,
  condition,
  convertFieldToConditions,
  copyRule,
  copyRules,
  dayjs,
  deepGet,
  enumerable,
  extractVar,
  funcProxy,
  getRule,
  invoke,
  makeSlotBag,
  mergeGlobal,
  mergeRule,
  parseTemplateToTree,
  setPrototypeOf,
  toProps,
} from './frame/util';
export type { SlotBag } from './frame/util';
export { default as BaseParser } from './factory/parser';
export type { BaseParserShape } from './factory/parser';
export { default as Creator, creatorFactory, appendProto, baseRule } from './factory/creator';
export { default as makerFactory, create } from './factory/maker';

// 响应式适配层（MobX → Vue 语义）与组件实例适配
export * from './reactivity';
export { createVm } from './vm';
export type { FormVm, FormVmProps, CreateVmOptions } from './vm';

// frame 基础件（数据源驱动 / 内置语言 / XHR 请求）
export {
  baseDriver,
  cookieDriver,
  localStorageDriver,
  sessionStorageDriver,
} from './frame/dataDriver';
export type { Driver } from './frame/dataDriver';
export { default as baseLanguage } from './frame/language';
export type { LanguagePack } from './frame/language';
export { default as xhrFetch, asyncFetch } from './frame/fetch';
export type { FetchOption } from './frame/fetch';
export { default as Api } from './frame/api';
export type { HandlerLike } from './frame/api';

// handler 层（分批交付：page/lifecycle/effect/inject/render/context 已完成；loader/input/index 待续）
export { default as useHandlerPage, getLimit } from './handler/page';
export { default as useHandlerLifecycle } from './handler/lifecycle';
export { default as useHandlerEffect, getComponent as getProviderComponents } from './handler/effect';
export { default as useHandlerInject } from './handler/inject';
export { default as useHandlerRender } from './handler/render';
export { default as useHandlerContext, compileFn } from './handler/context';
export { default as useHandlerInput } from './handler/input';
export { default as useHandlerLoader, fullRule } from './handler/loader';
export { default as RuleContext } from './factory/context';
export { default as providers, componentValidate } from './frame/provider';
export { default as Render } from './render';
export { default as Manager, createManager } from './factory/manager';
export { CreateNodeFactory, toReactProps, slotsToChildren } from './factory/node';
export { default as Handler } from './handler/index';
export { default as FormCreateFactory } from './frame/index';
export { createFcComponent, ParentFCContext } from './components/formCreate';
export { default as FcFragment } from './components/fragment';
export { default as htmlParser } from './parser/html';
