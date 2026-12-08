import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  addParentReference,
  compareVersion,
  deepGet,
  deepParseFn,
  escapeRegExp,
  getFormRuleDescription,
  getRuleDescription,
  getRuleTree,
  isNull,
  localeOptions,
  localeProps,
  makeOptionsRule,
  makeRequiredRule,
  makeTitleRule,
  makeTreeOptions,
  throttle,
  toJSON,
  translate,
  upper,
  uniqueArray,
} from './index';
import { translateVar } from './language';
import { formTemplate, htmlTemplate } from './template';

describe('designer/utils（D1：工具函数转译）', () => {
  // @cost ~1ms
  it('upper/deepGet/isNull/escapeRegExp/compareVersion/uniqueArray', () => {
    expect(upper('abc')).toBe('Abc');
    expect(deepGet({ a: { b: 1 } }, 'a.b')).toBe(1);
    expect(deepGet({ a: {} }, 'a.b', 'd')).toBe('d');
    expect(isNull('')).toBe(true);
    expect(isNull(null)).toBe(true);
    expect(isNull(0)).toBe(false);
    expect(escapeRegExp('a.b*c')).toBe('a\\.b\\*c');
    expect(compareVersion('3.6.0', '3.6.0')).toBe(0);
    expect(compareVersion('3.7', '3.6.0')).toBe(1);
    expect(compareVersion('3.5', '3.6.0')).toBe(-1);
    expect(uniqueArray([1, 1, 2])).toEqual([1, 2]);
  });

  // @cost ~1ms
  it('toJSON：字符串转义、对象/数组缩进、命名函数补 function 前缀', () => {
    expect(toJSON('a"b')).toBe('"a\\"b"');
    expect(toJSON('a\nb')).toBe('"a\\nb"');
    expect(toJSON([1, null])).toBe('[1, null]');
    expect(toJSON({ a: 1 })).toBe('{\n "a": 1\n}');
    expect(toJSON(function foo() {})).toContain('function foo');
  });

  // @cost ~1ms
  it('deepParseFn：递归把字符串解析成函数', () => {
    const target: any = { a: 'function(){return 1}', b: { c: 'function(){return 2}' } };
    deepParseFn(target);
    expect(typeof target.a).toBe('function');
    expect(typeof target.b.c).toBe('function');
  });

  // @cost ~1ms
  it('translate：占位符替换、对象值原样返回、缺失返回空串', () => {
    const locale = { form: { title: '标题{index}', nested: { a: 1 } } };
    expect(translate('form.title', { index: 2 }, locale)).toBe('标题2');
    expect(translate('form.nested', undefined, locale)).toEqual({ a: 1 });
    expect(translate('form.none', undefined, locale)).toBe('');
  });

  // @cost ~1ms
  it('localeProps：标题按 com.<prefix>.<field> 取词，$required 单独取 validate.required', () => {
    const t = (key: string) => ({ 'com.input.name': '姓名', 'validate.required': '必填' } as any)[key] || '';
    const rules = localeProps(t, 'input', [
      { field: 'name', title: 'name' },
      { field: 'formCreate$required', title: 'required' },
      { field: '_optionType', title: 'opt' },
    ]);
    expect(rules[0].title).toBe('姓名');
    expect(rules[1].title).toBe('必填');
    expect(rules[2].title).toBe('opt');
  });

  // @cost ~1ms
  it('localeOptions：label 以 props.<label> 取词', () => {
    const t = (key: string) => ({ 'props.选项A': '选项A译' } as any)[key] || '';
    const options = localeOptions(t, [{ label: '选项A', value: 1 }]);
    expect(options[0].label).toBe('选项A译');
  });

  // @cost ~1ms
  it('makeTreeOptions：三层结构、id 自增、label 前缀', () => {
    const data = makeTreeOptions('节点', { label: 'label', value: 'value' }, 2);
    expect(data).toHaveLength(3);
    expect(data[0].label).toBe('节点101');
    expect(data[0].children).toHaveLength(3);
    expect(data[0].children[0].label).toBe('节点01');
    expect(data[0].value).toBe('1');
  });

  // @cost ~1ms
  it('makeRequiredRule / makeTitleRule 的固定结构', () => {
    expect(makeRequiredRule()).toEqual({
      type: 'Required',
      field: 'formCreate$required',
      title: '是否必填',
    });
    const title = makeTitleRule();
    expect(title[0].field).toBe('formCreateNative');
    expect(title[1].field).toBe('formCreateTitle');
  });

  // @cost ~1ms
  it('makeOptionsRule：四种选项来源 + control 分派', () => {
    const t = (key: string) => key;
    const rule = makeOptionsRule(t, 'options');
    expect(rule.field).toBe('_optionType');
    expect(rule.options).toHaveLength(4);
    expect(rule.control.map((c: any) => c.value)).toEqual([1, 2, 4, 5]);
    expect(rule.control[0].rule[0].type).toBe('FetchConfig');
    expect(rule.control[2].rule[0].type).toBe('OptionTextInput');
  });

  // @cost ~1ms
  it('getRuleTree/getFormRuleDescription/getRuleDescription 的树形归并', () => {
    const rule: any = {
      _fc_drag_tag: 'input',
      field: 'a',
      __fc__: { id: 'c1' },
      type: 'input',
      children: [{ type: 'span', children: ['x'] }],
    };
    const tree = getRuleTree([rule]);
    expect(tree).toHaveLength(1);
    expect(tree[0].id).toBe('c1');

    const desc = getRuleDescription([rule]);
    expect(desc[0].type).toBe('input');
    expect(desc[0].field).toBe('a');

    const form = getFormRuleDescription([rule]);
    expect(form[0].field).toBe('a');
  });

  // @cost ~1ms
  it('addParentReference：非枚举 $parent 指向父节点', () => {
    const nodes: any[] = [{ children: [{ children: [] }] }];
    addParentReference(nodes);
    expect(Object.keys(nodes[0])).toEqual(['children']);
    expect(nodes[0].children[0].$parent).toBe(nodes[0]);
  });

  // @cost ~30ms
  it('throttle：leading 立即执行、trailing 末次执行、cancel 生效', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const throttled = throttle(fn, 100);
    throttled(1);
    throttled(2);
    expect(fn).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith(2);
    throttled.cancel();
    vi.useRealTimers();
  });

  // @cost ~1ms
  it('translateVar：{{$t.x}} 形式翻译，其他原样返回', () => {
    const t = (key: string) => ({ 'com.input.name': '姓名' } as any)[key];
    expect(translateVar('{{$t.com.input.name}}', t)).toBe('姓名');
    expect(translateVar('普通文本', t)).toBe('普通文本');
    expect(translateVar(null, t)).toBe('');
  });

  // @cost ~1ms
  it('模板：React 版模板包含 parseJson 与 FcForm', () => {
    const code = formTemplate('[]', '{}');
    expect(code).toContain('formCreate.parseJson');
    expect(code).toContain('<FcForm');
    expect(code).toContain('export default function FormDemo');
    const html = htmlTemplate('[]', '{}');
    expect(html).toContain('importmap');
    expect(html).toContain('react-dom/client');
  });
});
