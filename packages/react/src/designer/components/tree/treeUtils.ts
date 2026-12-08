/**
 * 树视图纯逻辑（D4c，对照 `StructTree.vue` / `FcTree.vue` 的过滤、展开、拖拽判定）。
 *
 * 抽离原因：FcTree 上游 713 行里大部分是 Sortable.js 的 DOM 交互；**判定逻辑**（能否内放、
 * 能否拖动、过滤、展开集合）是可测的纯函数，先固化再写组件。
 */
export function defaultGetKey(item: any): any {
  return item?.id ?? item?.rule?._fc_id ?? item?.rule?.field ?? item?.rule?.name ?? item;
}

export function defaultGetChildren(item: any): any[] {
  return item?.children;
}

/** 关键字过滤：自身命中或子级命中都保留（子级替换为过滤后的副本，不污染原树） */
export function filterTreeList(
  list: any[],
  keyword: string,
  options: { filterNodeMethod?: (val: string, item: any) => boolean; getChildren?: (item: any) => any[] } = {},
): any[] {
  const val = (keyword || '').trim();
  const getChildren = options.getChildren || defaultGetChildren;
  if (!val) return list || [];
  const out: any[] = [];
  (list || []).forEach((item) => {
    const children = getChildren(item);
    const filteredChildren = filterTreeList(Array.isArray(children) ? children : [], val, options);
    let selfOk = true;
    if (options.filterNodeMethod) {
      try {
        selfOk = !!options.filterNodeMethod(val, item);
      } catch (e) {
        selfOk = true;
      }
    } else {
      try {
        selfOk = JSON.stringify(item).indexOf(val) > -1;
      } catch (e) {
        selfOk = true;
      }
    }
    if (selfOk || filteredChildren.length) {
      out.push({ ...item, children: filteredChildren });
    }
  });
  return out;
}

/** 收集所有可展开节点的 key（有子级的节点） */
export function collectExpandableKeys(
  list: any[],
  getChildren: (item: any) => any[] = defaultGetChildren,
  getKey: (item: any) => any = defaultGetKey,
): Set<any> {
  const keys = new Set<any>();
  const walk = (nodes: any[]) => {
    (nodes || []).forEach((n) => {
      const children = getChildren(n);
      if (Array.isArray(children) && children.length) {
        keys.add(getKey(n));
        walk(children);
      }
    });
  };
  walk(list);
  return keys;
}

/** 剔除已不存在的展开 key（避免树数据变化后残留） */
export function pruneExpandableKeys(
  keys: Set<any>,
  list: any[],
  getChildren: (item: any) => any[] = defaultGetChildren,
  getKey: (item: any) => any = defaultGetKey,
): Set<any> {
  const alive = new Set<any>();
  const walk = (nodes: any[]) => {
    (nodes || []).forEach((n) => {
      alive.add(getKey(n));
      const children = getChildren(n);
      if (Array.isArray(children) && children.length) walk(children);
    });
  };
  walk(list || []);
  const next = new Set<any>();
  keys.forEach((k: any) => {
    if (alive.has(k)) next.add(k);
  });
  return next;
}

/** 能否放到某个节点内部（菜单：drag=true 或定义了 children） */
export function canInnerDrop(menu: any): boolean {
  if (!menu) return true;
  if (menu.drag === true) return true;
  if (menu.children) return true;
  return false;
}

/**
 * 拖拽落点类型：上下各 25% 为 before/after，中间 50% 为 inner（允许内放时）。
 * 与上游 pointermove 的落点判定同构。
 */
export function resolveDropType(
  rect: { top: number; height: number },
  clientY: number,
  allowInner: boolean,
): 'before' | 'after' | 'inner' {
  const ratio = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
  if (ratio < 0.25) return 'before';
  if (ratio > 0.75) return 'after';
  return allowInner ? 'inner' : ratio < 0.5 ? 'before' : 'after';
}

/**
 * 是否允许把 dragRule 放到 toParentRule 里（对齐 StructTree.treeBeforeDrop）：
 * 目标必须是容器（children/drag），children 限定的容器还要与子物料名匹配；
 * 顶级物料（_menu.menu 存在）不受父级限制。
 */
export function beforeDropAllowed(dragRule: any, toParentRule: any): boolean {
  if (!dragRule || !toParentRule) return !!(dragRule && dragRule._menu && dragRule._menu.menu);
  const menu = toParentRule._menu;
  if (!menu) return true;
  if (!menu.children && menu.drag !== true) return false;
  if (menu.children && menu.children !== menu.name && menu.children !== dragRule._menu?.name) return false;
  if (!dragRule._menu?.menu) {
    const parentRule = dragRule.__fc__?.parent?.rule;
    if (!parentRule) return true;
    if (parentRule.type === 'DragTool') {
      return dragRule.__fc__?.parent?.parent?.rule === toParentRule;
    }
    return parentRule === toParentRule;
  }
  return true;
}

/**
 * 计算把 moveRule 从 sourceList 移到 targetList 的最终插入位（对齐 StructTree.onDrop）：
 * - 同列表内：resolvedIndex 是"含自身"的插入位，若落在原位之后要先减一；
 * - 返回 null 表示无操作。
 */
export function resolveMoveIndex(
  sourceList: any[],
  targetList: any[],
  moveRule: any,
  targetIndex: number,
): { index: number; noop: boolean } {
  const oldIndex = sourceList.indexOf(moveRule);
  if (oldIndex < 0) return { index: -1, noop: true };
  if (sourceList === targetList) {
    let normalized = targetIndex;
    if (oldIndex < normalized) normalized -= 1;
    if (normalized === oldIndex) return { index: -1, noop: true };
  }
  let index = targetIndex;
  if (sourceList === targetList && oldIndex < index) index -= 1;
  if (index < 0) index = 0;
  if (index > targetList.length) index = targetList.length;
  return { index, noop: false };
}
