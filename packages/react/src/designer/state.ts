/**
 * 设计器状态层（`FcDesigner.vue` setup 的 React 化，D5a 第一批）。
 *
 * 上游 `setup()` 有 ~2,200 行：`data`（reactive）+ 120 余个 `methods`。这里按"可独立验证的纯逻辑"
 * 先落第一批，其余在 D5b/D5c 补齐（文件末尾有明确的待补清单，不做静默省略）：
 *
 * 已覆盖（与上游逐行对应）：
 * - 配置读取：`getConfig` 的 12 个键与默认值、`configRef` 派生（fieldReadonly/hiddenMenu/hiddenItem/
 *   hiddenDragMenu/hiddenDragBtn/configFormOrderStyle）、`dragHeight`、`t`（locale 切换）；
 * - 菜单：`menuList`、`addMenu/removeMenu/setMenuItem/appendMenuItem/removeMenuItem`、`initMenuDefaultCollapse`；
 * - 物料：`dragRuleList`、`addComponent`、`makeRule`、`tidyRuleConfig`、`loadRule`、`parseRule`；
 * - 拖拽壳：`makeDrag/makeDragRule/makeChildren`；
 * - 规则进出口：`getRule/getJson/setRule`、`getOption/getOptions/getOptionsJson/setOption/setOptions/mergeOptions/updateOptionsValue`。
 *
 * 待补（D5b/D5c）：`triggerActive/toolActive/updateRuleFormData/handleChange/watchActiveRule`、
 * 拖拽事件 `dragStart/dragEnd/dragAdd/dragPut/dragUnchoose`、操作记录（undo/redo）、
 * 预览与 SQL/HTML 导出、`treeInfo/updateTree`、`inputForm` 等。
 */
import { observable } from 'mobx';

import { deepCopy, hasProperty, is, lower, mergeProps, toArray, uniqueId, upper } from '../utils';
import { pruneEmptyLabelCol } from '../core/frame/util';
import ruleList, { defaultDrag } from './config';
import menus from './config/menu';
import formBase from './config/base/form';
import fieldBase from './config/base/field';
import styleBase from './config/base/style';
import validateBase from './config/base/validate';
import { designerForm } from './utils/form';
import { sqlAlterTemplate, sqlTemplate } from './utils/sql';
import {
  copyTextToClipboard,
  formTemplate,
  getFormRuleDescription,
  getRuleDescription,
  getRuleTree,
  htmlTemplate,
  isNull,
  uniqueArray,
} from './utils';

export interface DesignerConfig {
  fieldReadonly?: boolean;
  hiddenMenu?: string[];
  hiddenItem?: string[];
  hiddenDragMenu?: boolean;
  hiddenDragBtn?: boolean;
  configFormOrder?: string[];
  collapseMenu?: string[];
  formOptions?: Record<string, any>;
  baseRule?: any;
  componentRule?: Record<string, any>;
  validateRule?: any;
  formRule?: any;
  updateDefaultRule?: Record<string, any>;
  device?: string;
  updateConfigOnBlur?: boolean;
  showStyleForm?: boolean;
  showPropsForm?: boolean;
  showControl?: boolean;
  hiddenFormConfig?: string[];
  disabledFormConfig?: string[];
  localeOptions?: any[];
  switchType?: any;
  checkFieldUnique?: boolean;
  showLanguage?: boolean;
  fontFamily?: any[];
  autoActive?: boolean;
  hiddenItemConfig?: Record<string, any>;
  disabledItemConfig?: Record<string, any>;
  beforeActiveRule?: (ctx: { rule: any }) => boolean | undefined;
  relationField?: boolean;
  fieldLeafSelectable?: boolean;
  fieldList?: any[];
  [key: string]: any;
}

const FORM_OPTIONS_DEFAULT: Record<string, any> = {
  form: {
    layout: 'horizontal',
    labelAlign: 'right',
    size: 'middle',
    colon: false,
    labelCol: { style: { width: '125px' } },
    wrapperCol: { span: 24 },
  },
};

export function getConfigDefault(key: string): any {
  switch (key) {
    case 'formOptions':
      return FORM_OPTIONS_DEFAULT;
    case 'localeOptions':
      return [
        { value: 'zh-cn', label: '简体中文' },
        { value: 'en', label: 'English' },
      ];
    case 'switchType':
      return [];
    case 'hiddenItemConfig':
    case 'disabledItemConfig':
      return {};
    case 'fontFamily':
      return ['Microsoft YaHei', 'SimSun', 'SimHei', 'KaiTi', 'FangSong', 'Arial', 'sans-serif', 'monospace'];
    case 'showStyleForm':
    case 'showPropsForm':
    case 'showControl':
    case 'autoActive':
      return true;
    case 'checkFieldUnique':
      return true;
    default:
      return undefined;
  }
}

export function createDesignerState(
  config: DesignerConfig = {},
  options: { t?: any; locale?: any; emit?: (event: string, ...args: any[]) => void } = {},
) {
  const configRef = config || {};
  const t = options.t || ((key: string) => key);
  const emit = options.emit || (() => undefined);

  const getConfig = (key: string, def?: any) => {
    const value = configRef[key];
    if (value !== undefined) return value;
    const fallback = getConfigDefault(key);
    return fallback !== undefined ? fallback : def;
  };

  const dragHeight = (height?: any) => {
    if (!height) return '100%';
    return is.Number(height) ? `${height}px` : height;
  };

  const fieldReadonly = getConfig('fieldReadonly') !== false;
  const hiddenMenu = getConfig('hiddenMenu') || [];
  const hiddenItem = getConfig('hiddenItem') || [];
  const hiddenDragMenu = getConfig('hiddenDragMenu') === true;
  const hiddenDragBtn = getConfig('hiddenDragBtn') === true;

  const analysisMenuProps = (props: any, ...args: any[]) => {
    if (Array.isArray(props)) {
      return deepCopy(props);
    } else if (typeof props === 'function') {
      return props(...args);
    }
    return [];
  };

  const tidyRuleConfig = (orgRule: any, configRule: any, ...args: any[]): any[] => {
    const org = analysisMenuProps(orgRule, ...args);
    if (configRule) {
      if (is.Function(configRule)) {
        return configRule(...args);
      }
      if (configRule.rule) {
        let rule = configRule.rule(...args);
        if (configRule.prepend) {
          rule = [...rule, ...org];
        } else if (configRule.append) {
          rule = [...org, ...rule];
        }
        return rule;
      }
    }
    return org;
  };

  const state: any = observable(
    {
      t,
      config: configRef,
      hiddenMenu,
      hiddenItem,
      hiddenDragMenu,
      hiddenDragBtn,
      fieldReadonly,
      device: configRef.device || 'pc',
      // 右栏宽度（拖动收起按钮调整；收起再展开时保留）
      rightWidth: 320,
      activeModule: 'base',
      activeTab: 'form',
      activeMenuTab: 'menu',
      activeRule: null,
      activePermission: {},
      children: [],
      treeInfo: [],
      cacheProps: {},
      dragRuleList: {} as Record<string, any>,
      formOptions: {} as Record<string, any>,
      oldOptionsKeys: [] as string[],
      oldSql: null,
      operation: { idx: -1, list: [] },
      moveRule: null,
      addRule: null,
      added: null,
      unloadStatus: false,
      bus: { $on() {}, $off() {}, $emit() {} },
      dragForm: { rule: [], api: {} },
      form: { rule: [], api: {}, value: {}, option: {} },
      baseForm: { isShow: false, rule: [], api: {}, value: {}, options: {} },
      styleForm: { isShow: false, rule: [], api: {}, value: {}, options: {} },
      validateForm: { isShow: false, rule: [], api: {}, value: {}, options: {} },
      propsForm: { isShow: false, rule: [], api: {}, value: {}, options: {} },
      customForm: { isShow: false, config: null, key: '', rule: [], api: {}, options: {} },
      preview: { state: false, rule: [], option: {}, api: {}, sql: '', status: 'form' },
      inputForm: { state: false, rule: [], option: {}, api: {}, data: {}, key: '' },
      eventShow: false,
      previewStatus: 'form',
    },
    {},
    { deep: false },
  );

  // ---------- 菜单 ----------
  const defaultMenus: any[] = deepCopy(menus);

  const menuList = () => defaultMenus;

  const initMenuDefaultCollapse = () => {
    const collapseMenu = configRef.collapseMenu || [];
    if (Array.isArray(collapseMenu)) {
      menuList().forEach((item: any) => {
        if (!item) return;
        if (item.hidden === undefined && collapseMenu.indexOf(item.name) > -1) {
          item.hidden = true;
        }
      });
    }
  };

  const addMenu = (menu: any) => {
    if (!menu.name) return;
    if (!menu.list) menu.list = [];
    let flag = true;
    menuList().forEach((v: any, i: number) => {
      if (v.name === menu.name) {
        menuList()[i] = menu;
        flag = false;
      }
    });
    if (flag) {
      if (menu.before) {
        menuList().unshift(menu);
      } else {
        menuList().push(menu);
      }
    }
  };

  const removeMenu = (name: string) => {
    [...menuList()].forEach((v: any, i: number) => {
      if (v.name === name) {
        menuList().splice(i, 1);
      }
    });
  };

  const setMenuItem = (name: string, list: any[]) => {
    menuList().forEach((v: any) => {
      if (v.name === name) {
        v.list = list;
      }
    });
  };

  const appendMenuItem = (name: string, item: any) => {
    menuList().forEach((v: any) => {
      if (v.name === name) {
        if (!v.list) v.list = [];
        v.list.push(...(Array.isArray(item) ? item : [item]));
      }
    });
  };

  const removeMenuItem = (item: any) => {
    menuList().forEach((v: any) => {
      let idx = -1;
      if (is.String(item)) {
        [...v.list].forEach((menu: any, i: number) => {
          if (menu.name === item) {
            v.list.splice(i, 1);
          }
        });
      } else if ((idx = v.list.indexOf(item)) > -1) {
        v.list.splice(idx, 1);
      }
    });
  };

  const addComponent = (component: any) => {
    if (Array.isArray(component)) {
      component.forEach((v: any) => registerComponent(v));
    } else {
      registerComponent(component);
    }
  };

  const registerComponent = (component: any) => {
    if (!component || !component.name) return;
    state.dragRuleList[component.name] = component;
    component.menu && appendMenuItem(component.menu, component);
  };

  // 初始装配：与上游 index.js 一致，把 43 个物料注册进 dragRuleList 与菜单
  ruleList.forEach((config: any) => registerComponent(config));

  // ---------- 拖拽壳 ----------
  const makeChildren = (children: any[]) => {
    // 必须是 observable.array：画布/容器的列表是靠 splice 增删的，普通数组不会被 MobX 追踪
    return observable.array(children || [], { deep: false });
  };

  /** 顶层 children 用同一个 observable 数组喂给画布 DragBox，splice 才能同步到画布 */
  const setTopChildren = (rules: any[]) => {
    state.children = observable.array(rules || [], { deep: false });
    state.dragForm = { ...(state.dragForm || {}), rule: makeDragRule(state.children) };
    return state.children;
  };

  const handlers: any = {
    dragPut() {
      // D6b：跨容器落点；D5a 仅保留挂点，避免 DragBox 调用时报错
      return true;
    },
  };

  const makeDrag = (group: any, tag: string, children: any[], on: any, slot?: string) => {
    return {
      type: 'DragBox',
      wrap: { show: false },
      col: { show: false },
      inject: true,
      props: {
        rule: {
          props: {
            tag: 'a-col',
            group: {
              name: group === true ? 'default' : group,
              put(...args: any[]) {
                return handlers.dragPut(...args);
              },
            },
            swapThreshold: tag === 'draggable' ? 0.25 : 0.8,
            ghostClass: 'ghost',
            animation: 150,
            handle: '._fd-drag-btn',
            emptyInsertThreshold: 0,
            direction: 'auto',
            itemKey: '_fc_id',
          },
        },
        tag,
      },
      children,
      slot,
      on,
    };
  };

  const makeDragRule = (children: any[]) => {
    return makeChildren([
      makeDrag(true, 'draggable', children, {
        add: (_inject: any, evt: any) => handlers.dragAdd && handlers.dragAdd(children, evt),
        end: (_inject: any, evt: any) => handlers.dragEnd && handlers.dragEnd(children, evt),
        start: (_inject: any, evt: any) => handlers.dragStart && handlers.dragStart(children, evt),
        unchoose: (_inject: any, evt: any) => handlers.dragUnchoose && handlers.dragUnchoose(children, evt),
      }),
    ]);
  };

  // ---------- 规则构造 ----------
  // 空的 wrap.labelCol.style 会覆盖表单级 labelCol（表现为同一表单里标签宽度不一致）；
  // 编辑「标签宽度」清空后 propFieldDeepFn 会留下空对象，这里统一清掉（与运行时解码共用实现）。
  const pruneEmptyWrap = (rule: any) => pruneEmptyLabelCol(rule);

  const makeRule = (config: any, _rule?: any) => {
    let rule = _rule || config.rule({ t });
    const updateRule =
      configRef.updateDefaultRule && configRef.updateDefaultRule[config.name];
    if (!_rule && updateRule) {
      if (typeof updateRule === 'function') {
        try {
          updateRule(rule);
        } catch (e) {
          console.error(e);
        }
      } else {
        const copy = deepCopy(updateRule);
        delete copy.children;
        delete copy.component;
        rule = mergeProps([rule, copy]);
      }
    }
    rule._menu = { ...config };
    rule._menu._get = () => rule;
    if (!rule._fc_id) {
      rule._fc_id = 'id_' + uniqueId();
    }
    if (!rule.name) {
      rule.name = 'ref_' + uniqueId();
    }
    if (config.component) {
      rule.component = config.component;
    }
    if (!rule._computed) rule._computed = {};
    if (!rule.effect) rule.effect = {};
    if (config.input && !rule.field) {
      rule.field = uniqueId();
    }
    if (config.languageKey) {
      mergeOptions({ languageKey: config.languageKey });
    }
    if (!hasProperty(rule, 'display')) rule.display = true;
    if (!hasProperty(rule, 'hidden')) rule.hidden = false;
    if (!rule.children) rule.children = [];

pruneEmptyWrap(rule);
rule._fc_drag_tag = config.name;
    const only = config.only === true;
    const children = rule.children || [];
    let drag: any = null;
    if (config.drag) {
      rule.children = [
        (drag = makeDrag(config.drag, rule._menu ? rule._menu.name : rule.type, children, {
          end: (inject: any, evt: any) => dragEnd(inject && inject.self ? inject.self.children : children, evt),
          add: (inject: any, evt: any) => dragAdd(inject && inject.self ? inject.self.children : children, evt),
          start: (inject: any, evt: any) => dragStart(inject && inject.self ? inject.self.children : children),
          unchoose: (inject: any, evt: any) =>
            dragUnchoose(inject && inject.self ? inject.self.children : children, evt),
        })),
      ];
      drag._config = rule._menu;
    }

    if (config.children && !_rule && !children.length) {
      for (let i = 0; i < (config.childrenLen || 1); i++) {
        const child = makeRule(state.dragRuleList[config.children]);
        // 标签页的选项卡默认名带序号（选项卡1、选项卡2…），与面板「子节点列表」里新增的命名一致
        if (config.children === 'aTabPane' && child && child.props) {
          child.props.tab = `${t('com.aTabPane.name')}${i + 1}`;
        }
        (drag || rule).children.push(child);
      }
    }
    const dragMask = configRef.mask !== undefined ? configRef.mask !== false : config.mask !== false;
    if (config.tool === false) {
      return rule;
    }
    if (config.inside) {
      rule.children = makeChildren([
        {
          type: 'DragTool',
          props: {
            dragBtn: config.dragBtn !== false,
            children: config.children,
            mask: dragMask,
            hidden: rule._hidden === true || rule._display === false,
            handleBtn: config.handleBtn,
            only,
          },
          inject: true,
          on: {
            delete: ({ self }: any) => {
              const parent = getParent(self).parent;
              if (handleRemoveBefore({ parent, rule: parent }) !== false) {
                parent.__fc__ && parent.__fc__.rm();
                emit('delete', parent);
                if (state.activeRule === parent) clearActiveRule();
                handleRemoveAfter({ rule: parent });
              }
            },
            create: ({ self }: any) => {
              handleAddBefore();
              const top = getParent(self);
              emit('create', top.parent);
              const next = makeRule(top.parent._menu);
              if (top.parent.slot) next.slot = top.parent.slot;
              top.root.children.splice(top.root.children.indexOf(top.parent) + 1, 0, next);
              handleAddAfter({ rule: top.parent });
            },
            addChild: ({ self }: any) => {
              handleAddBefore();
              const top = getParent(self);
              const cfg = top.parent._menu;
              const item = state.dragRuleList[cfg.children];
              if (!item) return;
              const next = makeRule(item);
              (!cfg.drag ? top.parent : top.parent.children[0]).children[0].children.push(next);
              handleAddAfter({ rule: next });
            },
            copy: ({ self }: any) => {
              handleCopyBefore();
              const top = getParent(self);
              emit('copy', top.parent);
              const temp = replaceField(top.parent);
              top.root.children.splice(top.root.children.indexOf(top.parent) + 1, 0, temp);
              handleCopyAfter({ rule: top.parent });
            },
            active: ({ self }: any) => {
              const top = getParent(self);
              emit('active', top.parent);
              setTimeout(() => toolActive(top.parent), 10);
            },
          },
          _config: rule._menu,
          children: rule.children,
        },
      ]);
      return rule;
    }
    return {
      type: 'DragTool',
      props: {
        dragBtn: config.dragBtn !== false,
        children: config.children,
        mask: dragMask,
        hidden: rule._hidden === true || rule._display === false,
        handleBtn: config.handleBtn,
        only,
      },
      inject: true,
      display: !!rule.display,
      on: {
        delete: ({ self }: any) => {
          if (handleRemoveBefore({ parent: self, rule: self.children[0] }) !== false) {
            emit('delete', self.children[0]);
            self.__fc__ && self.__fc__.rm();
            if (state.activeRule === self.children[0]) clearActiveRule();
            handleRemoveAfter({ rule: self.children[0] });
          }
        },
        create: ({ self }: any) => {
          handleAddBefore();
          emit('create', self.children[0]);
          const top = getParent(self);
          const next = makeRule(self.children[0]._menu);
          if (top.parent.slot) next.slot = top.parent.slot;
          top.root.children.splice(top.root.children.indexOf(top.parent) + 1, 0, next);
          handleAddAfter({ rule: next });
        },
        addChild: ({ self }: any) => {
          handleAddBefore();
          const cfg = self.children[0]._menu;
          const item = state.dragRuleList[cfg.children];
          if (!item) return;
          const next = makeRule(item);
          (!cfg.drag ? self : self.children[0]).children[0].children.push(next);
          handleAddAfter({ rule: next });
        },
        copy: ({ self }: any) => {
          handleCopyBefore();
          emit('copy', self.children[0]);
          const top = getParent(self);
          const temp = replaceField(self.children[0]);
          if (self.slot) temp.slot = self.slot;
          top.root.children.splice(top.root.children.indexOf(top.parent) + 1, 0, temp);
          handleCopyAfter({ rule: self.children[0] });
        },
        active: ({ self }: any) => {
          emit('active', self.children[0]);
          setTimeout(() => toolActive(self.children[0]), 10);
        },
      },
      _config: rule._menu,
      children: makeChildren([rule]),
    };
  };

  // ---------- 导入/导出 ----------
  const loadRule = (rules: any[], pConfig?: any, template?: string): any[] => {
    const loaded: any[] = [];
    (rules || []).forEach((rule: any) => {
      if (is.String(rule)) {
        loaded.push(rule);
        return;
      }
      let config = state.dragRuleList[rule._fc_drag_tag] || state.dragRuleList[rule.type];
      if (!config) {
        config = defaultDrag(rule);
        rule._fc_drag_tag = '_';
      }
      if (template) {
        rule._fc_template = template;
      }
      config && config.loadRule && config.loadRule(rule);
      rule.children = loadRule(rule.children || [], config, template);
      const alias = ['control', 'computed', 'on', 'hidden', 'display', 'hook'];
      alias.forEach((k) => {
        if (rule[k] != null) {
          rule['_' + k] = rule[k];
          delete rule[k];
        }
      });
      if (config) {
        const slot = rule.slot;
        let nextConfig = config;
        if (pConfig && pConfig.slot && slot && slot !== 'default') {
          nextConfig = getSlotConfig(pConfig, slot, config) || config;
        }
        delete rule.slot;
        rule = makeRule(nextConfig, rule);
        if (slot) {
          rule.slot = slot;
        }
      }
      loaded.push(rule);
    });
    return loaded;
  };

  const getSlotConfig = (parentConfig: any, slot: string, config: any) => {
    const slotConfig = parentConfig && parentConfig.slot && parentConfig.slot[slot];
    if (!slotConfig) return undefined;
    if (is.Function(slotConfig)) return slotConfig(config);
    return { ...config, ...slotConfig };
  };

  const parseRule = (children: any[], pSlot?: string): any[] => {
    return [...children].reduce((initial: any[], rule: any) => {
      let slot = pSlot;
      if (is.String(rule)) {
        initial.push(rule);
        return initial;
      } else if (rule.type === 'DragBox') {
        initial.push(...parseRule(rule.children, slot || rule.slot));
        return initial;
      } else if (rule.type === 'DragTool') {
        slot = rule.slot || pSlot;
        rule = rule.children[0];
        if (is.String(rule)) {
          initial.push(rule);
          return initial;
        }
        if (rule.type === 'DragBox') {
          initial.push(...parseRule(rule.children, slot || rule.slot));
          return initial;
        }
      }
      if (!rule) return initial;
      rule = { ...rule };
      if (slot && slot !== 'default') {
        rule.slot = slot;
      }
      if (rule.children && rule.children.length) {
        rule.children = parseRule(rule.children);
      }
      delete rule.key;
      delete rule.component;
      if (rule._menu) {
        rule._menu.parseRule && rule._menu.parseRule(rule);
        delete rule._menu;
      }
      if (rule._fc_drag_tag === '_') {
        delete rule._fc_drag_tag;
      }
      const alias = ['control', 'computed', 'on', 'hidden', 'display', 'hook'];
      alias.forEach((k) => {
        if (rule['_' + k] != null && rule['_' + k] !== '') {
          rule[k] = rule['_' + k];
        }
        delete rule['_' + k];
      });
      if (!rule.slot) {
        delete rule.slot;
      }
      if (rule.props) {
        Object.keys(rule.props).forEach((k) => {
          if (isNull(rule.props[k])) {
            delete rule.props[k];
          }
        });
      }
      Object.keys(rule)
        .filter(
          (k) =>
            k.indexOf('__') === 0 ||
            (Array.isArray(rule[k]) && rule[k].length === 0) ||
            (is.Object(rule[k]) && Object.keys(rule[k]).length === 0),
        )
        .forEach((k) => {
          delete rule[k];
        });
      initial.push(rule);
      return initial;
    }, []);
  };

  // ---------- 表单配置 ----------
  const flatOptionValue = (value: Record<string, any>, prefix: string, data: any) => {
    if (data == null || typeof data !== 'object' || Array.isArray(data)) {
      if (prefix) {
        value[prefix] = data;
        value['formCreate' + upper(prefix)] = data;
      }
      return;
    }
    if (prefix) {
      value['formCreate' + upper(prefix)] = data;
    }
    Object.keys(data).forEach((k) => {
      const p = prefix ? `${prefix}>${k}` : k;
      flatOptionValue(value, p, data[k]);
    });
  };

  const updateOptionsValue = () => {
    if (!state.form) {
      state.form = { value: {} };
    }
    const old: Record<string, any> = {};
    state.oldOptionsKeys.forEach((k: string) => {
      old[k] = undefined;
    });
    const value: Record<string, any> = {
      ...old,
      ...(state.formOptions.form || {}),
      '>form>labelCol>style>width': state.formOptions.form?.labelCol?.style?.width,
    };
    Object.keys(state.formOptions).forEach((key) => {
      const item = state.formOptions[key];
      value['>' + key] = item;
      value['formCreate' + upper(key)] = item;
      if (item != null && typeof item === 'object' && !Array.isArray(item)) {
        flatOptionValue(value, key, item);
      }
    });
    state.form.value = value;
  };

  const mergeOptions = (options: any) => {
    ['form'].forEach((key) => {
      if (options[key]) {
        state.formOptions[key] = { ...(state.formOptions[key] || {}), ...options[key] };
      }
    });
    if (options.style && (!state.formOptions.style || state.formOptions.style.indexOf(options.style) === -1)) {
      state.formOptions.style = (state.formOptions.style || '') + '\n' + options.style;
    }
    if (!state.formOptions.language) {
      state.formOptions.language = {};
    }
    if (options.language) {
      Object.keys(options.language).forEach((key) => {
        state.formOptions.language[key] = { ...(state.formOptions.language[key] || {}), ...options.language[key] };
      });
    }
    if (options.languageKey) {
      const language = getConfig('localeOptions', []);
      options.languageKey.forEach((key: string) => {
        language.forEach(({ value }: any) => {
          if (!state.formOptions.language[value]) {
            state.formOptions.language[value] = {};
          }
          if (!state.formOptions.language[value][key]) {
            state.formOptions.language[value][key] = '';
          }
        });
      });
    }
  };

  const setOption = (opt: any) => {
    const defOptions = deepCopy(getConfig('formOptions', {}));
    const defForm = defOptions.form || {};
    delete defOptions.form;
    const options = {
      ...defOptions,
      ...(is.String(opt) ? JSON.parse(opt) : deepCopy(opt || {})),
    };
    options.form = {
      layout: 'horizontal',
      labelAlign: 'right',
      size: 'middle',
      colon: false,
      labelCol: { style: { width: '125px' } },
      wrapperCol: { span: 24 },
      ...defForm,
      ...(options.form || {}),
    };
    options._event = {
      onReset: options.onReset || '',
      onSubmit: options.onSubmit || '',
      onCreated: options.onCreated || '',
      onMounted: options.onMounted || '',
      onBeforeUnmount: options.onBeforeUnmount || '',
      beforeSubmit: options.beforeSubmit || '',
      onReload: options.onReload || '',
      onChange: options.onChange || '',
      beforeFetch: options.beforeFetch || '',
    };
    if (!hasProperty(options, 'language')) {
      options.language = {};
    }
    options._resetBtn = typeof options.resetBtn === 'object' ? options.resetBtn : { show: options.resetBtn === true };
    options._submitBtn =
      typeof options.submitBtn === 'object' ? options.submitBtn : { show: options.submitBtn !== false };
    options.submitBtn = false;
    options.resetBtn = false;
    state.inputForm = { ...(state.inputForm || {}), data: options.formData || {} };
    state.oldOptionsKeys = Object.keys((state.form && state.form.value) || {});
    delete options.formData;
    state.formOptions = options;
    updateOptionsValue();
  };

  const getOption = () => {
    const options = deepCopy(state.formOptions);
    [
      'onReset',
      'onSubmit',
      'beforeSubmit',
      'onCreated',
      'onMounted',
      'onBeforeUnmount',
      'onReload',
      'onChange',
      'beforeFetch',
    ].forEach((key) => {
      delete options[key];
    });
    Object.keys(options._event || {}).forEach((k) => {
      if (options._event[k]) {
        options[k] = options._event[k];
      }
    });
    delete options._event;
    options.submitBtn = options._submitBtn;
    options.resetBtn = options._resetBtn;
    if (!options.resetBtn.innerText) options.resetBtn.innerText = t('props.reset');
    if (!options.submitBtn.innerText) options.submitBtn.innerText = t('props.submit');
    const formData = deepCopy((state.inputForm && state.inputForm.data) || {});
    if (Object.keys(formData).length > 0) {
      options.formData = formData;
    }
    if (options.language) {
      Object.keys(options.language).forEach((k) => {
        Object.keys(options.language[k]).forEach((id) => {
          if (!options.language[k][id]) delete options.language[k][id];
        });
        if (!Object.keys(options.language[k]).length) delete options.language[k];
      });
    }
    Object.keys(options).forEach((k) => {
      Object.keys(options[k]).forEach((key) => {
        if (
          isNull(options[k][key]) ||
          (typeof options[k][key] === 'object' && !Object.keys(options[k][key]).length)
        ) {
          delete options[k][key];
        }
      });
      if (is.Object(options[k]) && !Object.keys(options[k]).length) {
        delete options[k];
      }
    });
    delete options._submitBtn;
    delete options._resetBtn;
    return options;
  };

  const setRule = (rules: any) => {
    const list = !rules ? [] : is.String(rules) ? designerForm.parseJson(rules) : deepCopy(rules);
    state.children = loadRule(list);
    state.activeRule = null;
    state.dragForm = state.dragForm || {};
    setTopChildren(state.children);
    updateTree();
    return state.children;
  };

  const getRule = () => {
    const drag = (state.dragForm && state.dragForm.rule) || [];
    const box = drag[0];
    return parseRule(deepCopy((box && box.children) || []));
  };

  const getJson = () => designerForm.toJson(getRule());
  const getOptions = () => getOption();
  const getOptionsJson = () => designerForm.toJson([getOption()]).slice(1).slice(0, -1);

  // ---------- 结构/权限/拖拽（D5a，逐行对照上游 methods）----------
  const getParent = (rule: any) => {
    let parent = rule.__fc__.parent.rule;
    const cfg = parent._menu;
    if (cfg && cfg.inside) {
      rule = parent;
      parent = parent.__fc__.parent.rule;
    }
    return { root: parent, parent: rule };
  };

  const getTrueRule = (rule: any) => {
    if (!rule) return undefined;
    if (rule._menu) return rule._menu._get();
    if (rule._config) return rule._config._get();
    return undefined;
  };

  const getPermission = (rule: any) => {
    let permission: any = {};
    (configRef.componentPermission || []).forEach((item: any) => {
      let flag = false;
      if (item.field && (Array.isArray(item.field) ? item.field.indexOf(rule.field) > -1 : item.field === rule.field)) {
        flag = true;
      } else if (item.name && (Array.isArray(item.name) ? item.name.indexOf(rule.name) > -1 : item.name === rule.name)) {
        flag = true;
      } else if (item.id && (Array.isArray(item.id) ? item.id.indexOf(rule._fc_id) > -1 : item.id === rule._fc_id)) {
        flag = true;
      } else if (item.tag && (Array.isArray(item.tag) ? item.tag.indexOf(rule._fc_drag_tag) > -1 : item.tag === rule._fc_drag_tag)) {
        flag = true;
      }
      if (flag) permission = item.permission || {};
    });
    return permission;
  };

  const checkDragToContainer = (menu: any) => {
    return (
      !menu.allowDragTo ||
      (Array.isArray(menu.allowDragTo) ? menu.allowDragTo.indexOf('draggable') > -1 : menu.allowDragTo === 'draggable')
    );
  };

  const checkAllowDrag = (from: any, to: any) => {
    const checkDragCondition = (tmp: any) => {
      if (Array.isArray(tmp)) tmp = { item: tmp };
      if (toArray(tmp.item).indexOf(from.name) > -1) return true;
      return toArray(tmp.menu).indexOf(from.menu) > -1;
    };
    const globalAllowDrag = (getConfig('allowDrag', {}) as any)[to.name];
    const globalDenyDrag = (getConfig('denyDrag', {}) as any)[to.name];
    if (
      from.allowDragTo &&
      (Array.isArray(from.allowDragTo) ? from.allowDragTo.indexOf(to.name) === -1 : from.allowDragTo !== to.name)
    ) {
      return false;
    }
    if (to.allowDrag && checkDragCondition(to.allowDrag)) return true;
    if (globalAllowDrag && checkDragCondition(globalAllowDrag)) return true;
    if (to.allowDrag || globalAllowDrag) return false;
    if (to.denyDrag && checkDragCondition(to.denyDrag)) return false;
    return !(globalDenyDrag && checkDragCondition(globalDenyDrag));
  };

  const checkDrag = ({ menu, toMenu, rule, toRule }: any) => {
    if (!checkAllowDrag(menu, toMenu)) return false;
    let parentRule = toRule;
    while (parentRule) {
      parentRule = parentRule?.__fc__?.parent?.rule;
      if (parentRule && parentRule._menu) {
        if (!checkAllowDrag(menu, parentRule._menu)) return false;
      }
    }
    if (toRule.children && toMenu.maxChildren && toMenu.maxChildren <= toRule.children[0]?.children?.length) {
      return false;
    }
    if (menu.checkDrag && false === menu.checkDrag({ menu, toMenu, rule, toRule, designer: state })) return false;
    if (toMenu.checkDrag && false === toMenu.checkDrag({ menu, toMenu, rule, toRule, designer: state })) return false;
    if (configRef.checkDrag && false === configRef.checkDrag({ menu, toMenu, rule, toRule })) return false;
    return true;
  };

  const dragStart = (children: any[]) => {
    state.moveRule = children;
    state.added = false;
  };

  const dragUnchoose = (children: any[], evt: any) => {
    state.addRule = { children, oldIndex: evt && evt.oldIndex };
  };

  const checkOnly = (menu: any) => {
    let flag = false;
    (state.treeInfo || []).forEach((item: any) => {
      const rule = item.rule;
      flag = flag || rule._fc_template === menu.name || (rule._menu && rule._menu.name === menu.name);
    });
    return flag;
  };

  /** 列表变更后刷新画布：计数器触发 React 重渲染，api.refresh 让 form-create 重新生成子 vnode */
  const refreshCanvas = () => {
    state.version = (state.version || 0) + 1;
    const api = state.dragForm && state.dragForm.api;
    if (api && typeof api.refresh === 'function') {
      try {
        api.refresh();
      } catch (e) {
        /* 画布尚未就绪时忽略 */
      }
    }
  };

  const dragMenu = ({ menu, children, index, slot }: any) => {
    if (menu.only && checkOnly(menu)) return;
    handleAddBefore();
    const dragRule = state.dragRuleList[menu.name];
    if (!dragRule) return;
    emit('drag', { item: menu, dragRule });
    const rule = makeRule(dragRule);
    if (slot) rule.slot = slot;
    children.splice(index, 0, rule);
    refreshCanvas();
    const firstRule = rule.type === 'DragTool' ? rule.children[0] : rule;
    handleAddAfter({ rule });
    if (firstRule && getConfig('autoActive', true)) {
      // 选中新加的组件（容器则选中容器本身，便于“连续往里加子组件”）
      setTimeout(() => {
        toolActive(firstRule);
        triggerActive(firstRule);
      }, 0);
    }
  };

  const dragAdd = (children: any[], evt: any, slot?: string) => {
    const newIndex = evt && evt.newIndex;
    const menu = (evt && evt.item && (evt.item._underlying_vm_ || evt.item.__rule__)) || (evt && evt.item);
    state.added = true;
    if (menu && menu.__fc__) {
      if (state.addRule) {
        handleSortBefore();
        const rule = state.addRule.children.splice(state.addRule.children.indexOf(menu), 1)[0];
        if (slot) rule.slot = slot;
        else delete rule.slot;
        children.splice(newIndex, 0, rule);
        handleSortAfter({ rule });
      }
    } else {
      dragMenu({ menu, children, index: newIndex, slot });
    }
  };

  const dragEnd = (children: any[], evt: any, slot?: string) => {
    const { newIndex, oldIndex } = evt || {};
    if (!state.added && !(state.moveRule === children && newIndex === oldIndex)) {
      handleSortBefore();
      const rule = (state.moveRule || []).splice(oldIndex, 1);
      if (slot) rule.slot = slot;
      children.splice(newIndex, 0, rule[0]);
      handleSortAfter({ rule: rule[0] });
    }
    state.moveRule = null;
    state.addRule = null;
    state.added = false;
  };

  const dragPut = (to: any, _from: any, dragEl: any) => {
    const toRule = getTrueRule(to && to.el && to.el.__rule__);
    const menu =
      dragEl && dragEl._underlying_vm_ && dragEl._underlying_vm_.__fc__
        ? dragEl._underlying_vm_._config || dragEl._underlying_vm_._menu
        : dragEl && dragEl._underlying_vm_;
    if (!toRule) {
      return !menu || checkDragToContainer(menu);
    }
    const toMenu = toRule._menu;
    const allow = dragEl._fc_allow_drag || {};
    if (allow[toRule._fc_id] === undefined) {
      const rule = getTrueRule(dragEl._underlying_vm_);
      allow[toRule._fc_id] = !(menu && toMenu && !checkDrag({ menu, toMenu, rule, toRule }));
      dragEl._fc_allow_drag = allow;
    }
    return allow[toRule._fc_id];
  };

  const batchReplaceField = (json: string) => {
    json = json.replace(/"field"\s*:\s*"(\w[\w\d]+)"/g, (_match, p1) => {
      const key = uniqueId();
      return '"field":"' + key + '"';
    });
    return batchReplaceUni(json);
  };

  const batchReplaceUni = (json: string) => {
    return json.replace(/_fc_id"\s*:\s*"(\w[\w\d]+)"/g, () => '_fc_id":"id_' + uniqueId() + '"');
  };

  const batchReplaceName = (json: string) => {
    return json.replace(/"name"\s*:\s*"ref_(\w[\w\d]*)"/g, () => '"name":"ref_' + uniqueId() + '"');
  };

  const replaceField = (rule: any) => {
    const flag = ['array', 'object'].indexOf(rule._menu.subForm) > -1;
    let temp = parseRule(deepCopy([rule]))[0];
    const autoResetName = false !== getConfig('autoResetName');
    if (flag) {
      temp.field = uniqueId();
      if (autoResetName) temp.name = 'ref_' + uniqueId();
    }
    let json = designerForm.toJson(temp);
    if (flag) json = batchReplaceUni(json);
    else {
      json = batchReplaceField(json);
      if (autoResetName) json = batchReplaceName(json);
    }
    return loadRule([designerForm.parseJson(json)])[0];
  };

  const clearActiveRule = () => {
    state.activeRule = null;
    state.activePermission = {};
    state.customForm.config = null;
    state.activeTab = 'form';
    state.activeId = '';
  };

  const findRule = (id: string) => {
    let rule: any = undefined;
    const findTree = (children: any[]) => {
      children.forEach((item: any) => {
        if ([item.rule.field, item.rule.name, item.rule._fc_id].indexOf(id) > -1) rule = item.rule;
        else if (item.children) findTree(item.children);
      });
    };
    findTree(state.treeInfo || []);
    return rule;
  };

  const triggerActive = (rule: any) => {
    if (is.String(rule)) rule = findRule(rule);
    if (!rule) return;
    let dragTool;
    if (rule._menu && rule._menu.inside) dragTool = rule.children[0];
    else dragTool = rule.__fc__ && rule.__fc__.parent && rule.__fc__.parent.rule;
    if (dragTool && dragTool.type === 'DragTool') {
      state.activeId = dragTool.props && dragTool.props.uniq ? dragTool.props.uniq : dragTool._fc_id;
      emit('active', rule);
    }
  };

  const getPropsRule = (rule: any) => {
    let propsRule = tidyRuleConfig(
      rule._menu.props,
      configRef.componentRule && configRef.componentRule[rule._menu.name],
      rule,
      { t, api: state.dragForm.api },
    );
    if (configRef.componentRule && configRef.componentRule.default) {
      const def = configRef.componentRule.default;
      propsRule = tidyRuleConfig(
        () => propsRule,
        is.Function(def) ? { rule: def, append: true } : def,
        rule,
        { t, api: state.dragForm.api },
      );
    }
    return propsRule;
  };

  const propFieldDeepFn = (field: string, call: any) => {
    if (field[10] !== '>') {
      field = field.replace('formCreate', '');
      if (!field) return;
      field = lower(field);
    } else {
      field = field.replace('formCreate>', '');
    }
    const split = field.split('>');
    const lastField = split.pop();
    let source = state.activeRule;
    split.forEach((id: string, idx: number) => {
      if (!idx) id = lower(id);
      if (!source[id]) source[id] = {};
      source = source[id];
    });
    call({ source, field: lastField });
  };

  /**
   * 规则里的 `$FNX:` / `$FN:` 等字符串在核心 loadFn 里会被编译成函数（函数上带 __json 原件），
   * 面板必须拿到原始字符串：直接把函数塞进面板会让 FnInput 的 useState 把它当惰性初始化器执行。
   */
  const panelValue = (value: any): any =>
    typeof value === 'function' ? (value as any).__json || String(value) : deepCopy(value);

  const updateRuleFormData = () => {
    const rule = state.activeRule;
    if (!rule) return;
    let formData: any = {
      formCreateChild: '' + (rule.children && rule.children[0]),
      'formCreateWrap>labelCol>style>width': rule.wrap?.labelCol?.style?.width,
    };
    const appendConfigData = configRef.appendConfigData;
    if (is.Function(appendConfigData)) {
      formData = { ...formData, ...appendConfigData(rule) };
    } else if (Array.isArray(appendConfigData)) {
      appendConfigData.forEach((v: string) => {
        formData[v] = undefined;
        propFieldDeepFn(v, ({ source, field }: any) => {
          formData[v] = panelValue(source[field]);
        });
      });
    }
    Object.keys(rule).forEach((k) => {
      if (['effect', 'config', 'payload', 'id', 'type', '_menu', 'children', 'props'].indexOf(k) < 0) {
        formData['formCreate' + upper(k)] = panelValue(rule[k]);
      }
    });
    Object.keys(rule.props || {}).forEach((k) => {
      const item = rule.props[k];
      formData[k] = panelValue(item);
      if (is.Object(item)) {
        Object.keys(item).forEach((sub) => {
          formData[k + '>' + sub] = panelValue(item[sub]);
        });
      }
    });
    ['props', 'effect', 'attrs', 'style', 'wrap'].forEach((name) => {
      if (rule[name] && typeof rule[name] === 'object') {
        Object.keys(rule[name]).forEach((k) => {
          formData['formCreate' + upper(name) + '>' + k] = panelValue(rule[name][k]);
        });
      }
    });
    state.propsForm.value = formData;
    state.styleForm.value = { style: rule.style, class: rule.class, id: rule.id };
    if (state.baseForm.isShow) {
      state.baseForm.value = {
        ...formData,
        field: rule.field,
        title: rule.title || '',
        info: rule.info,
        _control: rule._control,
      };
      state.validateForm.value = {
        validate: rule.validate ? [...rule.validate] : [],
        $required: formData['formCreate$required'],
      };
    }
  };

  const clickMenu = (menu: any) => {
    if (!checkDragToContainer(menu)) return;
    const active = state.activeRule;
    const containerBox = active && active._menu && active._menu.drag ? active.children && active.children[0] : null;
    const containerList = containerBox && Array.isArray(containerBox.children) ? containerBox.children : null;
    if (containerList) {
      dragMenu({ menu, children: containerList, index: containerList.length });
      // 嵌套列表是普通数组，重建一次画布根规则让 form-create 重新生成 vnode
      setTopChildren(state.children);
      // 连续点击时应继续往同一个容器里加，所以把选中态还给容器
      setTimeout(() => toolActive(active), 20);
      return;
    }
    dragMenu({ menu, children: state.children, index: state.children.length });
  };

  const fields = () => {
    const api = state.dragForm.api;
    return ((api && api.all && api.all()) || []).map((rule: any) => rule.field).filter((id: any) => !!id);
  };

  const getTitle = (rule: any) => {
    return (
      ((rule?.__fc__?.refRule?.__$title?.value || rule.title || '') as string).trim() ||
      (rule.props && rule.props.label) ||
      t('com.' + (rule._menu && rule._menu.name) + '.name') ||
      (rule._menu && rule._menu.label) ||
      rule.type
    );
  };

  // ---------- 表单层（D5b-1，逐行对照上游 methods）----------
  // 上游用 Vue 的 deep watch 监听 activeRule 变化后刷新表单；React 侧状态是显式的，
  // 因此在所有写入口（handleChange/propRemoveField/triggerActive/toolActive）里直接通知，
  // watchActiveRule/unWatchActiveRule 保留为幂等钩子（避免调用方改动），真实刷新由 notifyActiveRule 完成。
  let activeWatching = false;
  const notifyActiveRule = () => {
    if (activeWatching) {
      updateRuleFormData();
    }
  };
  const watchActiveRule = () => {
    activeWatching = true;
  };
  const unWatchActiveRule = () => {
    activeWatching = false;
  };

  const guardApi = (form: any) => form && form.api && typeof form.api === 'object' && form.api.hidden;

  const toolActive = (rule: any) => {
    if (configRef.beforeActiveRule && false === configRef.beforeActiveRule({ rule })) {
      return;
    }
    unWatchActiveRule();
    state.customForm.isShow = false;
    state.customForm.config = null;
    if (state.activeRule) {
      const prev = state.activeRule._fc_id;
      ['propsForm', 'baseForm', 'validateForm', 'styleForm'].forEach((name) => {
        if (state[name] && state[name].api) delete state[name].api[prev];
      });
      if (state.dragForm.api) delete state.dragForm.api.activeRule;
    }
    const permission = getPermission(rule);
    state.activeRule = rule;
    state.activePermission = permission;
    if (state.dragForm.api) state.dragForm.api.activeRule = rule;

    if (!state.cacheProps[rule._fc_id]) {
      state.cacheProps[rule._fc_id] = getPropsRule(rule);
    }
    const hiddenItemConfig = getConfig('hiddenItemConfig', {});
    const disabledItemConfig = getConfig('disabledItemConfig', {});
    const hiddenField = uniqueArray([
      ...(permission.hiddenConfig || []),
      ...(hiddenItemConfig.default || []),
      ...(hiddenItemConfig[rule._menu.name] || []),
    ]);
    const hiddenBaseField = [...hiddenField, ...(rule._menu.hiddenBaseField || [])];
    const disabledField = uniqueArray([
      ...(permission.disabledConfig || []),
      ...(disabledItemConfig.default || []),
      ...(disabledItemConfig[rule._menu.name] || []),
    ]);

    if (guardApi(state.baseForm)) {
      state.baseForm.api.disabled(false);
      state.baseForm.api.hidden(false);
    }
    const applyHiddenDisabled = () => {
      if (guardApi(state.baseForm) && state.baseForm.api.all) {
        state.baseForm.api.all().forEach((item: any) => {
          if (item.name || item.field) {
            item.hidden =
              hiddenBaseField.indexOf(item.name) !== -1 || hiddenBaseField.indexOf(item.field) !== -1;
          }
        });
      }
      if (guardApi(state.propsForm)) state.propsForm.api.hidden(true, hiddenField);
      if (!getConfig('showControl', true) && guardApi(state.baseForm)) {
        state.baseForm.api.hidden(true, '_control');
      }
      if (disabledField.length) {
        if (guardApi(state.baseForm)) state.baseForm.api.disabled(true, disabledField);
        if (guardApi(state.propsForm)) state.propsForm.api.disabled(true, disabledField);
      }
    };
    if (typeof queueMicrotask === 'function') queueMicrotask(applyHiddenDisabled);
    else setTimeout(applyHiddenDisabled, 0);

    const input = hasProperty(rule, 'field');
    state.baseForm.isShow =
      permission.base !== false && input && rule.input !== false && getConfig('showBaseForm') !== false;
    state.propsForm.isShow =
      permission.props !== false && state.cacheProps[rule._fc_id].length > 0 && getConfig('showPropsForm') !== false;
    state.styleForm.isShow =
      permission.style !== false && rule._menu.style !== false && getConfig('showStyleForm') !== false;
    state.eventShow =
      permission.event !== false && rule._menu.event !== false && getConfig('showEventForm') !== false;
    const showValidateForm = getConfig('showValidateForm');
    state.validateForm.isShow =
      permission.validate !== false &&
      ((state.baseForm.isShow && showValidateForm !== false) || showValidateForm === true) &&
      rule._menu.validate !== false;
    state.propsForm.rule = state.cacheProps[rule._fc_id];
    if (state.validateForm.isShow && guardApi(state.validateForm)) {
      state.validateForm.api.hidden(
        getConfig('validateOnlyRequired') === true || rule._menu.validate === 'required',
        ['validate'],
      );
    }
    state.activeTab = 'props';
    if (guardApi(state.propsForm)) state.propsForm.api[rule._fc_id] = rule;
    if (guardApi(state.baseForm)) state.baseForm.api[rule._fc_id] = rule;
    if (guardApi(state.validateForm)) state.validateForm.api[rule._fc_id] = rule;
    if (guardApi(state.styleForm)) state.styleForm.api[rule._fc_id] = rule;
    updateRuleFormData();
    watchActiveRule();
  };

  const handleChange = (key: string, field: string, value: any, _old: any, fapi: any) => {
    if (!state.activeRule || !fapi || fapi[state.activeRule._fc_id] !== state.activeRule) {
      return;
    }
    // 面板切换时旧表单卸载，核心 rmCtx 仍会 emit change/remove-field；只接受当前规则的面板实例，
    // 否则会把上一个规则的面板字段写到新规则上（栅格布局点第二个格子变窄即此原因）。
    if (fapi.__activeRuleId !== undefined && fapi.__activeRuleId !== state.activeRule._fc_id) {
      return;
    }
    unWatchActiveRule();
    const org = field;
    if (field.indexOf('__') !== 0) {
      if (field === 'formCreateChild') {
        state.activeRule.children[0] = value;
      } else if (field.indexOf('formCreate') === 0 || field.indexOf('>') > 0) {
        if (field.indexOf('formCreate') < 0) {
          field = (key ? key + '>' : '') + field;
        }
        propFieldDeepFn(field, ({ source, field: f }: any) => {
          if (isNull(value)) delete source[f];
          else source[f] = value;
        });
        pruneEmptyWrap(state.activeRule);
      } else if (field === 'title' || field === 'info') {
        // title/info 在规则里是 {title, show, native} 对象（画布标签/提示由它渲染）。
        // 面板里的文案输入给的是字符串，直接覆盖会把对象冲成字符串，ctx.prop 就再也拿不到标签。
        const current = state.activeRule[field];
        if (current && typeof current === 'object' && !Array.isArray(current)) {
          const next = { ...current };
          if (isNull(value)) delete next.title;
          else next.title = value;
          state.activeRule[field] = next;
        } else if (isNull(value)) {
          delete state.activeRule[field];
        } else {
          state.activeRule[field] = value;
        }
      } else if (key) {
        if (!state.activeRule[key]) state.activeRule[key] = {};
        if (isNull(value)) delete state.activeRule[key][field];
        else state.activeRule[key][field] = value;
      } else if (isNull(value)) {
        delete state.activeRule[field];
      } else {
        state.activeRule[field] = value;
      }
    }
    watchActiveRule();
    const watcher = state.activeRule._menu && state.activeRule._menu.watch && state.activeRule._menu.watch[org];
    if (typeof watcher === 'function') {
      try {
        watcher({ field: org, value, api: fapi, rule: state.activeRule, ctx: state });
      } catch (e) {
        console.error(e);
      }
    }
    // 规则对象是普通对象（不是 MobX 可观察），改完要让画布重渲染一次；
    // 与 propRemoveField 同一处理，否则面板里拖 slider 规则已变、画布纹丝不动。
    refreshCanvas();
    updateRuleFormData();
    addOperationRecordThrottle(getJson());
  };

  const propRemoveField = (field: string, _old: any, fapi: any) => {
    if (!state.activeRule || !fapi || fapi[state.activeRule._fc_id] !== state.activeRule) return;
    // 同上：卸载旧面板时的 remove-field 不能作用到新规则上
    if (fapi.__activeRuleId !== undefined && fapi.__activeRuleId !== state.activeRule._fc_id) return;
    unWatchActiveRule();
    const org = field;
    if (state.dragForm.api && state.dragForm.api.sync) state.dragForm.api.sync(state.activeRule);
    if (field.indexOf('__') !== 0) {
      if (field === 'formCreateChild') {
        delete state.activeRule.children[0];
      } else if (field.indexOf('formCreate') === 0 || field.indexOf('>') > 0) {
        if (field.indexOf('formCreate') < 0) field = 'props>' + field;
        propFieldDeepFn(field, ({ source, field: f }: any) => {
          delete source[f];
        });
      } else if (state.activeRule.props) {
        delete state.activeRule.props[field];
      }
    }
    watchActiveRule();
    const watcher = state.activeRule._menu && state.activeRule._menu.watch && state.activeRule._menu.watch[org];
    if (typeof watcher === 'function') {
      watcher({ field: org, value: undefined, api: fapi, rule: state.activeRule, ctx: state });
    }
    updateRuleFormData();
  };

  const baseChange = (field: string, value: any, _old: any, fapi: any) => {
    handleChange('', field, value, _old, fapi);
  };

  const propChange = (field: string, value: any, _old: any, fapi: any) => {
    handleChange('props', field, value, _old, fapi);
  };

  const styleChange = (field: string, value: any, _old: any, fapi: any) => {
    if (state.customForm.config && state.customForm.config.style) {
      return state.customForm.config.style.change(field, value);
    }
    return handleChange('', field, value, _old, fapi);
  };

  const validateChange = (field: string, value: any, _old: any, fapi: any) => {
    if (
      !state.activeRule ||
      !state.validateForm.api ||
      state.validateForm.api[state.activeRule._fc_id] !== state.activeRule
    ) {
      return;
    }
    handleChange('', field, value, _old, fapi);
    if (state.dragForm.api && state.dragForm.api.refreshValidate) {
      state.dragForm.api.refreshValidate();
      const id = state.activeRule.__fc__ && state.activeRule.__fc__.id;
      if (id && state.dragForm.api.clearValidateState) {
        setTimeout(() => state.dragForm.api.clearValidateState(id), 0);
      }
    }
  };

  const formOptChange = (field: string, value: any) => {
    if (!state.form.value) state.form.value = {};
    state.form.value[field] = value;
    if (field.indexOf('formCreate') === 0) {
      field = '>' + lower(field.replace('formCreate', ''));
    }
    if (field.indexOf('>') === -1) {
      field = 'form>' + field;
    }
    let source = state.formOptions;
    const split = field.split('>');
    const lastField = split.pop();
    split.forEach((k: string) => {
      if (k) {
        if (!source[k]) source[k] = {};
        source = source[k];
      }
    });
    source[lastField as string] = value;
  };

  const customActive = (config: any) => {
    state.baseForm.isShow = false;
    state.propsForm.isShow = false;
    state.eventShow = false;
    state.validateForm.isShow = false;
    state.styleForm.isShow = !!config.style && getConfig('showStyleForm') !== false;
    state.activeRule = null;
    state.activePermission = {};
    state.activeId = '';

    state.customForm.config = config;
    state.customForm.isShow = true;
    state.customForm.propsShow = !!config.props && getConfig('showPropsForm') !== false;
    state.customForm.key = uniqueId();
    state.customForm.rule = state.customForm.propsShow && config.props ? config.props({ t }) : [];
    state.customForm.options = {
      ...(state.customForm.options || {}),
      formData: config.formData,
    };
    if (config.style) {
      state.styleForm.value = config.style.formData || {};
    }
    state.activeTab = 'props';
  };

  const customFormChange = (field: string, value: any) => {
    if (state.customForm.config && typeof state.customForm.config.change === 'function') {
      state.customForm.config.change(field, value);
    }
  };

  const setBaseRuleConfig = (rule: any, append?: boolean) => {
    configRef.baseRule = { rule, append } as any;
    state.baseForm.rule = tidyRuleConfig(fieldBase, configRef.baseRule as any, { t });
  };

  const setComponentRuleConfig = (name: string, rule: any, append?: boolean) => {
    if (!configRef.componentRule) configRef.componentRule = {};
    configRef.componentRule[name] = { rule, append } as any;
    state.cacheProps = {};
    const activeRule = state.activeRule;
    if (activeRule) {
      const propsVal = state.propsForm.api && state.propsForm.api.formData ? state.propsForm.api.formData() : null;
      state.propsForm.rule = state.cacheProps[activeRule._fc_id] = tidyRuleConfig(
        activeRule._menu.props,
        configRef.componentRule && configRef.componentRule[activeRule._menu.name],
        activeRule,
        { t, api: state.dragForm.api },
      );
      if (propsVal && state.propsForm.api && state.propsForm.api.setValue) {
        state.propsForm.api.setValue(propsVal);
      }
    }
  };

  const setValidateRuleConfig = (rule: any, append?: boolean) => {
    configRef.validateRule = { rule, append } as any;
    state.validateForm.rule = tidyRuleConfig(validateBase, configRef.validateRule as any, { t });
  };

  const setFormRuleConfig = (rule: any, append?: boolean) => {
    configRef.formRule = { rule, append } as any;
    state.form.rule = tidyRuleConfig(formBase, configRef.formRule as any, { t });
  };

  let treeTimer: any = null;
  const updateTree = () => {
    if (treeTimer) clearTimeout(treeTimer);
    treeTimer = setTimeout(() => {
      treeTimer = null;
      const box = state.dragForm && state.dragForm.rule && state.dragForm.rule[0];
      state.treeInfo = getRuleTree((box && box.children) || []);
    }, 300);
  };

  const findTree = (field: string) => {
    let tree: any = undefined;
    const find = (children: any[]) => {
      children.forEach((item: any) => {
        if (item.rule.field === field) tree = item.children;
        else if (item.children) find(item.children);
      });
    };
    find(state.treeInfo || []);
    return tree || [];
  };


  // ---------- 操作记录 ----------
  const addOperationRecord = (rule?: string) => {
    const json = rule || getJson();
    const formData = deepCopy((state.inputForm && state.inputForm.data) || {});
    const list = state.operation.list.slice(0, state.operation.idx + 1);
    list.push({ rule: json, formData });
    const maxRecords = 20;
    if (list.length > maxRecords) {
      list.splice(0, list.length - maxRecords);
      state.operation.idx = maxRecords - 1;
    } else {
      state.operation.idx = list.length - 1;
    }
    state.operation.list = list;
    state.unloadStatus = list.length !== 1;
  };

  let throttleTimer: any = null;
  const addOperationRecordThrottle = (rule?: string) => {
    if (throttleTimer) return;
    throttleTimer = setTimeout(() => {
      throttleTimer = null;
      addOperationRecord(rule);
    }, 3000);
  };

  const useOperationRecord = (item: any) => {
    state.inputForm.data = item.formData;
    setRule(item.rule);
  };

  const prevOperationRecord = () => {
    if (!state.operation.list[state.operation.idx - 1]) return;
    const item = state.operation.list[--state.operation.idx];
    useOperationRecord(item);
    clearActiveRule();
  };

  const nextOperationRecord = () => {
    if (!state.operation.list[state.operation.idx + 1]) return;
    const item = state.operation.list[++state.operation.idx];
    useOperationRecord(item);
    clearActiveRule();
  };

  // 钩子：上游除 beforeRemoveRule 外均为空实现
  const handleAddBefore = () => undefined;
  const handleCopyBefore = () => undefined;
  const handleSortBefore = () => undefined;
  const handleRemoveBefore = ({ rule }: any) => {
    if (configRef.beforeRemoveRule && false === configRef.beforeRemoveRule({ rule })) return false;
    return undefined;
  };
  // 结构性变更（增/删/复制/排序）改的是普通对象数组，画布不会自己重渲染；
  // 统一在这四个收尾钩子里刷新一次，否则「点了复制没反应，拖一个组件进去才冒出来」。
  const handleAddAfter = (_ctx?: any) => {
    addOperationRecord();
    refreshCanvas();
  };
  const handleRemoveAfter = (_ctx?: any) => {
    addOperationRecord();
    refreshCanvas();
  };
  const handleCopyAfter = (_ctx?: any) => {
    addOperationRecord();
    refreshCanvas();
  };
  const handleSortAfter = (_ctx?: any) => {
    addOperationRecord();
    refreshCanvas();
  };

  // ---------- 工具栏 / 预览 / 导出（D5c-1、D5c-2）----------
  const setDevice = (device: string) => {
    state.device = device;
    emit('changeDevice', device);
  };

  const toolHidden = (rule: any) => {
    const status = !(rule._hidden === undefined ? false : rule._hidden);
    if (rule._menu && rule._menu.inside) {
      if (rule.children && rule.children[0] && rule.children[0].props) {
        rule.children[0].props.hidden = status;
      }
    } else if (rule.__fc__ && rule.__fc__.parent && rule.__fc__.parent.rule && rule.__fc__.parent.rule.props) {
      rule.__fc__.parent.rule.props.hidden = status;
    }
    rule._hidden = status;
    if (!status) {
      rule._display = true;
    }
  };

  /** 工具按钮的统一入口：按事件名执行删除/复制/新增/加子级 */
  const toolHandle = (rule: any, event: string) => {
    if (!rule || !rule._fc_drag_tag || (rule._menu && rule._menu.tool === false)) {
      rule && rule.__fc__ && rule.__fc__.rm && rule.__fc__.rm();
      return;
    }
    if (event === 'delete') {
      if (handleRemoveBefore({ parent: rule, rule }) === false) return;
      emit('delete', rule);
      rule.__fc__ && rule.__fc__.rm && rule.__fc__.rm();
      if (state.activeRule === rule) clearActiveRule();
      handleRemoveAfter({ rule });
      updateTree();
      return;
    }
    if (event === 'copy') {
      handleCopyBefore();
      const top = rule.__fc__ && rule.__fc__.parent ? getParent(rule) : null;
      if (!top) return;
      emit('copy', rule);
      const temp = replaceField(rule);
      top.root.children.splice(top.root.children.indexOf(top.parent) + 1, 0, temp);
      handleCopyAfter({ rule });
      updateTree();
      return;
    }
    if (event === 'create') {
      handleAddBefore();
      const top = rule.__fc__ && rule.__fc__.parent ? getParent(rule) : null;
      if (!top) return;
      emit('create', rule);
      const next = makeRule(rule._menu);
      if (top.parent.slot) next.slot = top.parent.slot;
      top.root.children.splice(top.root.children.indexOf(top.parent) + 1, 0, next);
      handleAddAfter({ rule: next });
      updateTree();
      return;
    }
    if (event === 'addChild') {
      const cfg = rule._menu;
      if (!cfg || !cfg.children) return;
      const item = state.dragRuleList[cfg.children];
      if (!item) return;
      handleAddBefore();
      const next = makeRule(item);
      const host = cfg.drag ? (rule.children && rule.children[0]) : rule;
      if (host && host.children && host.children[0] && host.children[0].children) {
        host.children[0].children.push(next);
        handleAddAfter({ rule: next });
        updateTree();
      }
    }
  };

  const getDescription = () => {
    const box = state.dragForm && state.dragForm.rule && state.dragForm.rule[0];
    return getRuleDescription((box && box.children) || []);
  };

  // ---------- 容器子节点（目前用于「标签页」的选项卡列表） ----------
  // 画布上的容器规则：`inside` 物料（选项卡等）自身带 DragTool 壳；普通容器（标签页）在
  // makeRule 返回的 DragTool 壳里是 children[0]。两种形态都归一到「真实规则」再取 children。
  const realRuleOf = (rule: any): any => {
    if (rule && rule.type === 'DragTool' && Array.isArray(rule.children) && rule.children[0]) {
      return rule.children[0];
    }
    return rule;
  };

  const getTabPanes = (rule: any): any[] => {
    const real = realRuleOf(rule);
    return real && Array.isArray(real.children) ? real.children : [];
  };

  const tabPaneTitle = (pane: any): string => (pane && pane.props && pane.props.tab) || '';

  /** 追加一个选项卡：按物料配置 makeRule，标题默认「选项卡N」，并选中/刷新画布 */
  const addTabPane = (rule: any): any => {
    const real = realRuleOf(rule);
    const cfg = real && real._menu;
    const item = cfg && cfg.children ? state.dragRuleList[cfg.children] : undefined;
    if (!item) return undefined;
    const panes = getTabPanes(real);
    const next = makeRule(item);
    next.props = next.props || {};
    next.props.tab = `${t('com.aTabPane.name')}${panes.length + 1}`;
    panes.push(next);
    handleAddAfter({ rule: next });
    updateTree();
    return next;
  };

  /** 改选项卡标题：写 props.tab 并刷画布（标题由 aTabPane 的 tab 渲染） */
  const setTabPaneTitle = (pane: any, title: string): void => {
    if (!pane) return;
    pane.props = pane.props || {};
    pane.props.tab = title;
    refreshCanvas();
  };

  const removeTabPane = (rule: any, pane: any): void => {
    const panes = getTabPanes(rule);
    const index = panes.indexOf(pane);
    if (index < 0) return;
    panes.splice(index, 1);
    if (state.activeRule === pane) {
      clearActiveRule();
    }
    handleRemoveAfter({ rule: pane });
    updateTree();
  };
  const getFormDescription = () => getFormRuleDescription(getDescription());

  const findSubFormCtx = (rule: any) => {
    let ctx = rule && rule.__fc__ && rule.__fc__.parent;
    while (ctx) {
      if (ctx.rule._menu && ['array', 'object'].indexOf(ctx.rule._menu.subForm) > -1) {
        return ctx;
      }
      ctx = ctx.parent;
    }
    return null;
  };

  const getSubFormDescription = (rule: any) => {
    const ctx = findSubFormCtx(rule);
    return ctx ? getFormRuleDescription(getRuleDescription(ctx.rule.children)) : null;
  };

  const getSubFormChildren = (rule: any) => {
    const ctx = findSubFormCtx(rule);
    return ctx ? ctx.rule.children || [] : null;
  };

  const handleDragenter = (e: any) => state.bus.$emit('dragenter', e);
  const handleDragleave = (e: any) => state.bus.$emit('dragleave', e);
  const handleDrop = (e: any) => state.bus.$emit('drop', e);

  const changeEvent = (on: any) => {
    if (state.activeRule) state.activeRule._on = on;
  };

  const triggerHandle = (item: any) => {
    item && typeof item.handle === 'function' && item.handle();
  };

  const save = () => {
    emit('save', { rule: getJson(), options: getOptionsJson() });
  };

  const getFormData = () => deepCopy((state.inputForm && state.inputForm.data) || {});

  const setFormData = (formData: any) => {
    if (!state.inputForm) state.inputForm = {};
    state.inputForm.data = formData || {};
  };

  const openInputData = (flag?: boolean) => {
    const next = flag === undefined ? !state.inputForm.state : !!flag;
    if (!next) {
      state.inputForm = { ...state.inputForm, state: false };
      return;
    }
    const option = designerForm.parseJson(getOptionsJson());
    option.formData = deepCopy(state.inputForm.data);
    option.appendValue = false;
    if (option.submitBtn) option.submitBtn.show = false;
    if (option.resetBtn) option.resetBtn.show = false;
    state.inputForm = {
      ...state.inputForm,
      state: true,
      rule: designerForm.parseJson(getJson()),
      option,
    };
    clearActiveRule();
  };

  const inputSave = () => {
    const api = state.inputForm.api || {};
    const formData = api.formData ? deepCopy(api.formData()) : {};
    Object.keys(formData).forEach((k) => {
      if (isNull(formData[k])) delete formData[k];
    });
    const flag = JSON.stringify(state.inputForm.data) !== JSON.stringify(formData);
    state.inputForm = { ...state.inputForm, data: formData, state: false };
    emit('inputData', formData);
    if (flag) addOperationRecord();
  };

  const inputReset = (formData?: any) => {
    state.inputForm = {
      ...state.inputForm,
      rule: designerForm.parseJson(getJson()),
      option: { ...(state.inputForm.option || {}), formData: formData || deepCopy(state.inputForm.data) },
      key: uniqueId(),
    };
  };

  const inputClear = () => inputReset({});

  const previewTabsDefault = ['form', 'component', 'html', 'sql'];

  const isPreviewTabVisible = (name: string) => {
    const tabs = getConfig('previewTabs');
    if (Array.isArray(tabs) && tabs.length) {
      return tabs.indexOf(name) > -1;
    }
    return previewTabsDefault.indexOf(name) > -1;
  };

  const getDefaultPreviewStatus = () => {
    return previewTabsDefault.find((name) => isPreviewTabVisible(name)) || 'form';
  };

  const getHtml = () => htmlTemplate(getJson(), getOptionsJson());

  const getSQL = () => {
    const options = designerForm.parseJson(getOptionsJson());
    return sqlTemplate(state.children, state.dragRuleList, {
      ...options,
      getTitle,
    });
  };

  const getSQLDiff = (oldSql?: any) => {
    const options = designerForm.parseJson(getOptionsJson());
    return sqlAlterTemplate(oldSql || state.oldSql || [], state.children, state.dragRuleList, {
      ...options,
      getTitle,
    });
  };

  const refreshSQL = () => {
    setTimeout(() => {
      state.oldSql = getSQL();
    }, 0);
  };

  const openPreview = () => {
    const status = getDefaultPreviewStatus();
    const rule = getJson();
    const options = getOptionsJson();
    // 上游在这里用 highlight.js 生成带高亮的 HTML；本仓未引入该依赖，直接返回源码字符串，
    // 由预览组件用 <pre> 渲染（差异已记录，不影响导出内容）。
    state.previewStatus = status;
    state.preview = {
      ...state.preview,
      state: true,
      key: 'pv-' + uniqueId(),
      rule: designerForm.parseJson(rule),
      option: designerForm.parseJson(options),
      component: formTemplate(rule, options),
      html: htmlTemplate(rule, options),
      sql: getSQL()
        .map((item: any) => item.sql)
        .join('\n\n'),
    };
  };

  const closePreview = () => {
    state.preview = { ...state.preview, state: false };
  };

  const copyCode = (text: string) => {
    copyTextToClipboard(text);
  };

  const undo = () => prevOperationRecord();
  const redo = () => nextOperationRecord();

  const bindPaste = (content: string, event?: any) => {
    if (state.inputForm && state.inputForm.state) {
      return false;
    }
    if (!content || content.indexOf('FormCreate:') !== 0) {
      return false;
    }
    let text = content.slice(11);
    if (getConfig('autoResetField') !== false) {
      text = batchReplaceField(text);
    }
    if (getConfig('autoResetName') !== false) {
      text = batchReplaceName(text);
    }
    const copyRule = loadRule([designerForm.parseJson(text)])[0];
    let children = state.children;
    let flag = true;
    if (state.activeRule && state.activeRule._menu.drag) {
      const trueRule = getTrueRule(copyRule);
      if (
        trueRule &&
        !checkDrag({ rule: trueRule, menu: trueRule._menu, toRule: state.activeRule, toMenu: state.activeRule._menu })
      ) {
        return false;
      }
      if (state.activeRule._menu.inside) {
        children = state.activeRule.children[0].children[0].children;
      } else {
        children = state.activeRule.children[0].children;
      }
    } else if (state.customForm.config && state.customForm.config.onPaste) {
      state.customForm.config.onPaste(copyRule);
      flag = false;
    }
    if (flag) {
      children.push(copyRule);
    }
    updateTree();
    addOperationRecord();
    emit('pasteRule', { event, copyRule });
    return true;
  };

  const bindHotkey = (event: any) => {
    if (typeof event.key !== 'string') return false;
    const isCtrlOrCmd = event.ctrlKey || event.metaKey;
    const keys = ['ArrowUp', 'ArrowDown', 'Backspace', 'c', 'x', 'z', 'p', '1', '2', '3', '4'];
    if (!isCtrlOrCmd || keys.indexOf(event.key) === -1) return false;
    if (state.inputForm && state.inputForm.state) return false;
    if (event.key === 'z') {
      if (event.shiftKey) nextOperationRecord();
      else prevOperationRecord();
      return true;
    }
    if (event.key === 'Backspace') {
      if (state.activeRule) toolHandle(state.activeRule, 'delete');
      return true;
    }
    if (event.key === 'c') {
      const rule = state.activeRule;
      if (rule) {
        copyTextToClipboard('FormCreate:' + designerForm.toJson(parseRule([rule])[0]));
        emit('copyRule', { event, rule });
      }
      return true;
    }
    if (event.key === 'x') {
      const rule = state.activeRule;
      if (rule) {
        copyTextToClipboard('FormCreate:' + designerForm.toJson(parseRule([rule])[0]));
        emit('copyRule', { event, rule });
        toolHandle(rule, 'delete');
      }
      return true;
    }
    if (event.key === 'p') {
      openPreview();
      return true;
    }
    if ('1234'.indexOf(event.key) > -1) {
      if (event.key === '1') {
        state.activeModule = 'base';
        state.activeMenuTab = 'menu';
      } else if (event.key === '2') {
        state.activeModule = 'base';
        state.activeMenuTab = 'tree';
      } else if (event.key === '3') {
        state.activeModule = 'json';
      } else {
        state.activeModule = 'language';
      }
      return true;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      let rule = state.activeRule;
      if (!rule) return false;
      if (!rule._menu.inside) {
        rule = rule.__fc__.parent.rule;
      }
      const parentRule = rule.__fc__.parent.rule;
      const idx = parentRule.children.indexOf(rule);
      const direction = event.key === 'ArrowUp' ? -1 : 1;
      if (parentRule.children.length > 1 && idx >= 0 && idx + direction >= 0 && idx + direction < parentRule.children.length) {
        parentRule.children.splice(idx, 1);
        parentRule.children.splice(idx + direction, 0, rule);
        updateTree();
        addOperationRecord();
        emit('sort' + (event.key === 'ArrowUp' ? 'Up' : 'Down'), { event, rule });
        return true;
      }
    }
    return false;
  };


  // 与上游 setup 一致：初始化菜单折叠、表单级配置与画布根规则
  initMenuDefaultCollapse();
  setOption({});
  state.dragForm = { ...(state.dragForm || {}), rule: makeDragRule(makeChildren(state.children)) };


  /** 合并属性到规则（自定义组件/外部调用）：required → $required、disabled → props.disabled、props 深合并、其余深拷贝 */
  const mergeRule = (rule: any, update: Record<string, any>) => {
    Object.keys(update || {}).forEach((k) => {
      if (k === 'required') {
        rule.$required = !!update.required;
      } else if (k === 'disabled') {
        if (!rule.props) rule.props = {};
        rule.props.disabled = !!update.disabled;
      } else if (k === 'props') {
        rule.props = { ...(rule.props || {}), ...deepCopy(update[k]) };
      } else {
        rule[k] = deepCopy(update[k]);
      }
    });
    // 规则是普通对象，改完要让画布重渲染（FieldInput / PropsInput 等直接 mergeRule 的路径）
    refreshCanvas();
  };

  /** 表单配置面板挂载后：按 config.hiddenFormConfig / disabledFormConfig 批量隐藏/禁用 */
  const formMounted = () => {
    const api = state.form && state.form.api;
    if (!api) return;
    if (api.hidden) api.hidden(true, configRef.hiddenFormConfig || []);
    if (api.disabled) api.disabled(true, configRef.disabledFormConfig || []);
  };

  /** 配置面板的区块顺序（class 选择器片段）：configFormOrder 优先，缺省 base/props/style/event/validate */
  const configFormOrderStyle = () => {
    const def = ['base', 'props', 'style', 'event', 'validate'];
    const sort = configRef.configFormOrder ? [...configRef.configFormOrder] : [];
    const value: string[] = [];
    if (!sort.length) {
      value.push(...def);
    } else {
      [...sort, ...def].forEach((v) => {
        if (value.indexOf(v) === -1 && def.indexOf(v) > -1) {
          value.push(v);
        }
      });
    }
    return value.map((v) => '"' + v + '"').join(' ');
  };


  // ---------- 右栏小操作（D5d 组件直接调用）----------
  const copyName = () => {
    if (state.activeRule) copyTextToClipboard(String(state.activeRule.name || ''));
  };
  const updateName = () => {
    if (state.activeRule) state.activeRule.name = 'ref_' + uniqueId();
  };
  const changeName = () => {
    if (state.activeRule && !state.activeRule.name) updateName();
  };
  const clearDragRule = () => {
    setRule([]);
    addOperationRecord();
    state.unloadStatus = false;
    emit('clear');
  };
  const previewSubmit = (...args: any[]) => emit('previewSubmit', ...args);
  const previewReset = (...args: any[]) => emit('previewReset', ...args);
  const handleSave = () => save();

  return {
    state,
    configRef,
    getConfig,
    dragHeight,
    menuList,
    initMenuDefaultCollapse,
    addMenu,
    removeMenu,
    setMenuItem,
    appendMenuItem,
    removeMenuItem,
    addComponent,
    makeChildren,
    makeDrag,
    makeDragRule,
    makeRule,
    loadRule,
    parseRule,
    tidyRuleConfig,
    flatOptionValue,
    updateOptionsValue,
    mergeOptions,
    setOption,
    setOptions: setOption,
    getOption,
    getOptions,
    getOptionsJson,
    setRule,
    getRule,
    getJson,
    handlers,
    getParent,
    getTrueRule,
    getPermission,
    checkDragToContainer,
    checkDrag,
    checkAllowDrag,
    dragStart,
    dragUnchoose,
    dragMenu,
    dragAdd,
    dragEnd,
    dragPut,
    replaceField,
    batchReplaceField,
    batchReplaceUni,
    batchReplaceName,
    clearActiveRule,
    findRule,
    triggerActive,
    toolActive,
    propFieldDeepFn,
    handleChange,
    updateRuleFormData,
    getPropsRule,
    clickMenu,
    fields,
    getTitle,
    checkOnly,
    addOperationRecord,
    addOperationRecordThrottle,
    prevOperationRecord,
    nextOperationRecord,
    useOperationRecord,
    watchActiveRule,
    unWatchActiveRule,
    notifyActiveRule,
    propRemoveField,
    baseChange,
    propChange,
    styleChange,
    validateChange,
    formOptChange,
    customActive,
    customFormChange,
    setBaseRuleConfig,
    setComponentRuleConfig,
    setValidateRuleConfig,
    setFormRuleConfig,
    updateTree,
    findTree,
    setDevice,
    toolHidden,
    toolHandle,
    getDescription,
    getFormDescription,
    getSubFormDescription,
    getSubFormChildren,
    handleDragenter,
    handleDragleave,
    handleDrop,
    changeEvent,
    triggerHandle,
    save,
    getFormData,
    setFormData,
    openInputData,
    inputSave,
    inputClear,
    inputReset,
    isPreviewTabVisible,
    getDefaultPreviewStatus,
    getHtml,
    getSQL,
    getSQLDiff,
    refreshSQL,
    openPreview,
    closePreview,
    refreshCanvas,
    getTabPanes,
    tabPaneTitle,
    addTabPane,
    setTabPaneTitle,
    removeTabPane,
    // 跨容器搬迁后：重建画布根规则并刷新，保证内层 DragBox 重新生成 vnode
    refreshCanvasTree: () => {
      setTopChildren(state.children);
      refreshCanvas();
    },
    copyCode,
    bindPaste,
    bindHotkey,
    undo,
    redo,
    mergeRule,
    formMounted,
    copyName,
    updateName,
    changeName,
    clearDragRule,
    previewSubmit,
    previewReset,
    handleSave,
    configFormOrderStyle,
    // 供 D5b/D5c 装配的表单规则
    formRuleList: tidyRuleConfig(formBase, configRef.formRule, { t }),
    baseRuleList: tidyRuleConfig(fieldBase, configRef.baseRule, { t }),
    styleRuleList: styleBase({ t }),
    validateRuleList: tidyRuleConfig(validateBase, configRef.validateRule, { t }),
  };
}

export type DesignerStateBundle = ReturnType<typeof createDesignerState>;
