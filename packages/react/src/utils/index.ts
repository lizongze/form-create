/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/index.js`。
 *
 * 导出面与上游一致（名称、默认导出/具名导出都对齐），后续 core 批次按上游 import 路径逐个替换。
 * 文件命名从 `toarray.js` 改为 `toArray.ts`（本仓 TS 习惯），映射见模块 README。
 */
export { default as debounce } from './debounce';
export { default as toArray } from './toArray';
export { default as toString } from './toString';
export { default as toPromise } from './toPromise';
export { default as toLine, upper } from './toLine';
export { default as toDate } from './toDate';
export { default as toCase, lower } from './toCase';
export { default as deepExtend, deepExtendArgs, deepCopy } from './deepExtend';
export { default as extend, copy } from './extend';
export { parseJson, toJson } from './json';
export { $set, $del } from './modify';
export { default as is, hasProperty } from './type';
export { default as uniqueId } from './uniqueId';
export { default as getSlot } from './getSlot';
export { default as deepSet } from './deepSet';
export { default as mergeProps, normalMerge, toArrayMerge, functionalMerge } from './mergeProps';
export type { MergeOptions } from './mergeProps';
export { default as Mitt } from './mitt';
export type { MittBus, MittHandler } from './mitt';
export { format, tip, err, logError } from './console';
export type { RuleLike } from './console';
export type { IsHelper } from './type';
