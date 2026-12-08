import { describe, expect, it } from 'vitest';

import checkbox, { radio, select } from './parsers/checkbox';
import datePicker from './parsers/datePicker';
import timePicker, { timeRangePicker } from './parsers/timePicker';
import tree from './parsers/tree';
import transfer from './parsers/transfer';
import hidden from './parsers/hidden';
import input from './parsers/input';
import row from './parsers/row';

function ctxOf(prop: any, rule: any = {}) {
  return {
    prop: { props: {}, ...prop },
    rule,
    $render: { vNode: { make: (...args: any[]) => args } },
    vNode: { col: (...args: any[]) => args, row: (...args: any[]) => args },
  };
}

describe('antd parsers：mergeProp / maker / render 映射（纯逻辑）', () => {
  // @cost ~1ms
  it('datePicker：valueFormat 按 type/picker 取默认，showTime 追加时间', () => {
    const ctx1 = ctxOf({ props: {} });
    datePicker.mergeProp(ctx1);
    expect(ctx1.prop.props.valueFormat).toBe('YYYY-MM-DD');

    const ctx2 = ctxOf({ props: { type: 'month' } });
    datePicker.mergeProp(ctx2);
    expect(ctx2.prop.props.valueFormat).toBe('YYYY-MM');

    const ctx3 = ctxOf({ props: { showTime: true } });
    datePicker.mergeProp(ctx3);
    expect(ctx3.prop.props.valueFormat).toBe('YYYY-MM-DD HH:mm:ss');

    const ctx4 = ctxOf({ props: { valueFormat: 'x' } });
    datePicker.mergeProp(ctx4);
    expect(ctx4.prop.props.valueFormat).toBe('x');
  });

  // @cost ~1ms
  it('timePicker：默认 HH:mm:ss，range 时渲染 TimeRangePicker 方法', () => {
    const ctx = ctxOf({ props: {} });
    timePicker.mergeProp(ctx);
    expect(ctx.prop.props.valueFormat).toBe('HH:mm:ss');

    const calls: any[] = [];
    const ctx2: any = {
      prop: { props: { range: true } },
      $render: {
        vNode: {
          timeRangePicker: (...args: any[]) => {
            calls.push(args);
            return 'tr';
          },
        },
      },
    };
    expect(timePicker.render([], ctx2)).toBe('tr');
    expect(calls).toHaveLength(1);
  });

  // @cost ~1ms
  it('tree：fieldNames.key 默认 id、checkedKeys=rule.value、checkable=true', () => {
    const ctx = ctxOf({ props: {} }, { value: ['a'] });
    tree.mergeProp(ctx);
    expect(ctx.prop.props.fieldNames).toEqual({ key: 'id' });
    expect(ctx.prop.props.checkedKeys).toEqual(['a']);
    expect(ctx.prop.props.checkable).toBe(true);

    const ctx2 = ctxOf({ props: { fieldNames: { title: 'name' } } });
    tree.mergeProp(ctx2);
    expect(ctx2.prop.props.fieldNames).toEqual({ title: 'name', key: 'id' });
  });

  // @cost ~1ms
  it('transfer：未给 render 时默认取 item.title', () => {
    const ctx = ctxOf({ props: {} });
    transfer.mergeProp(ctx);
    expect(ctx.prop.props.render({ title: '标题' })).toBe('标题');
  });

  // @cost ~1ms
  it('checkbox/radio/select：props.options 缺省时取 ctx.prop.options', () => {
    const ctx: any = { prop: { props: {}, options: [{ label: 'A', value: 1 }] } };
    checkbox.mergeProp(ctx);
    expect(ctx.prop.props.options).toHaveLength(1);

    const ctx2: any = { prop: { props: { options: [] }, options: [{ label: 'B', value: 2 }] } };
    checkbox.mergeProp(ctx2);
    expect(ctx2.prop.props.options).toEqual([]);

    expect(radio.name).toBe('radio');
    expect(select.name).toBe('select');
  });

  // @cost ~1ms
  it('input：textarea/search/password 映射到对应组件名', () => {
    const map: Record<string, string> = {};
    const ctxOfType = (type: string): any => ({
      prop: { props: { type } },
      $render: {
        vNode: {
          make: (tag: string) => {
            map[type || 'default'] = tag;
            return tag;
          },
        },
      },
    });
    input.render([], ctxOfType('textarea'));
    input.render([], ctxOfType('search'));
    input.render([], ctxOfType('password'));
    input.render([], ctxOfType('text'));
    expect(map.textarea).toBe('aTextarea');
    expect(map.search).toBe('aInputSearch');
    expect(map.password).toBe('aInputPassword');
    expect(map.text).toBe('aInput');
  });

  // @cost ~1ms
  it('hidden 渲染空数组；row 渲染 Col>Row', () => {
    expect(hidden.render()).toEqual([]);
    const ctx: any = {
      prop: { props: {} },
      vNode: {
        col: (data: any, children: any) => ({ type: 'Col', data, children }),
        row: (data: any, children: any) => ({ type: 'Row', data, children }),
      },
    };
    const out: any = row.render([], ctx);
    expect(out.type).toBe('Col');
    expect(out.data.props.span).toBe(24);
    expect(out.children.default()[0].type).toBe('Row');
  });
});
