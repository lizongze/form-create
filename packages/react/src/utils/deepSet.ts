/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/deepset.js`。
 *
 * `deepSet(data, 'a.b.c', 1)` 会沿路径建对象；路径为空时直接写 `data[undefined]`，
 * 这是上游真实行为（`loadData` 用不到空路径，但移植期不改语义）。
 */
export default function deepSet(data: Record<string, any>, idx: string, val: unknown): Record<string, any> {
  let _data = data;
  let to: string | undefined;
  (idx || '').split('.').forEach((v) => {
    if (to) {
      if (!_data[to] || typeof _data[to] !== 'object') {
        _data[to] = {};
      }
      _data = _data[to];
    }
    to = v;
  });
  _data[to as string] = val;
  return _data;
}
