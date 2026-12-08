/**
 * 「标签页」容器的子节点列表（选项卡增删改）。
 *
 * 商业版在属性面板里给容器类物料提供了子节点列表；移植版上游没有这一块，
 * 结果标签页只能靠画布上的子节点拖拽，用户既加不了选项卡、也改不了标题。
 * 这里做一个最小等价物：列出 `aTabs` 的真实子选项卡（跳过 DragTool 壳），
 * 支持新增、改标题、删除，操作全部落在规则对象上并刷新画布。
 */
import { Button, Input } from 'antd';

import { useDesignerT } from '../designerState';

export interface TabChildrenProps {
  designer: any;
}

export function TabChildren(props: TabChildrenProps) {
  const { designer } = props;
  const state = designer.state;
  const t = useDesignerT();
  const rule = state.activeRule;
  const panes = rule && designer.getTabPanes ? designer.getTabPanes(rule) : [];

  return (
    <div className="_fd-tab-children">
      <div className="_fd-tab-children-head">
        <span>{t('designer.childrenList')}</span>
        <Button
          size="small"
          type="text"
          className="_fd-tab-children-add"
          title={t('designer.addTab')}
          onClick={() => designer.addTabPane(rule)}
        >
          <i className="fc-icon icon-add2" />
        </Button>
      </div>
      {panes.length ? (
        panes.map((pane: any, index: number) => (
          <div className="_fd-tab-child" key={pane._fc_id || index}>
            <span className="_fd-tab-child-index">{index + 1}</span>
            <Input
              size="small"
              className="_fd-tab-child-input"
              value={designer.tabPaneTitle ? designer.tabPaneTitle(pane) : (pane.props && pane.props.tab) || ''}
              placeholder={t('com.aTabPane.props.tab')}
              onChange={(e) => designer.setTabPaneTitle(pane, e.target.value)}
            />
            <Button
              size="small"
              type="text"
              className="_fd-tab-child-remove"
              title={t('designer.removeTab')}
              onClick={() => designer.removeTabPane(rule, pane)}
            >
              <i className="fc-icon icon-delete" />
            </Button>
          </div>
        ))
      ) : (
        <div className="_fd-tab-children-empty">{t('designer.emptyTabs')}</div>
      )}
    </div>
  );
}

export default TabChildren;
