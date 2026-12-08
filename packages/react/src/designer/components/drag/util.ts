/**
 * 拖拽相关的纯函数（D6a）。
 *
 * 抽出为独立模块的原因：`DragTool`/`DragBox` 依赖 React 与 @dnd-kit，而"按钮可见性""条目 id""列表移动"
 * 这些语义是纯逻辑，放在这里可以用 logic 档直接测，避免为它们引入 DOM 依赖。
 */

/** `handleBtn` 归一：数组为空 → false；其余非 false → true */
export function normalizeHandleBtn(handleBtn: boolean | string[] | undefined): boolean | string[] {
  if (Array.isArray(handleBtn)) {
    return handleBtn.length ? handleBtn : false;
  }
  return handleBtn !== false;
}

/**
 * 单个按钮是否显示：`handleBtn === true` 全开；数组时按名单；再叠加 permission 的 false 否决。
 * （对应上游模板里的 `btns === true || btns.indexOf(key) > -1` 与 `permission.xxx !== false`）
 */
export function isBtnVisible(
  key: string,
  btns: boolean | string[],
  condition: boolean,
  permission: Record<string, any>,
): boolean {
  if (permission[key] === false) {
    return false;
  }
  if (btns === true) {
    return condition;
  }
  return Array.isArray(btns) && btns.indexOf(key) > -1 && condition;
}

/** 条目 id：优先 `_fc_id`，其次运行时 ctx.key，最后下标 */
export function dragItemId(rule: any, index: number): string {
  if (rule && rule._fc_id) return String(rule._fc_id);
  if (rule && rule.__fc__ && rule.__fc__.key) return String(rule.__fc__.key);
  return 'fc-idx-' + index;
}

/** 列表内移动（原地）。返回是否真的移动了 */
export function moveItem(list: any[], from: number, to: number): boolean {
  if (from < 0 || to < 0 || from === to || from >= list.length || to >= list.length) {
    return false;
  }
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  return true;
}

/**
 * 计算落点下标：over 是条目时落在其前/后（由指针位置决定），over 是容器时落在末尾。
 * 纯函数，便于单测。
 */
export function resolveDropIndex(over: any, pointerY: number | null, activeIndex: number): number {
  if (!over) return -1;
  const data = over.data && over.data.current;
  if (data && typeof data.index === 'number') {
    const rect = over.rect;
    if (rect && pointerY != null) {
      const middle = rect.top + rect.height / 2;
      return pointerY > middle ? data.index + 1 : data.index;
    }
    return data.index;
  }
  if (data && data.kind === 'container') {
    return typeof data.length === 'number' ? data.length : 0;
  }
  return activeIndex;
}


/**
 * 解析「点这条 DragTool 应该选中哪个规则」。
 *
 * canvas 上每条规则都被 makeRule 包成 	ype: 'DragTool' 的壳（里面有 children[0] = 真规则）；
 * 但 TableView 之类自绘容器会直接渲染 DragTool，壳的 rule 本身就是业务规则（如 fcTable），
 * children[0] 反而是子规则或另一个 DragTool 壳。直接取 children[0] 会拿到没有 _menu 的包装规则，
 * 把它写进 activeRule 后右侧面板读 _menu.* 就崩（表格布局双击后点另一格即复现）。
 *
 * 这里只剥 DragTool 壳，不猜测业务子级；调用方再判断 _menu 是否存在。
 */
export function resolveActiveRule(rule: any): any {
  let current = rule;
  let guard = 0;
  while (
    current &&
    current.type === 'DragTool' &&
    Array.isArray(current.children) &&
    current.children.length === 1 &&
    guard++ < 10
  ) {
    current = current.children[0];
  }
  return current;
}
