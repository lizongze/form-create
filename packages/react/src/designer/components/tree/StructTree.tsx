/**
 * 结构树（D4c）：对照 `components/StructTree.vue`（209 行）+ `FcDesigner.vue` 树页签里的节点插槽。
 *
 * 数据来自 `designer.treeInfo`（`updateTree` 用 `getRuleTree` 生成）；选中节点 → `triggerActive`；
 * 节点右侧「更多」菜单 → 复制 / 加子级 / 删除（`toolHandle`）；支持搜索与拖拽（落点由 FcTree 判定）。
 *
 * 拖拽落地的业务动作对齐上游 `onDrop`：算出真实规则列表（处理 `inside` 容器与 DragTool 外壳），
 * 用 `resolveMoveIndex` 归一插入位后搬迁列表，再 `updateTree + addOperationRecord`。
 */
import { Dropdown } from 'antd';
import { forwardRef, useImperativeHandle, useRef } from 'react';

import FcTree from './FcTree';
import type { FcTreeHandle } from './FcTree';
import { beforeDropAllowed, defaultGetChildren, defaultGetKey, resolveMoveIndex } from './treeUtils';
import { useDesigner } from '../../designerState';

export interface StructTreeHandle {
  filter: (val: string) => void;
  clear: () => void;
}

export interface StructTreeProps {
  getKey?: (item: any) => any;
  getChildren?: (item: any) => any[];
}

export const StructTree = forwardRef<StructTreeHandle, StructTreeProps>(function StructTree(props, ref) {
  const designer: any = useDesigner();
  const t = designer.t || ((k: string) => k);
  const treeRef = useRef<FcTreeHandle>(null);
  const getKey = props.getKey || defaultGetKey;
  const getChildren = props.getChildren || defaultGetChildren;
  const treeData = Array.isArray(designer.treeInfo) ? designer.treeInfo : [];

  useImperativeHandle(ref, () => ({
    filter: (val: string) => treeRef.current && treeRef.current.filter(val),
    clear: () => treeRef.current && treeRef.current.clear(),
  }));

  const filterNode = (val: string, data: any) =>
    !val ||
    String(data.id || '').indexOf(val) > -1 ||
    String(data.rule?.field || '').indexOf(val) > -1 ||
    String(data.rule?.name || '').indexOf(val) > -1 ||
    String(data.rule?.title || '').indexOf(val) > -1 ||
    String(data.rule?.__fc__?.refRule?.__$title?.value || '').indexOf(val) > -1 ||
    (typeof data.rule?.children?.[0] === 'string' && data.rule.children[0].indexOf(val) > -1);

  const canInner = (item: any) => {
    const rule = item?.rule;
    if (!rule) return false;
    const menu = rule._menu;
    if (!menu) return true;
    if (menu.drag === true) return true;
    if (menu.children) return true;
    return false;
  };

  const beforeDrag = ({ dragItem }: any) => {
    const rule = dragItem?.rule;
    if (!rule) return false;
    const permission = designer.getPermission ? designer.getPermission(rule) : {};
    return !(permission?.move === false || designer.hiddenDragBtn);
  };

  const getMovableRule = (rule: any) => {
    if (!rule) return null;
    if (rule._menu?.inside) return rule;
    return (rule.__fc__ && rule.__fc__.parent && rule.__fc__.parent.rule) || rule;
  };

  const getRuleTop = (rule: any) => {
    let parent = rule?.__fc__?.parent?.rule;
    let current = rule;
    const config = parent?._menu;
    if (config && config.inside) {
      current = parent;
      parent = parent.__fc__?.parent?.rule;
    }
    return { root: parent, parent: current };
  };

  const getRuleParentInfo = (rule: any) => {
    const moveRule = getMovableRule(rule);
    const parentRule = (moveRule && moveRule.__fc__ && moveRule.__fc__.parent && moveRule.__fc__.parent.rule) || null;
    return { moveRule, parentRule, list: (parentRule && parentRule.children) || [] };
  };

  const getRootRuleList = (fallbackRule: any) => {
    const firstRoot = (treeData || [])[0];
    if (firstRoot?.rule) {
      const { list } = getRuleParentInfo(firstRoot.rule);
      if (Array.isArray(list) && list.length > 0) return list;
      const mr = getMovableRule(firstRoot.rule);
      if (mr && Array.isArray(mr.children)) return mr.children;
      return list || [];
    }
    if (fallbackRule) return getRuleTop(fallbackRule).root?.children || [];
    return [];
  };

  const beforeDrop = ({ dragItem, toParent }: any) => {
    const dragRule = dragItem?._menu ? dragItem : dragItem?.rule;
    const toParentRule = toParent?._menu ? toParent : toParent?.rule;
    if (!dragRule || !toParentRule) return !!(dragRule && dragRule._menu?.menu);
    return beforeDropAllowed(dragRule, toParentRule);
  };

  const onDrop = (payload: any) => {
    const dragItem = payload?.dragItem;
    if (!dragItem) return false;
    const sourceInfo = getRuleParentInfo(dragItem.rule);
    if (!sourceInfo.moveRule || !sourceInfo.list) return false;

    let targetList: any[] | null = null;
    const targetIndex = payload.toIndex;
    if (payload.dropType === 'inner') {
      const targetItem = payload.toParent;
      if (!targetItem) return false;
      if (!Array.isArray(targetItem.rule.children)) targetItem.rule.children = [];
      targetList = targetItem.rule.children;
    } else if (payload.toKey === '__root__') {
      targetList = getRootRuleList(dragItem.rule);
    } else {
      const targetItem = payload.dropItem;
      const targetInfo = targetItem ? getRuleParentInfo(targetItem.rule) : null;
      targetList = (targetInfo && targetInfo.list) || null;
    }
    if (!targetList) return false;

    const { index, noop } = resolveMoveIndex(sourceInfo.list, targetList, sourceInfo.moveRule, targetIndex);
    if (noop) return false;
    delete sourceInfo.moveRule.slot;
    designer.handleSortBefore && designer.handleSortBefore();
    sourceInfo.list.splice(sourceInfo.list.indexOf(sourceInfo.moveRule), 1);
    targetList.splice(index, 0, sourceInfo.moveRule);
    designer.handleSortAfter && designer.handleSortAfter({ rule: sourceInfo.moveRule });
    designer.updateTree && designer.updateTree();
    return true;
  };

  const renderLabel = (data: any) => {
    const rule = data.rule || {};
    const menu = rule._menu || {};
    const title =
      String(rule.__fc__?.refRule?.__$title?.value || rule.title || '').trim() ||
      (rule.props && rule.props.label) ||
      t('com.' + (menu.name || '') + '.name') ||
      menu.label ||
      rule.type;
    const items = [];
    if (rule._fc_drag_tag !== '_') {
      items.push({ key: 'copy', label: t('props.copy'), onClick: () => designer.toolHandle(rule, 'copy') });
    }
    if (menu.children && rule._fc_drag_tag !== '_') {
      items.push({ key: 'addChild', label: t('form.appendChild'), onClick: () => designer.toolHandle(rule, 'addChild') });
    }
    items.push({ key: 'delete', label: t('props.delete'), onClick: () => designer.toolHandle(rule, 'delete') });
    return (
      <div className="_fc-tree-node" style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
        <div className="_fc-tree-label" style={{ flex: 1, minWidth: 0 }}>
          <i className={'fc-icon ' + (menu.icon || 'icon-cell')} />
          <span style={{ marginLeft: 4 }}>{title}</span>
        </div>
        {!data.slot ? (
          <div className="_fc-tree-more" onClick={(e) => e.stopPropagation()}>
            <Dropdown menu={{ items }} trigger={['click']}>
              <i className="fc-icon icon-more" />
            </Dropdown>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <FcTree
      ref={treeRef}
      data={treeData}
      indent={10}
      defaultExpandAll
      draggable
      placeholder={t('designer.search')}
      filterNodeMethod={filterNode}
      getKey={getKey}
      getChildren={getChildren}
      canInnerDrop={canInner}
      beforeDrag={beforeDrag}
      beforeDrop={beforeDrop}
      onSelect={(item: any) => designer.triggerActive && designer.triggerActive(item?.rule)}
      onDrop={onDrop}
      ensureChildren
    >
      {({ data }: any) => renderLabel(data)}
    </FcTree>
  );
});

StructTree.displayName = 'StructTree';

export default StructTree;
