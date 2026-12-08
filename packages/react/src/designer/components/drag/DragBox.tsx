/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/DragBox.vue`（49 行）。
 *
 * 画布/容器内的可排序列表。上游用 vuedraggable（Sortable.js），本移植用 **@dnd-kit**（用户选定方案 A）：
 * - 容器：`_fd-<tag>-drag _fd-drag-box`，无内容时追加 `drag-holder`；
 * - 每个条目渲染为 `_fc-<tag>-item _fd-drag-item`，通过 `DragItemContext` 把
 *   `attributes/listeners/setActivatorNodeRef` 交给 `DragTool` 的移动把手（保持"只能拖把手"）；
 * - 在画布共享 `DndContext` 内（`DragRegistry.enabled`）时，本组件只注册容器与本地排序入口，
 *   由 `DesignerDragProvider` 统一处理物料拖入与跨容器移动；
 * - 独立使用时退回自带 `DndContext`（测试/SSR 场景），保证组件可单独工作。
 *
 * 排序回调时序对齐 vuedraggable：start → unchoose → end；真正的列表搬迁由 designer 的
 * `dragStart/dragUnchoose/dragEnd` 完成（`makeDrag` 注入），容器不动手，避免双重移动；
 * 没有 designer 回调（独立使用）时容器自己搬。
 */
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { createContext, forwardRef, useContext, useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

import { useDragDroppable, useDragRegistry } from './DragProvider';
import { dragItemId, moveItem } from './util';

export interface DragItemState {
  attributes: Record<string, any>;
  listeners: Record<string, any> | undefined;
  setActivatorNodeRef: (el: HTMLElement | null) => void;
  isDragging: boolean;
}

const DragItemContext = createContext<DragItemState | null>(null);

export function useDragItem(): DragItemState | null {
  return useContext(DragItemContext);
}

export interface DragBoxProps {
  rule?: any;
  tag?: string;
  list?: any[];
  children?: ReactNode;
  formCreateInject?: any;
  onStart?: (evt: any) => void;
  onUnchoose?: (evt: any) => void;
  onEnd?: (evt: any) => void;
  onAdd?: (evt: any) => void;
  /** false = 强制独立 DndContext（不接入画布跨容器拖拽），表格单元格用 */
  external?: boolean;
  /** 落地插入用的真实列表（表格单元格传整张表的 children；默认与 list 相同） */
  insertList?: any[];
  [key: string]: any;
}

function SortableItem(props: {
  id: string;
  tag: string;
  containerId: string;
  index: number;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id: props.id,
      data: { kind: 'item', containerId: props.containerId, index: props.index },
    });
  const style: any = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={'_fc-' + props.tag + '-item _fd-drag-item' + (isDragging ? ' is-dragging' : '')}
    >
      <DragItemContext.Provider value={{ attributes, listeners, setActivatorNodeRef, isDragging }}>
        {props.children}
      </DragItemContext.Provider>
    </div>
  );
}

export const DragBox = forwardRef<HTMLDivElement, DragBoxProps>(function DragBox(props, ref) {
  const tag = props.tag || 'default';
  const inject = props.formCreateInject || {};
  const items: any[] = props.list || inject.children || [];
  const ids = items.map((item, index) => dragItemId(item, index));
  const registry = useDragRegistry();
  const useShared = registry.enabled && props.external !== false;
  const uid = useId();
  const containerId = 'fc-dragbox-' + uid;
  const containerElRef = useRef<HTMLDivElement | null>(null);
  // setRule 重建后 children 数组是新对象；注册表里的 getList 必须读最新引用，否则排序会落到旧数组
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const localEnd = (from: number, to: number) => {
    const evt = { oldIndex: from, newIndex: to, item: items[to], from: { el: null }, to: { el: null } };
    const hasDesignerCallbacks = typeof props.onEnd === 'function';
    if (!hasDesignerCallbacks) {
      moveItem(items, from, to);
    }
    props.onEnd && props.onEnd({ ...evt, moved: from !== to });
  };

  const containerRule = inject.rule;
  const containerMenu = containerRule && (containerRule._config || containerRule._menu);

  // 注册到画布共享 DndContext
  const { setNodeRef: setDroppableRef } = useDragDroppable(containerId, {
    kind: 'container',
    containerId,
    length: items.length,
  });

  useEffect(() => {
    if (!useShared) return undefined;
    registry.register({
      id: containerId,
      getList: () => itemsRef.current,
      getInsertList: () => props.insertList || itemsRef.current,
      getMenu: () => containerMenu,
      getSlot: () => (containerRule && containerRule.slot) || undefined,
      getEl: () => containerElRef.current,
      moveWithin: (from: number, to: number) => {
        props.onUnchoose && props.onUnchoose({ oldIndex: from });
        props.onStart && props.onStart({ oldIndex: from });
        localEnd(from, to);
      },
      onStart: props.onStart,
      onUnchoose: props.onUnchoose,
    });
    return () => registry.unregister(containerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerId, useShared, items.length]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const childList = Array.isArray(props.children) ? props.children : props.children ? [props.children] : [];
  const keyMap: Record<string, any> = {};
  childList.forEach((child: any) => {
    if (child && child.key != null) {
      keyMap[String(child.key)] = child;
    }
  });

  const nodeOf = (item: any, index: number): ReactNode => {
    const id = dragItemId(item, index);
    return keyMap[id] || keyMap[id + 'fc'] || keyMap['_' + id] || childList[index] || null;
  };

  const standaloneStart = (evt: DragStartEvent) => {
    const oldIndex = ids.indexOf(String(evt.active.id));
    props.onUnchoose && props.onUnchoose({ oldIndex, item: items[oldIndex], from: { el: null } });
    props.onStart && props.onStart({ oldIndex, item: items[oldIndex], from: { el: null } });
  };

  const standaloneEnd = (evt: DragEndEvent) => {
    const from = ids.indexOf(String(evt.active.id));
    const to = evt.over ? ids.indexOf(String(evt.over.id)) : -1;
    localEnd(from, to);
  };

  const className = [
    '_fd-' + tag + '-drag',
    '_fd-drag-box',
    childList.length ? '' : 'drag-holder',
  ]
    .filter(Boolean)
    .join(' ');

  const body = (
    <SortableContext items={ids} strategy={verticalListSortingStrategy}>
      {items.map((item, index) => (
        <SortableItem
          key={ids[index]}
          id={ids[index]}
          tag={tag}
          containerId={containerId}
          index={index}
        >
          {nodeOf(item, index)}
        </SortableItem>
      ))}
    </SortableContext>
  );

  return (
    <div
      ref={(node) => {
        containerElRef.current = node as HTMLDivElement | null;
        setDroppableRef(node);
        if (typeof ref === 'function') ref(node);
        else if (ref) (ref as any).current = node;
      }}
      className={className}
    >
      {useShared ? (
        body
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={standaloneStart}
          onDragEnd={standaloneEnd}
        >
          {body}
        </DndContext>
      )}
    </div>
  );
});

DragBox.displayName = 'DragBox';

export default DragBox;
