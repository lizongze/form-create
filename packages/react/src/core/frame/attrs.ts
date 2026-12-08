/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/frame/attrs.js`。
 *
 * 三个分类数组决定 rule 的键怎么合并（`mergeRule` 的 opt）：
 * - `keyAttrs`：单值键，后者覆盖；
 * - `arrayAttrs`：数组键（`validate/children/control`）拼接；
 * - `normalAttrs`：对象键（`effect/deep/renderSlots`）浅合并。
 *
 * `attrs()` 的拼接顺序必须与上游一致：`exportAttrs` 会把它挂成 Creator 的链式方法，
 * 顺序变了会让"同名方法覆盖"的结果改变。
 */
import { functionalMerge, normalMerge, toArrayMerge } from '../../utils';

export const keyAttrs = [
  'type',
  'slot',
  'ignore',
  'emitPrefix',
  'value',
  'name',
  'native',
  'hidden',
  'display',
  'inject',
  'options',
  'emit',
  'link',
  'prefix',
  'suffix',
  'update',
  'sync',
  'optionsTo',
  'key',
  'slotUpdate',
  'computed',
  'preview',
  'component',
  'cache',
  'modelEmit',
];

export const arrayAttrs = ['validate', 'children', 'control'];

export const normalAttrs = ['effect', 'deep', 'renderSlots'];

export function attrs(): string[] {
  return [
    ...keyAttrs,
    ...normalMerge,
    ...toArrayMerge,
    ...functionalMerge,
    ...arrayAttrs,
    ...normalAttrs,
  ];
}
