/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/unique.js`。
 *
 * 格式逐字保留（`F` + 3 位随机 + 36 进制时间戳 + 自增序号 + `c`），
 * 因为设计器产出的 `field` 会落库，格式变了会让"同一份表单两次导出"对不上。
 */
let id = 0;

export default function uniqueId(): string {
  const num = 370 + ++id;
  return (
    'F' +
    Math.random().toString(36).substr(3, 3) +
    Number(`${Date.now()}`).toString(36) +
    num.toString(36) +
    'c'
  );
}
