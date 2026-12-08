import { describe, expect, it } from 'vitest';

import { createDesignerState, getConfigDefault } from './state';
import { parseFn } from '../utils/json';

const t = (key: string) => key;

describe('designer/state（D5a：配置/菜单/物料/规则进出）', () => {
  // @cost ~10ms
  it('updateRuleFormData：函数型 props 还原成原始字符串（核心会编译 $FNX）', () => {
    const d: any = createDesignerState({}, { t });
    const wrapper = d.makeRule(d.state.dragRuleList.upload);
    const rule = wrapper.type === 'DragTool' ? wrapper.children[0] : wrapper;
    const src = '$FNX:const file = $inject.args[0];';
    rule.props.onSuccess = parseFn(src);
    expect(typeof rule.props.onSuccess).toBe('function');

    d.state.activeRule = rule;
    d.updateRuleFormData();
    expect(d.state.propsForm.value.onSuccess).toBe(src);
  });

  // @cost ~10ms
  it('标签页：选项卡可增删改，标题默认带序号（子节点列表用）', () => {
    const d: any = createDesignerState({}, { t });
    const wrapper = d.makeRule(d.state.dragRuleList.aTabs);
    const tabs = wrapper.type === 'DragTool' ? wrapper.children[0] : wrapper;

    const panes = d.getTabPanes(tabs);
    expect(panes).toHaveLength(1);
    expect(d.tabPaneTitle(panes[0])).toBe('com.aTabPane.name1');

    const added = d.addTabPane(tabs);
    expect(added).toBeTruthy();
    expect(d.getTabPanes(tabs)).toHaveLength(2);
    expect(d.tabPaneTitle(added)).toBe('com.aTabPane.name2');

    const beforeRename = d.state.version;
    d.setTabPaneTitle(added, '企业信息');
    expect(d.tabPaneTitle(added)).toBe('企业信息');
    expect(d.state.version).toBeGreaterThan(beforeRename);

    const beforeRemove = d.state.version;
    d.removeTabPane(tabs, added);
    expect(d.getTabPanes(tabs)).toHaveLength(1);
    expect(d.state.version).toBeGreaterThan(beforeRemove);
  });

  // @cost ~5ms
  it('getConfig：显式值优先、默认值兜底、未知键返回传入默认', () => {
    const d = createDesignerState({ showControl: false, formOptions: { form: { size: 'large' } } }, { t });
    expect(d.getConfig('showControl')).toBe(false);
    expect(d.getConfig('checkFieldUnique')).toBe(true);
    expect(d.getConfig('unknown', 'x')).toBe('x');
    expect(getConfigDefault('localeOptions')).toHaveLength(2);
  });

  // @cost ~5ms
  it('菜单：addMenu/setMenuItem/appendMenuItem/removeMenuItem/removeMenu', () => {
    const d = createDesignerState({}, { t });
    const list = d.menuList();
    expect(list.length).toBe(4);
    const count = list[0].list.length;
    const item = { name: 'x1', label: 'X1', icon: 'icon-input', rule: () => ({ type: 'input' }) };
    d.appendMenuItem('main', item);
    expect(d.menuList()[0].list.length).toBe(count + 1);
    d.removeMenuItem('x1');
    expect(d.menuList()[0].list.length).toBe(count);
    d.addMenu({ name: 'extra', title: '扩展', list: [] });
    expect(d.menuList().some((m: any) => m.name === 'extra')).toBe(true);
    d.removeMenu('extra');
    expect(d.menuList().some((m: any) => m.name === 'extra')).toBe(false);
  });

  // @cost ~5ms
  it('dragRuleList：44 个物料已装配（含新增的表单项容器），addComponent 可追加并挂菜单', () => {
    const d = createDesignerState({}, { t });
    expect(Object.keys(d.state.dragRuleList)).toHaveLength(44);
    d.addComponent({ name: 'myX', label: '自定义', menu: 'main', rule: () => ({ type: 'myX' }) });
    expect(d.state.dragRuleList.myX).toBeTruthy();
  });

  // @cost ~10ms
  it('makeRule：补齐 _fc_id/name/_fc_drag_tag/display/hidden/children 与 _menu', () => {
    const d = createDesignerState({}, { t });
    const config = d.state.dragRuleList.input;
    const wrapper = d.makeRule(config);
    // 非 inside 物料：makeRule 返回 DragTool 外壳，真正规则在外壳的 children[0]
    expect(wrapper.type).toBe('DragTool');
    const rule = wrapper.children[0];
    expect(rule._fc_id).toMatch(/^id_/);
    expect(rule.name).toMatch(/^ref_/);
    expect(rule._fc_drag_tag).toBe('input');
    expect(rule.display).toBe(true);
    expect(rule.hidden).toBe(false);
    expect(Array.isArray(rule.children)).toBe(true);
    expect(rule._menu.name).toBe('input');
    expect(rule._menu._get()).toBe(rule);
    expect(rule.field).toBeTruthy();
  });

  // @cost ~10ms
  it('setRule/getRule：输入原生规则后包上 DragTool/DragBox，再导出可还原', () => {
    const d = createDesignerState({}, { t });
    const rules = [
      { type: 'input', field: 'a', title: 'A' },
      { type: 'input', field: 'b', title: 'B' },
    ];
    const children = d.setRule(JSON.parse(JSON.stringify(rules)));
    expect(children).toHaveLength(2);
    const drag = d.state.dragForm.rule;
    expect(drag[0].type).toBe('DragBox');
    expect(drag[0].children[0].type).toBe('DragTool');
    const out = d.getRule();
    expect(out).toHaveLength(2);
    expect(out.map((r: any) => r.field)).toEqual(['a', 'b']);
    expect(out[0].type).toBe('input');
    expect(d.getJson()).toContain('"field":"a"');
    expect(d.getJson()).not.toContain('"_menu"');
    // L1 对照结论：上游 parseRule 只删除 '_' 默认拖拽标记，真实物料的 _fc_drag_tag 会保留
    expect(d.getJson()).toContain('"_fc_drag_tag":"input"');
  });

  // @cost ~5ms
  it('setRule/getRule：容器物料的 children 会被包裹并在导出时还原', () => {
    const d = createDesignerState({}, { t });
    // 存储形态：容器的子规则在 props.rule 里（parseRule 导出时就是这样写的）
    d.setRule([
      {
        type: 'group',
        field: 'g',
        props: { rule: [{ type: 'input', field: 'inner', title: 'Inner' }] },
      },
    ]);
    const out = d.getRule();
    expect(out[0].type).toBe('group');
    expect(Array.isArray(out[0].props.rule)).toBe(true);
    const inner = out[0].props.rule.find((c: any) => c && c.field === 'inner');
    expect(inner && inner.type).toBe('input');
    expect(out[0].children).toBeUndefined();
  });

  // @cost ~5ms
  it('setOption/getOption：提交/重置按钮布尔归一、_event 回填、空字段剔除', () => {
    const d = createDesignerState({}, { t });
    d.setOption({
      submitBtn: true,
      resetBtn: false,
      form: { layout: 'vertical' },
      onSubmit: '$FNX:return 1',
      language: { 'zh-cn': { k: '' } },
    });
    const opt = d.getOption();
    expect(opt.submitBtn.show).toBe(true);
    expect(opt.resetBtn.show).toBe(false);
    expect(opt.submitBtn.innerText).toBe('props.submit');
    expect(opt.form.layout).toBe('vertical');
    expect(opt.onSubmit).toBe('$FNX:return 1');
    expect(opt.language).toBeUndefined();
    expect(opt._submitBtn).toBeUndefined();
    expect(d.getOptionsJson().startsWith('{')).toBe(true);
  });

  // @cost ~5ms
  it('mergeOptions：form 合并、style 追加去重、languageKey 建空位', () => {
    const d = createDesignerState({}, { t });
    d.setOption({});
    d.mergeOptions({ form: { size: 'small' }, style: '.a{}', languageKey: ['title'] });
    d.mergeOptions({ style: '.a{}' });
    expect(d.state.formOptions.form.size).toBe('small');
    expect(d.state.formOptions.style).toBe('\n.a{}');
  });

  // @cost ~5ms
  it('tidyRuleConfig：函数/数组/rule+append/prepend 四种形态', () => {
    const d = createDesignerState({}, { t });
    const org = () => [{ type: 'a' }];
    expect(d.tidyRuleConfig(org, null, { t })).toEqual([{ type: 'a' }]);
    expect(d.tidyRuleConfig(org, { rule: () => [{ type: 'b' }], append: true }, { t })).toEqual([
      { type: 'a' },
      { type: 'b' },
    ]);
    expect(d.tidyRuleConfig(org, { rule: () => [{ type: 'b' }], prepend: true }, { t })).toEqual([
      { type: 'b' },
      { type: 'a' },
    ]);
    expect(d.tidyRuleConfig(org, () => [{ type: 'c' }], { t })).toEqual([{ type: 'c' }]);
  });
  // @cost ~8ms
  it('handleChange：formCreate* 写回规则字段、> 路径写深层、key 分支写 props', () => {
    const d = createDesignerState({}, { t });
    d.setRule([{ type: 'input', field: 'a', title: 'A', props: {} }]);
    const rule = d.state.dragForm.rule[0].children[0].children[0];
    d.state.activeRule = rule;
    const fapi: any = { __activeRuleId: rule._fc_id };
    fapi[rule._fc_id] = rule;
    d.handleChange('', 'formCreateTitle', '新标题', null, fapi);
    expect(rule.title).toBe('新标题');
    d.handleChange('props', 'placeholder', '请输入', null, fapi);
    expect(rule.props.placeholder).toBe('请输入');
    d.handleChange('', 'formCreate>props>allowClear', true, null, fapi);
    expect(rule.props.allowClear).toBe(true);
    d.handleChange('props', 'placeholder', null, null, fapi);
    expect(rule.props.placeholder).toBeUndefined();
  });

  // @cost ~5ms
  it('面板切换：旧面板实例的 change/remove-field 不能改到新规则（__activeRuleId 不符即忽略）', () => {
    const d = createDesignerState({}, { t });
    const rule: any = { type: 'col', props: { span: 12 }, _fc_id: 'id_col', _menu: { name: 'col' } };
    d.state.activeRule = rule;
    // 旧面板 api：toolActive 可能把新规则 id 写进来，但它的 __activeRuleId 仍是上一条规则
    const stale: any = { __activeRuleId: 'id_old' };
    stale[rule._fc_id] = rule;

    d.handleChange('props', 'offset', 6, null, stale);
    expect(rule.props.offset).toBeUndefined();

    d.propRemoveField('span', null, stale);
    expect(rule.props.span).toBe(12);

    // 当前面板实例则正常生效
    const current: any = { __activeRuleId: rule._fc_id };
    current[rule._fc_id] = rule;
    d.handleChange('props', 'offset', 6, null, current);
    expect(rule.props.offset).toBe(6);
    d.propRemoveField('span', null, current);
    expect(rule.props.span).toBeUndefined();
  });

  // @cost ~5ms
  it('handleChange：fapi 不匹配时忽略（防止非激活表单串改）', () => {
    const d = createDesignerState({}, { t });
    d.setRule([{ type: 'input', field: 'a', title: 'A' }]);
    const rule = d.state.dragForm.rule[0].children[0].children[0];
    d.state.activeRule = rule;
    d.handleChange('', 'formCreateTitle', 'X', null, {});
    expect(rule.title).toBe('A');
  });

  // @cost ~8ms
  it('toolActive：无表单实例时也能算出各面板 isShow 与 propsForm.value', () => {
    const d = createDesignerState({}, { t });
    d.setRule([{ type: 'input', field: 'a', title: 'A' }]);
    const rule = d.state.dragForm.rule[0].children[0].children[0];
    d.toolActive(rule);
    expect(d.state.activeRule).toBe(rule);
    expect(d.state.baseForm.isShow).toBe(true);
    expect(d.state.propsForm.isShow).toBe(true);
    expect(d.state.validateForm.isShow).toBe(true);
    expect(d.state.propsForm.value.formCreateTitle).toBe('A');
    expect(d.state.activeTab).toBe('props');
    d.clearActiveRule();
    expect(d.state.activeRule).toBeNull();
  });

  // @cost ~5ms
  it('formOptChange：普通字段进 form、formCreate* 去前缀、深路径可写', () => {
    const d = createDesignerState({}, { t });
    d.setOption({});
    d.formOptChange('size', 'small');
    expect(d.state.formOptions.form.size).toBe('small');
    d.formOptChange('layout', 'vertical');
    expect(d.state.formOptions.form.layout).toBe('vertical');
    // formCreate* 前缀按上游规则写到根上（不是 form 下）
    d.formOptChange('formCreateClassName', 'x');
    expect(d.state.formOptions.className).toBe('x');
  });

  // @cost ~5ms
  it('customActive：自定义表单激活时关闭其它面板', () => {
    const d = createDesignerState({}, { t });
    d.customActive({ props: () => [{ type: 'input', field: 'x' }], formData: { a: 1 }, change: () => undefined });
    expect(d.state.customForm.isShow).toBe(true);
    expect(d.state.baseForm.isShow).toBe(false);
    expect(d.state.propsForm.isShow).toBe(false);
    expect(d.state.customForm.rule).toHaveLength(1);
    expect(d.state.activeTab).toBe('props');
  });
  // @cost ~5ms
  it('setDevice/toolHidden：设备切换事件与显隐切换（含父级 props 回写）', () => {
    const events: any[] = [];
    const d = createDesignerState({}, { t, emit: (name: string, payload: any) => events.push([name, payload]) });
    d.setDevice('mobile');
    expect(d.state.device).toBe('mobile');
    expect(events[0][0]).toBe('changeDevice');
    const parentRule: any = { props: {} };
    const rule: any = { props: {}, __fc__: { parent: { rule: parentRule } } };
    d.toolHidden(rule);
    expect(rule._hidden).toBe(true);
    expect(parentRule.props.hidden).toBe(true);
    d.toolHidden(rule);
    expect(rule._hidden).toBe(false);
    expect(rule._display).toBe(true);
  });

  // @cost ~3ms
  it('getFormData/setFormData：深拷贝隔离与默认值', () => {
    const d = createDesignerState({}, { t });
    d.setFormData({ a: 1 });
    const copy = d.getFormData();
    copy.a = 2;
    expect(d.getFormData().a).toBe(1);
    d.setFormData(undefined);
    expect(d.getFormData()).toEqual({});
  });

  // @cost ~3ms
  it('inputSave：null 清理、状态关闭、变化时发 inputData 并记操作', () => {
    const events: any[] = [];
    const d = createDesignerState({}, { t, emit: (n: string, p: any) => events.push([n, p]) });
    d.setFormData({ a: 0 });
    d.state.inputForm.api = { formData: () => ({ a: 1, b: null }) };
    d.state.inputForm.state = true;
    d.inputSave();
    expect(d.getFormData()).toEqual({ a: 1 });
    expect(d.state.inputForm.state).toBe(false);
    expect(events.some((e) => e[0] === 'inputData')).toBe(true);
    expect(d.state.operation.list.length).toBeGreaterThan(0);
  });

  // @cost ~8ms
  it('openPreview/getHtml/getSQL：三份导出内容与默认页签', () => {
    const d = createDesignerState({}, { t });
    d.setRule([{ type: 'input', field: 'a', title: 'A', props: {} }]);
    expect(d.getDefaultPreviewStatus()).toBe('form');
    d.openPreview();
    expect(d.state.preview.state).toBe(true);
    expect(d.state.previewStatus).toBe('form');
    expect(typeof d.state.preview.component).toBe('string');
    expect(String(d.state.preview.html)).toContain('a');
    const sql = d.getSQL();
    expect(Array.isArray(sql)).toBe(true);
    expect(sql[0].sql).toContain('CREATE TABLE');
    d.setRule([{ type: 'input', field: 'a', title: 'A', props: {} }, { type: 'input', field: 'b', title: 'B', props: {} }]);
    const diff = d.getSQLDiff(sql);
    expect(diff.some((x: any) => x.action === 'addColumn' && x.field === 'b')).toBe(true);
  });

  // @cost ~3ms
  it('previewTabs 配置：只显示指定页签', () => {
    const d = createDesignerState({ previewTabs: ['component'] }, { t });
    expect(d.getDefaultPreviewStatus()).toBe('component');
    expect(d.isPreviewTabVisible('sql')).toBe(false);
  });

  // @cost ~8ms
  it('bindPaste：FormCreate: 前缀内容插入并重置字段、发 pasteRule', () => {
    const events: any[] = [];
    const d = createDesignerState({}, { t, emit: (n: string, p: any) => events.push([n, p]) });
    d.setRule([]);
    const content = 'FormCreate:' + JSON.stringify({ type: 'input', field: 'pasted', title: 'P', props: {} });
    expect(d.bindPaste(content)).toBe(true);
    expect(d.state.children.length).toBe(1);
    // children 里放的是 DragTool 外壳，真实规则在 children[0]
    expect(d.state.children[0].children[0]._fc_drag_tag).toBe('input');
    expect(events.some((e) => e[0] === 'pasteRule')).toBe(true);
    expect(d.bindPaste('other')).toBe(false);
  });

  // @cost ~5ms
  it('bindHotkey：ctrl+z 撤销/重做、非组合键忽略', () => {
    const d = createDesignerState({}, { t });
    d.setRule([{ type: 'input', field: 'a', props: {} }]);
    d.addOperationRecord();
    d.setRule([{ type: 'input', field: 'a', props: {} }, { type: 'input', field: 'b', props: {} }]);
    d.addOperationRecord();
    const before = d.state.operation.idx;
    expect(d.bindHotkey({ ctrlKey: true, key: 'z', target: { tagName: 'BODY' } })).toBe(true);
    expect(d.state.operation.idx).toBe(before - 1);
    expect(d.bindHotkey({ ctrlKey: true, key: 'z', shiftKey: true, target: { tagName: 'BODY' } })).toBe(true);
    expect(d.state.operation.idx).toBe(before);
    expect(d.bindHotkey({ key: 'z' })).toBe(false);
  });

  // @cost ~4ms
  it('bindHotkey：ArrowUp 上移当前规则并记录 sortUp', () => {
    const events: any[] = [];
    const d = createDesignerState({}, { t, emit: (n: string, p: any) => events.push([n, p]) });
    // 真实结构：container.children 里是 DragTool 外壳，激活的是外壳里的规则
    const root: any = { children: [] };
    const container: any = { children: [] };
    container.__fc__ = { parent: { rule: root } };
    root.children.push(container);
    const makeWrapper = (type: string) => {
      const inner: any = { type, _menu: { inside: false } };
      const wrapper: any = { type: 'DragTool', children: [inner] };
      inner.__fc__ = { parent: { rule: wrapper } };
      wrapper.__fc__ = { parent: { rule: container } };
      container.children.push(wrapper);
      return wrapper;
    };
    makeWrapper('a');
    const wrapperB = makeWrapper('b');
    d.state.activeRule = wrapperB.children[0];
    expect(d.bindHotkey({ ctrlKey: true, key: 'ArrowUp', target: { tagName: 'BODY' } })).toBe(true);
    expect(container.children[0]).toBe(wrapperB);
    expect(events.some((e) => e[0] === 'sortUp')).toBe(true);
  });

  // @cost ~3ms
  it('save/toolHandle：save 发规则与配置；delete 走 rm 并清理激活态', () => {
    const events: any[] = [];
    const d = createDesignerState({}, { t, emit: (n: string, p: any) => events.push([n, p]) });
    d.setRule([{ type: 'input', field: 'a', props: {} }]);
    d.save();
    const saved = events.find((e) => e[0] === 'save');
    expect(saved).toBeTruthy();
    expect(String(saved[1].rule)).toContain('"field":"a"');
    let removed = false;
    const rule: any = { _fc_drag_tag: 'input', _menu: { tool: true }, props: {}, __fc__: { rm: () => (removed = true) } };
    d.state.activeRule = rule;
    d.toolHandle(rule, 'delete');
    expect(removed).toBe(true);
    expect(d.state.activeRule).toBeNull();
    expect(events.some((e) => e[0] === 'delete')).toBe(true);
  });
  // @cost ~3ms
  it('mergeRule：required/disabled/props 深合并/其余深拷贝', () => {
    const d = createDesignerState({}, { t });
    const rule: any = { props: { a: 1 } };
    d.mergeRule(rule, { required: 1, disabled: 'x', props: { b: 2 }, title: 'T', style: { color: 'red' } });
    expect(rule.$required).toBe(true);
    expect(rule.props).toEqual({ a: 1, b: 2, disabled: true });
    expect(rule.title).toBe('T');
    rule.style.color = 'blue';
    expect(rule.style.color).toBe('blue');
  });

  // @cost ~3ms
  it('formMounted：按 hiddenFormConfig/disabledFormConfig 批量处理', () => {
    const calls: any[] = [];
    const d = createDesignerState({ hiddenFormConfig: ['a'], disabledFormConfig: ['b'] }, { t });
    d.state.form.api = {
      hidden: (flag: boolean, list: any) => calls.push(['hidden', flag, list]),
      disabled: (flag: boolean, list: any) => calls.push(['disabled', flag, list]),
    };
    d.formMounted();
    expect(calls).toEqual([
      ['hidden', true, ['a']],
      ['disabled', true, ['b']],
    ]);
  });

  // @cost ~2ms
  it('configFormOrderStyle：缺省顺序、自定义优先并补齐缺失项', () => {
    const d = createDesignerState({}, { t });
    expect(d.configFormOrderStyle()).toBe('"base" "props" "style" "event" "validate"');
    const d2 = createDesignerState({ configFormOrder: ['validate', 'base'] }, { t });
    expect(d2.configFormOrderStyle()).toBe('"validate" "base" "props" "style" "event"');
  });

  // @cost ~3ms
  it('updateRuleFormData：appendConfigData 数组形态写入 formData', () => {
    const d = createDesignerState({ appendConfigData: ['formCreate>props>placeholder'] }, { t });
    d.setRule([{ type: 'input', field: 'a', props: { placeholder: 'P' } }]);
    const rule = d.state.dragForm.rule[0].children[0].children[0];
    d.state.activeRule = rule;
    d.updateRuleFormData();
    expect(d.state.propsForm.value['formCreate>props>placeholder']).toBe('P');
  });
  // @cost ~4ms
  it('表单项容器：选中容器后 clickMenu 把物料加进容器内部（列表与导出都正确）', () => {
    const d = createDesignerState({}, { t });
    d.setRule([{ type: 'fcFormItem', props: { label: '表单项', layout: 'horizontal' }, children: [] }]);
    const wrapper = d.state.dragForm.rule[0].children[0];
    const container = wrapper.children[0];
    d.toolActive(container);
    d.clickMenu(d.state.dragRuleList.input);
    const box = container.children[0];
    expect(box.children.length).toBe(1);
    expect(box.children[0].type).toBe('DragTool');
    expect(box.children[0].children[0]._fc_drag_tag).toBe('input');
    const out = JSON.parse(d.getJson());
    expect(out[0].type).toBe('fcFormItem');
    expect(out[0].children).toHaveLength(1);
    expect(out[0].children[0].type).toBe('input');
  });
  // @cost ~5ms
  it('refreshCanvasTree：跨容器搬迁后重建画布根规则，嵌套子项可导出', () => {
    const d = createDesignerState({}, { t });
    d.setRule([
      { type: 'fcFormItem', props: { label: '表单项' }, children: [] },
      { type: 'input', field: 'moved', title: '被移动字段' },
    ]);
    const kids = d.state.children;
    const wrap: any = kids[0];
    const container: any = wrap.children ? wrap.children[0] : wrap;
    const box: any = container.children[0];
    const before = d.state.dragForm.rule;
    const moved = kids[1];
    kids.splice(1, 1);
    box.children.push(moved);
    d.refreshCanvasTree();
    expect(d.state.dragForm.rule).not.toBe(before);
    const out = JSON.parse(d.getJson());
    expect(out[0].children).toHaveLength(1);
    expect(out[0].children[0].field).toBe('moved');
  });
});
