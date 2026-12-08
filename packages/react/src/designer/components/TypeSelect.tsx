/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/TypeSelect.vue`。
 *
 * 物料"类型切换"下拉：当前选中物料可切换到同组（或 `config.switchType` 指定的可切换集合）的其他物料，
 * 切换时保留 `title/info/field/validate/control/$required`、`computed.hidden`、`name/id/on`，
 * 然后原位替换画布规则并刷新树、重新选中。
 *
 * React 差异：`a-dropdown` → antd `Dropdown` + `menu`；`designer.setupState` 从 `useDesigner()` 取；
 * `this.$nextTick` → `queueMicrotask`；`replaceRule.type === 'DragTool'` 时取 children[0] 的语义保留。
 */
import { Dropdown, Tag } from 'antd';

import { useDesigner } from '../designerState';

export interface TypeSelectProps {
  disabled?: boolean;
}

export function TypeSelect(props: TypeSelectProps) {
  const designer = useDesigner();
  const t = designer.t;
  const activeRule = designer.activeRule;
  const customForm = designer.customForm;
  const getConfig = designer.getConfig || ((_key: string, def?: any) => def);
  const menuList = designer.menuList || [];
  const hiddenItem = designer.hiddenItem || [];

  const computeMenus = (): any[] => {
    let menus: any[] = [];
    if (!activeRule) return menus;
    const name = activeRule._menu && activeRule._menu.name;
    const switchConfig = getConfig('switchType', []);
    if (switchConfig === false) {
      return menus;
    }
    const switchs: string[] = [];
    (switchConfig || []).forEach((lst: string[]) => {
      if (lst.indexOf(name) > -1) {
        switchs.push(...lst);
      }
    });
    const uniqueSwitchs = switchs.filter((key, idx) => key !== name && switchs.indexOf(key) === idx);
    if (uniqueSwitchs.length) {
      menuList.forEach((item: any) => {
        (item.list || []).forEach((menu: any) => {
          if (uniqueSwitchs.indexOf(menu.name) > -1) {
            menus.push(menu);
          }
        });
      });
    } else {
      menuList.forEach((item: any) => {
        if (activeRule._menu && item.name === activeRule._menu.menu) {
          (item.list || []).forEach((menu: any) => {
            if (menu.name !== name) {
              menus.push(menu);
            }
          });
        }
      });
    }
    return menus.filter((menu) => hiddenItem.indexOf(menu.name) === -1);
  };

  const menus = computeMenus();
  const disabled = !!props.disabled || !menus.length;

  const label = activeRule
    ? t('com.' + (activeRule._menu && activeRule._menu.name) + '.name') || (activeRule._menu && activeRule._menu.label)
    : customForm
      ? t('com.' + customForm.config.name + '.name') || customForm.config.label || customForm.config.name
      : '';

  const handleCommand = (item: any) => {
    const currentActive = activeRule;
    let rule = currentActive;
    if (!rule._menu.inside) {
      rule = rule.__fc__.parent.rule;
    }
    const parent = rule.__fc__.parent.rule;
    const children = parent.children;
    const replaceRule = designer.makeRule ? designer.makeRule(item) : undefined;
    if (!replaceRule) return;
    let newRule = replaceRule;
    if (replaceRule.type === 'DragTool') {
      newRule = replaceRule.children[0];
    }
    if (newRule.field && currentActive.field) {
      ['title', 'info', 'field', 'validate', 'control', '$required'].forEach((k) => {
        newRule[k] = currentActive[k];
      });
    } else if (currentActive && currentActive.computed && currentActive.computed.hidden) {
      newRule.computed = { hidden: currentActive.computed.hidden };
    }
    if (currentActive.name) {
      newRule.name = currentActive.name;
    }
    ['name', 'id', 'on'].forEach((k) => {
      if (currentActive[k]) {
        newRule[k] = currentActive[k];
      }
    });
    children.splice(children.indexOf(rule), 1, replaceRule);
    queueMicrotask(() => {
      if (designer.updateTree) designer.updateTree();
      if (designer.triggerActive) designer.triggerActive(newRule);
    });
  };

  return (
    <span className="_fd-type-select">
    <Dropdown
      disabled={disabled}
      trigger={['click']}
      menu={{
        items: menus.map((item) => ({
          key: item.name,
          label: (
            <div>
              <i className={'fc-icon ' + (item.icon || 'icon-input')} />
              {t('com.' + item.name + '.name') || item.label}
            </div>
          ),
          onClick: () => handleCommand(item),
        })),
        className: '_fd-type-select-pop',
      }}
    >
      <Tag color="success" style={{ cursor: disabled ? 'default' : 'pointer' }}>
        {label}
        {!disabled ? <i className="fc-icon icon-down" /> : null}
      </Tag>
    </Dropdown>
    </span>
  );
}

TypeSelect.displayName = 'TypeSelect';

export default TypeSelect;
