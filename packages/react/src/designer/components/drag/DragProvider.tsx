/**
 * 画布级拖拽上下文（D6b）。
 *
 * 上游用一个 vuedraggable 的 `group` 网络（`group.put` → `designer.dragPut`）打通三件事：
 * 物料面板 → 画布、画布内排序、容器 ↔ 容器移动。React 侧用 @dnd-kit 的**单个 DndContext** 承载：
 * - `DragBox` 通过 `useDroppable` + `SortableContext` 注册容器（id、取列表、本地排序入口、所属菜单）；
 * - 物料项通过 `useDraggable`（`data.kind === 'menu'`）拖入任意容器；
 * - 容器内的条目通过 sortable 拖拽，跨容器时由本 Provider 做**权限校验 + 列表搬迁**。
 *
 * 权限校验对齐上游 `checkAllowDrag`（`allowDragTo` / `allowDrag` / `denyDrag` 与全局配置），
 * 校验不通过直接放弃本次落点（不抛错、不写操作记录）。
 *
 * 明确边界：容器内排序仍由 `DragBox` 的本地实现完成（保持原有 `onStart/onUnchoose/onEnd` 回调时序）；
 * Provider 只负责跨容器与菜单拖入。
 */
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  useDraggable,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import type { CollisionDetection, DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import { createContext, useContext, useMemo, useRef } from 'react';
import { resolveDropIndex } from './util';
import type { ReactNode } from 'react';

export interface DragContainerHandle {
  id: string;
  getList: () => any[];
  getMenu: () => any;
  getSlot: () => string | undefined;
  getInsertList?: () => any[];
  /** 容器 DOM（用于按指针位置判定落点，优先命中内层容器） */
  getEl?: () => HTMLElement | null;
  /** 容器内排序：由 DragBox 自己处理（含回调时序） */
  moveWithin: (from: number, to: number) => void;
  onStart?: (evt: any) => void;
  onUnchoose?: (evt: any) => void;
}

export interface DragRegistry {
  enabled: boolean;
  register: (handle: DragContainerHandle) => void;
  unregister: (id: string) => void;
  get: (id: string) => DragContainerHandle | undefined;
  designer?: any;
}

export const DragRegistryContext = createContext<DragRegistry>({
  enabled: false,
  register: () => undefined,
  unregister: () => undefined,
  get: () => undefined,
});

export function useDragRegistry(): DragRegistry {
  return useContext(DragRegistryContext);
}

export interface DesignerDragProviderProps {
  designer: any;
  children?: ReactNode;
}

export function DesignerDragProvider(props: DesignerDragProviderProps) {
  const { designer } = props;
  const containers = useRef(new Map<string, DragContainerHandle>());
  const activeRef = useRef<any>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    // 键盘拖拽：空格拿起 → 方向键移动 → 空格放下（可访问性，也便于自动化验收）
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const registry = useMemo<DragRegistry>(
    () => ({
      enabled: true,
      designer,
      register: (handle) => containers.current.set(handle.id, handle),
      unregister: (id) => containers.current.delete(id),
      get: (id) => containers.current.get(id),
    }),
    [designer],
  );

  const pointerOf = (event: any) => {
    const activator: any = event && event.activatorEvent;
    const delta: any = (event && event.delta) || { x: 0, y: 0 };
    if (activator && typeof activator.clientX === 'number' && typeof activator.clientY === 'number') {
      return { x: activator.clientX + (delta.x || 0), y: activator.clientY + (delta.y || 0) };
    }
    return null;
  };

  // 指针落在哪个容器里：多个容器嵌套时取面积最小的（最深）
  const containerAt = (point: { x: number; y: number } | null) => {
    if (!point) return undefined;
    // 指针落在「表单项」宿主（标签/内边距）里时，先归到该宿主内的容器：
    // 外层画布 DragBox 的矩形也包含这个点，若先做矩形扫描会被判成画布内排序。
    const host = document
      .elementsFromPoint(point.x, point.y)
      .find(
        (el) => el instanceof HTMLElement && el.classList.contains('_fd-form-item-design'),
      ) as HTMLElement | undefined;
    if (host) {
      let inner: DragContainerHandle | undefined;
      let innerArea = Number.POSITIVE_INFINITY;
      containers.current.forEach((handle) => {
        const el = handle.getEl && handle.getEl();
        if (!el || !host.contains(el)) return;
        const rect = el.getBoundingClientRect();
        const area = rect.width * rect.height;
        if (area < innerArea) {
          innerArea = area;
          inner = handle;
        }
      });
      if (inner) return inner;
    }

    let hit: DragContainerHandle | undefined;
    let hitArea = Number.POSITIVE_INFINITY;
    containers.current.forEach((handle) => {
      const el = handle.getEl && handle.getEl();
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (
        point.x >= rect.left &&
        point.x <= rect.right &&
        point.y >= rect.top &&
        point.y <= rect.bottom
      ) {
        const area = rect.width * rect.height;
        if (area < hitArea) {
          hitArea = area;
          hit = handle;
        }
      }
    });
    return hit;
  };

  // 指针优先：只要指针落在某个 droppable 内就保留 over，避免经过空隙时 over 变 null 导致拖拽“回弹”
  const collisionDetection: CollisionDetection = (args) => {
    const within = pointerWithin(args);
    return within.length ? within : closestCenter(args);
  };

  const onDragStart = (event: DragStartEvent) => {
    const data: any = event.active.data.current || {};
    activeRef.current = data;
    if (data.kind === 'item' && typeof data.containerId === 'string') {
      const container = containers.current.get(data.containerId);
      container && container.onStart && container.onStart({ oldIndex: data.index });
      container && container.onUnchoose && container.onUnchoose({ oldIndex: data.index });
    }
  };

  const onDragEnd = (event: DragEndEvent) => {
    const activeData: any = event.active.data.current || {};
    const overData: any = event.over && event.over.data.current;
    if (!event.over || !overData) {
      activeRef.current = null;
      return;
    }
    // 当前指针位置 = 按下位置 + delta（activatorEvent 是按下时的坐标，用于算落点索引会永远不移动）
    const pointer = pointerOf(event);
    const pointerY = pointer ? pointer.y : null;

    // 1) 物料面板 → 容器
    if (activeData.kind === 'menu') {
      const point = pointerOf(event);
      const pointerContainer = containerAt(point);
      const containerId = (pointerContainer && pointerContainer.id) || overData.containerId;
      const container = containers.current.get(containerId);
      if (!container || !activeData.menu) return;
      const list = container.getInsertList ? container.getInsertList() : container.getList();
      const index = Math.max(0, Math.min(resolveDropIndex(event.over, pointerY, list.length), list.length));
      designer.dragMenu({ menu: activeData.menu, children: list, index, slot: container.getSlot() });
      activeRef.current = null;
      return;
    }

    // 2) 容器内排序：交给 DragBox（保持回调时序）
    if (activeData.kind === 'item') {
      const source = containers.current.get(activeData.containerId);
      if (!source) return;
      const point = pointerOf(event);
      const pointerContainer = containerAt(point);
      const targetContainerId = (pointerContainer && pointerContainer.id) || overData.containerId;
      if (activeData.containerId === targetContainerId) {
        const targetIndex = resolveDropIndex(event.over, pointerY, activeData.index);
        // 视图列表可能只是「槽位过滤」后的子集（表格单元格）：真实顺序要落到 getInsertList 上，
        // 否则改了过滤用的临时数组，画布上的规则没动。
        const viewList = source.getList();
        const list = source.getInsertList ? source.getInsertList() : viewList;
        if (targetIndex < 0 || targetIndex === activeData.index) {
          activeRef.current = null;
          return;
        }
        const moved = viewList[activeData.index];
        if (list === viewList) {
          list.splice(activeData.index, 1);
          const insert = targetIndex > activeData.index ? targetIndex - 1 : targetIndex;
          list.splice(insert, 0, moved);
        } else if (moved) {
          const neighbor = viewList[targetIndex];
          const from = list.indexOf(moved);
          if (from > -1) list.splice(from, 1);
          const at = neighbor ? list.indexOf(neighbor) : -1;
          list.splice(at > -1 ? at : list.length, 0, moved);
        }
        if (designer.refreshCanvasTree) designer.refreshCanvasTree();
        else if (designer.getJson && designer.setRule) designer.setRule(designer.getJson());
        activeRef.current = null;
        return;
      }

      // 3) 容器 ↔ 容器：权限校验后搬迁列表，补操作记录与树刷新
      const target = containers.current.get(targetContainerId);
      if (!target) return;
      const sourceList = source.getList();
      const sourceReal = source.getInsertList ? source.getInsertList() : sourceList;
      // 槽位过滤后的子集（表格单元格）不能直接落地，命中不了真实列表就退回视图列表
      const targetReal = target.getInsertList ? target.getInsertList() : target.getList();
      const targetList = target.getInsertList ? targetReal : target.getList();
      const rule = sourceList[activeData.index];
      if (!rule) return;
      const sourceMenu = rule._menu || rule._config || rule._fc_drag_tag;
      const targetMenu = target.getMenu();
      if (sourceMenu && targetMenu && designer.checkAllowDrag && !designer.checkAllowDrag(sourceMenu, targetMenu)) {
        return;
      }
      // group.put 的容量限制：目标容器声明 maxChildren 时不允许超额放入
      if (targetMenu && typeof targetMenu.maxChildren === 'number' && targetList.length >= targetMenu.maxChildren) {
        return;
      }
      const targetSlot = target.getSlot();
      const targetIndex = target.getInsertList
        ? targetList.length
        : Math.max(0, Math.min(resolveDropIndex(event.over, pointerY, targetList.length), targetList.length));
      const sourceIndex = sourceReal.indexOf(rule);
      if (sourceIndex > -1) sourceReal.splice(sourceIndex, 1);
      if (targetSlot) rule.slot = targetSlot;
      targetList.splice(targetIndex, 0, rule);
      designer.updateTree && designer.updateTree();
      designer.addOperationRecord && designer.addOperationRecord();
      // 目标/来源可能是嵌套容器的普通数组，必须重建画布根规则，内层 DragBox 才会重新渲染
      // 用导出 JSON 重新解析整棵树（新规则对象 → 新 ctx），内层 DragBox 才会重新渲染；
      // renderer 会复用未变化规则的 ctx，只 updateTree 不够。
      if (designer.getJson && designer.setRule) {
        try {
          designer.setRule(designer.getJson());
        } catch (e) {
          /* ignore */
        }
      } else if (designer.refreshCanvasTree) {
        designer.refreshCanvasTree();
      }
      activeRef.current = null;
    }
  };

  return (
    <DragRegistryContext.Provider value={registry}>
      <DndContext sensors={sensors} collisionDetection={collisionDetection} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        {props.children}
      </DndContext>
    </DragRegistryContext.Provider>
  );
}

/** 物料面板里可拖拽的物料项（`data.kind='menu'`） */
export function DragMenuSource(props: { menu: any; children: ReactNode }) {
  const registry = useDragRegistry();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: 'fc-menu-' + (props.menu && props.menu.name),
    data: { kind: 'menu', menu: props.menu },
  });
  return (
    // display: contents 让内部物料项直接参与左侧的 grid 布局（否则多包一层 div 会把格子挤窄）
    <div
      ref={setNodeRef}
      className={isDragging ? 'fc-menu-dragging' : undefined}
      {...attributes}
      {...listeners}
      style={{ display: 'contents' }}
    >
      {props.children}
    </div>
  );
}

/** DragBox 内部用它注册可放置容器 */
export function useDragDroppable(containerId: string, data: Record<string, any>) {
  return useDroppable({ id: containerId, data });
}

export default DesignerDragProvider;
