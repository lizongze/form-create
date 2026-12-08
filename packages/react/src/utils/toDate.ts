/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/todate.js`。
 *
 * 注意上游的"非法日期原样返回"行为：传进来的是字符串就返回字符串，不是抛错也不是 Invalid Date。
 */
import is from './type';

export default function toDate(timeStamp: unknown): unknown {
  if (is.Date(timeStamp)) {
    return timeStamp;
  }
  const date = new Date(timeStamp as string | number);
  return date.toString() === 'Invalid Date' ? timeStamp : date;
}
