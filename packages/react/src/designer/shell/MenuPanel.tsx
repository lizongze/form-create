/**
 * 左栏（`FcDesigner.vue` 的 `._fc-l`，D5d）：菜单分组（43 个物料）/ 树面板占位 / JSON 预览 / 语言配置。
 *
 * 物料点击 → `clickMenu`（拖拽接线在 D6b）；分组标题可折叠；`hiddenMenu` / `hiddenItem` 过滤。
 * 树面板等 D4c 的 `StructTree`/`FcTree` 到位后替换占位（当前显示明确提示，不静默空白）。
 */
import JsonPreview from '../components/JsonPreview';
import { useRef, useState } from 'react';

import { DragMenuSource } from '../components/drag/DragProvider';
import LanguageConfig from '../components/LanguageConfig';
import StructTree from '../components/tree/StructTree';

export interface MenuPanelProps {
  designer: any;
}

export function MenuPanel(props: MenuPanelProps) {
  const { designer } = props;
  const state = designer.state;
  const t = state.t;
  // 分组折叠用组件本地状态：menuList() 返回的是普通数组（非 MobX 可观察），
  // 直接改 group.hidden 不会触发重渲染——这是「左侧组件组折叠不了」的根因。
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    (designer.menuList() || []).forEach((group: any) => {
      if (group && group.name) init[group.name] = !!group.hidden;
    });
    return init;
  });
  const toggleGroup = (name: string) => setCollapsed((prev) => ({ ...prev, [name]: !prev[name] }));
  const scrollRef = useRef<HTMLDivElement>(null);
  const jumpToGroup = (name: string) => {
    setCollapsed((prev) => ({ ...prev, [name]: false }));
    const scroller = scrollRef.current;
    const target = scroller && scroller.querySelector('[data-fc-group="' + name + '"]');
    if (scroller && target) {
      scroller.scrollTo({ top: (target as HTMLElement).offsetTop - 8, behavior: 'smooth' });
    }
  };
  if (state.hiddenLeft) return null;

  const width = state.activeModule === 'language' ? '450px' : '266px';

  const renderMenu = () => (
    <div className="_fc-l-body" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="_fc-l-tabs" style={{ height: 40 }}>
        <div
          className={'_fc-l-tab' + (state.activeMenuTab === 'menu' ? ' active' : '')}
          onClick={() => {
            state.activeMenuTab = 'menu';
          }}
        >
          {t('menu.component')}
        </div>
        <div
          className={'_fc-l-tab' + (state.activeMenuTab === 'tree' ? ' active' : '')}
          onClick={() => {
            state.activeMenuTab = 'tree';
          }}
        >
          {t('menu.tree')}
        </div>
      </div>
      {state.activeMenuTab === 'menu' ? (
        <>
          {/* 分组导航：面板较高时「布局组件」会落在滚动区外，这里给一键定位 */}
          <div className="_fc-l-nav" style={{ display: 'flex', flexWrap: 'wrap', gap: 4, padding: '4px 6px' }}>
            {(designer.menuList() || []).map((group: any) =>
              group && state.hiddenMenu.indexOf(group.name) === -1 ? (
                <span
                  key={'nav-' + group.name}
                  style={{
                    fontSize: 12,
                    padding: '0 6px',
                    border: '1px solid #e5e7eb',
                    borderRadius: 10,
                    cursor: 'pointer',
                    color: '#595959',
                  }}
                  onClick={() => jumpToGroup(group.name)}
                >
                  {t('menu.' + group.name) || group.title}
                </span>
              ) : null,
            )}
          </div>
        <div ref={scrollRef} style={{ flex: 1, overflow: 'auto' }}>
          {(designer.menuList() || []).map((group: any, index: number) => {
            if (!group || state.hiddenMenu.indexOf(group.name) > -1) return null;
            return (
              <div className="_fc-l-group" key={group.name || index} data-fc-group={group.name}>
                <h4 className="_fc-l-title" onClick={() => toggleGroup(group.name)}>
                  {t('menu.' + group.name) || group.title}
                  <i className={'fc-icon icon-arrow' + (collapsed[group.name] ? '' : ' down')} />
                </h4>
                <div className="_fc-l-list" style={{ display: collapsed[group.name] ? 'none' : undefined }}>
                  {(group.list || []).map((item: any) => {
                    if (!item || state.hiddenItem.indexOf(item.name) > -1) return null;
                    return (
                      <DragMenuSource menu={item} key={item.name}>
                        <div className="_fc-l-item" onClick={() => designer.clickMenu(item)}>
                          <div className="_fc-l-icon">
                            <i className={'fc-icon ' + (item.icon || 'icon-input')} />
                          </div>
                          <span className="_fc-l-name">{t('com.' + item.name + '.name') || item.label}</span>
                        </div>
                      </DragMenuSource>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        </>
      ) : (
        <div className="_fc-tree-panel" style={{ flex: 1, overflow: 'auto', padding: 8 }}>
          <StructTree />
        </div>
      )}
    </div>
  );

  return (
    <div className="_fc-l" style={{ width, flex: `0 0 ${width}` }}>
      <div
        className="_fc-l-close"
        onClick={() => {
          state.hiddenLeft = true;
        }}
      >
        <i className="fc-icon icon-arrow" />
      </div>
      {state.activeModule === 'language' ? <LanguageConfig /> : null}
      {state.activeModule === 'json' ? <JsonPreview /> : null}
      {state.activeModule === 'base' ? renderMenu() : null}
    </div>
  );
}

export default MenuPanel;
