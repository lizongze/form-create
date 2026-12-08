/**
 * 树视图（D4c）：对照 `components/tree/FcTree.vue`（713 行）+ `FcTreeNode.vue`（216 行）。
 *
 * 能力：搜索框（500ms 防抖 + 清空）、展开/折叠（默认全展开）、关键字过滤、节点选中、
 * 拖拽（上/下插入线、中间"放入内部"、根级落点）。
 *
 * 与上游的差异（已记录）：
 * - 上游用 Sortable.js + 手写 pointermove 做拖拽；这里用 **原生 HTML5 DnD**（`draggable` +
 *   dragover/drop），落点判定复用纯函数 `resolveDropType`。dnd-kit 在此场景要按层级建多个
 *   SortableContext，复杂度与收益不成比例，故选择原生实现（仅在树面板内部使用）。
 * - 上游 Sortable 的 `forceFallback` 拖影、滚动自动跟随未实现；不影响数据移动结果。
 */
import { Input } from 'antd';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import {
  collectExpandableKeys,
  defaultGetChildren,
  defaultGetKey,
  filterTreeList,
  pruneExpandableKeys,
  resolveDropType,
} from './treeUtils';

export interface FcTreeHandle {
  filter: (val: string) => void;
  clear: () => void;
  expandAll: () => void;
  collapseAll: () => void;
}

export interface FcTreeProps {
  data?: any[];
  indent?: number;
  defaultExpandAll?: boolean;
  placeholder?: string;
  filterNodeMethod?: (val: string, item: any) => boolean;
  getKey?: (item: any) => any;
  getChildren?: (item: any) => any[];
  draggable?: boolean;
  canInnerDrop?: (item: any) => boolean;
  canDrop?: (payload: any) => boolean;
  beforeDrag?: (payload: { dragItem: any }) => boolean;
  beforeDrop?: (payload: { dragItem: any; dropItem: any; toParent: any }) => boolean;
  ensureChildren?: boolean;
  onSelect?: (item: any) => void;
  onToggle?: (item: any) => void;
  onDrop?: (payload: any) => boolean | void;
  children?: (ctx: { node: { level: number; expanded: boolean; isLeaf: boolean }; data: any }) => ReactNode;
}

interface DragState {
  active: boolean;
  draggingKey: string;
  hoverKey: string;
  dropType: 'before' | 'after' | 'inner';
  allowed: boolean;
  dropItem: any;
  toParent: any;
}

const emptyDrag: DragState = {
  active: false,
  draggingKey: '',
  hoverKey: '',
  dropType: 'inner',
  allowed: false,
  dropItem: null,
  toParent: null,
};

export const FcTree = forwardRef<FcTreeHandle, FcTreeProps>(function FcTree(props, ref) {
  const getKey = props.getKey || defaultGetKey;
  const getChildren = props.getChildren || defaultGetChildren;
  const indent = props.indent == null ? 10 : props.indent;
  const data = props.data || [];

  const [rawKeyword, setRawKeyword] = useState('');
  const [keyword, setKeyword] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Set<any>>(new Set());
  const [dragState, setDragState] = useState<DragState>(emptyDrag);
  const bootstrapped = useRef(false);
  const timer = useRef<any>(null);

  const viewTree = useMemo(
    () => filterTreeList(data, keyword, { filterNodeMethod: props.filterNodeMethod, getChildren }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, keyword],
  );

  const applyExpandAll = (nodes: any[]) => setExpandedKeys(collectExpandableKeys(nodes, getChildren, getKey));
  const applyCollapseAll = () => setExpandedKeys(new Set());

  useEffect(() => {
    const nodes = data || [];
    setExpandedKeys((prev) => pruneExpandableKeys(prev, nodes, getChildren, getKey));
    if (!bootstrapped.current && nodes.length) {
      if (!keyword && props.defaultExpandAll !== false) applyExpandAll(nodes);
      bootstrapped.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  useEffect(() => {
    if (keyword) applyExpandAll(viewTree);
    else if (props.defaultExpandAll !== false) applyExpandAll(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword]);

  const filter = (val: string) => {
    setRawKeyword(val || '');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setKeyword((val || '').trim()), 500);
  };

  useImperativeHandle(ref, () => ({
    filter,
    clear: () => {
      setRawKeyword('');
      setKeyword('');
      if (props.defaultExpandAll !== false) applyExpandAll(data);
      else applyCollapseAll();
    },
    expandAll: () => applyExpandAll(data),
    collapseAll: applyCollapseAll,
  }));

  const toggle = (item: any) => {
    const key = getKey(item);
    const next = new Set(expandedKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setExpandedKeys(next);
    props.onToggle && props.onToggle(item);
  };

  const onDragStart = (e: any, item: any) => {
    if (!props.draggable) {
      e.preventDefault();
      return;
    }
    if (props.beforeDrag && props.beforeDrag({ dragItem: item }) === false) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(getKey(item)));
    } catch (err) {
      /* 某些环境（测试）没有 dataTransfer */
    }
    setDragState({ ...emptyDrag, active: true, draggingKey: String(getKey(item)) });
  };

  const onDragOver = (e: any, item: any) => {
    if (!dragState.active) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const innerAllowed = props.canInnerDrop ? props.canInnerDrop(item) : false;
    const dropType = resolveDropType(rect, e.clientY, innerAllowed);
    const dragItem = findItem(data, dragState.draggingKey);
    let allowed = true;
    if (props.canDrop) {
      allowed = props.canDrop({ dragItem, dropItem: item, dropType }) !== false;
    }
    setDragState((prev) => ({
      ...prev,
      hoverKey: String(getKey(item)),
      dropItem: item,
      toParent: dropType === 'inner' ? item : null,
      dropType,
      allowed,
    }));
  };

  const findItem = (nodes: any[], key: string): any => {
    for (const node of nodes || []) {
      if (String(getKey(node)) === key) return node;
      const found = findItem(getChildren(node) || [], key);
      if (found) return found;
    }
    return null;
  };

  const siblingsOf = (nodes: any[], target: any): { list: any[]; index: number } | null => {
    const idx = (nodes || []).indexOf(target);
    if (idx > -1) return { list: nodes, index: idx };
    for (const node of nodes || []) {
      const found = siblingsOf(getChildren(node) || [], target);
      if (found) return found;
    }
    return null;
  };

  const finishDrop = (payload: any) => {
    if (props.beforeDrop && props.beforeDrop(payload) === false) {
      setDragState(emptyDrag);
      return;
    }
    const handled = props.onDrop ? props.onDrop(payload) : undefined;
    if (handled !== false) setDragState(emptyDrag);
  };

  const onDrop = (e: any, item: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragState.active) return;
    const dragItem = findItem(data, dragState.draggingKey);
    if (!dragItem) {
      setDragState(emptyDrag);
      return;
    }
    if (dragState.dropType === 'inner') {
      finishDrop({ dragItem, dropItem: item, toParent: item, dropType: 'inner', toIndex: (getChildren(item) || []).length });
      return;
    }
    const info = siblingsOf(data, item);
    const toIndex = info ? info.index + (dragState.dropType === 'after' ? 1 : 0) : 0;
    finishDrop({ dragItem, dropItem: item, toParent: null, dropType: dragState.dropType, toIndex });
  };

  const renderNodes = (nodes: any[], level: number): ReactNode =>
    (nodes || []).map((item) => {
      const key = String(getKey(item));
      const children = getChildren(item) || [];
      const hasChildren = children.length > 0;
      const expanded = expandedKeys.has(getKey(item));
      const isHover = dragState.hoverKey === key && dragState.allowed;
      return (
        <li
          key={key}
          className={'_fd-tree-node' + (dragState.draggingKey === key ? ' is-drag-source' : '')}
          role="treeitem"
          aria-expanded={hasChildren ? expanded : undefined}
          data-key={key}
        >
          <div
            className={'_fd-tree-node__content' + (isHover && dragState.dropType === 'inner' ? ' is-drop-inner' : '')}
            style={{ paddingLeft: `${(level - 1) * indent}px` }}
            draggable={!!props.draggable}
            onDragStart={(e) => onDragStart(e, item)}
            onDragOver={(e) => onDragOver(e, item)}
            onDragLeave={() => setDragState((prev) => (prev.hoverKey === key ? { ...prev, hoverKey: '' } : prev))}
            onDrop={(e) => onDrop(e, item)}
            onClick={() => props.onSelect && props.onSelect(item)}
          >
            {isHover && dragState.dropType === 'before' ? (
              <span className="_fd-tree-node__drop-line is-before" />
            ) : null}
            <span
              className={'_fd-tree-node__expand' + (hasChildren ? '' : ' is-leaf')}
              onClick={(e) => {
                e.stopPropagation();
                toggle(item);
              }}
            >
              {hasChildren ? (
                <i className={'fc-icon icon-caret-right' + (expanded ? ' down' : '')} />
              ) : (
                <span className="_fd-tree-node__expand-placeholder" />
              )}
            </span>
            <div className="_fd-tree-node__label">
              {props.children
                ? props.children({ node: { level, expanded, isLeaf: !hasChildren }, data: item })
                : String(key)}
            </div>
            {isHover && dragState.dropType === 'after' ? (
              <span className="_fd-tree-node__drop-line is-after" />
            ) : null}
          </div>
          {expanded && hasChildren ? (
            <ul
              className="_fd-tree-node__children"
              role="group"
              data-parent-key={key}
              style={{ marginLeft: indent + 'px' }}
              onDragOver={(e) => {
                if (!dragState.active) return;
                e.preventDefault();
                setDragState((prev) => ({ ...prev, hoverKey: '', dropItem: null, toParent: item, dropType: 'inner', allowed: true }));
              }}
              onDrop={(e) => {
                if (!dragState.active) return;
                e.preventDefault();
                e.stopPropagation();
                const dragItem = findItem(data, dragState.draggingKey);
                if (dragItem) {
                  finishDrop({ dragItem, dropItem: null, toParent: item, dropType: 'inner', toIndex: children.length });
                }
              }}
            >
              {renderNodes(children, level + 1)}
            </ul>
          ) : null}
        </li>
      );
    });

  return (
    <div className="_fd-tree-block">
      <div className="_fd-tree__search">
        <Input
          className="_fc-search-input"
          value={rawKeyword}
          placeholder={props.placeholder}
          allowClear
          onChange={(e) => {
            setRawKeyword(e.target.value);
            filter(e.target.value);
          }}
          suffix={<i className="fc-icon icon-search" />}
        />
      </div>
      <div className="_fd-tree">
        <ul
          className="_fd-tree__list"
          role="tree"
          data-parent-key="__root__"
          onDragOver={(e) => {
            if (!dragState.active) return;
            e.preventDefault();
            setDragState((prev) => ({ ...prev, hoverKey: '', dropItem: null, toParent: null, dropType: 'after', allowed: true }));
          }}
          onDrop={(e) => {
            if (!dragState.active) return;
            e.preventDefault();
            const dragItem = findItem(data, dragState.draggingKey);
            if (dragItem) finishDrop({ dragItem, dropItem: null, toParent: null, dropType: 'after', toKey: '__root__', toIndex: data.length });
          }}
        >
          {renderNodes(viewTree, 1)}
        </ul>
        {dragState.active && !dragState.hoverKey ? <div className="_fd-tree__drop-line" /> : null}
      </div>
    </div>
  );
});

FcTree.displayName = 'FcTree';

export default FcTree;
