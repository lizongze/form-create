/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/slot.js`。
 *
 * 上游用来从 `vm.slots` 里挑出非保留名的插槽；React 侧用于"哪些渲染器交给调用方覆盖"的判断。
 */
export default function getSlot<T extends Record<string, unknown>>(
  slots: T,
  exclude?: string[],
): Partial<T> {
  return Object.keys(slots).reduce<Partial<T>>((lst, name) => {
    if (!exclude || exclude.indexOf(name) === -1) {
      lst[name as keyof T] = slots[name] as T[keyof T];
    }
    return lst;
  }, {});
}
