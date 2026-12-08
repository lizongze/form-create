/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/parsers/index.ts`（上游 `index.js`）。
 *
 * 注册顺序与上游一致（12 个 parser）。`radio` / `select` 与 `checkbox` 共用实现。
 */
import checkbox, { radio, select } from './checkbox';
import datePicker from './datePicker';
import rangePicker from './rangePicker';
import hidden from './hidden';
import input from './input';
import timePicker, { timeRangePicker } from './timePicker';
import transfer from './transfer';
import tree from './tree';
import row from './row';
import upload from './upload';

export default [
  checkbox,
  datePicker,
  rangePicker,
  hidden,
  input,
  timePicker,
  timeRangePicker,
  transfer,
  tree,
  radio,
  select,
  row,
  upload,
];
