/**
 * 左侧模块条（`FcDesigner.vue` 的 `._fc-l-menu`，D5d）。
 * 组件 / 语言 / JSON 三个模块；AI 面板按需求不接（上游第四项）。
 */
import { Tooltip } from 'antd';

export interface LeftModuleBarProps {
  designer: any;
}

export function LeftModuleBar(props: LeftModuleBarProps) {
  const { designer } = props;
  const state = designer.state;
  const t = state.t;
  if (state.hiddenLeft) return null;
  if (designer.getConfig('showMenuBar') === false) return null;

  const item = (module: string, title: string, icon: string) => (
    <Tooltip title={title} placement="right">
      <div
        className={'_fc-l-menu-item' + (state.activeModule === module ? ' active' : '')}
        onClick={() => {
          state.activeModule = module;
        }}
      >
        <i className={'fc-icon ' + icon} />
      </div>
    </Tooltip>
  );

  return (
    <div className="_fc-l-menu" style={{ width: 40, flex: '0 0 40px' }}>
      {item('base', t('designer.comList'), 'icon-menu')}
      {designer.getConfig('showLanguage', true) ? item('language', t('language.name'), 'icon-language') : null}
      {designer.getConfig('showJsonPreview', true) ? item('json', 'JSON', 'icon-script') : null}
    </div>
  );
}

export default LeftModuleBar;
