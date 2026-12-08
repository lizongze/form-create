import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import FcTable, { buildLattice, tableColorStyle } from './table/Table';
import TableView from './table/TableView';
import JsonPreview from './JsonPreview';
import SignaturePad from './SignaturePad';
import { DesignerProvider } from '../designerState';
import viewForm, { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const baseState = { t: (k: string) => k };
const wrap = (node: any, state: any = baseState) => createElement(DesignerProvider, { state }, node);

describe('designer/components（D4b-1：FcTable / JsonPreview / SignaturePad）', () => {
  // @cost ~2ms
  it('buildLattice：1×2 合并成单行，右格隐藏，slot 记录被占用的格点', () => {
    const lattice = buildLattice({ row: 1, col: 2, layout: [{ top: 0, left: 0, row: 1, col: 2 }] });
    expect(lattice).toHaveLength(1);
    expect(lattice[0]).toHaveLength(2);
    expect(lattice[0][0].colspan).toBe(2);
    expect(lattice[0][1].show).toBe(false);
    expect(lattice[0][0].slot).toEqual(['0:1']);
    expect(lattice[0][0].bottom).toBe(true);
  });

  // @cost ~2ms
  it('buildLattice：越界 layout 被剔除、row/col 截断到边界', () => {
    const rule: any = { row: 2, col: 2, layout: [{ top: 5, left: 5, row: 1, col: 1 }, { top: 0, left: 0, row: 9, col: 9 }] };
    const lattice = buildLattice(rule);
    expect(rule.layout).toHaveLength(1);
    expect(lattice[0][0].rowspan).toBe(2);
    expect(lattice[0][0].colspan).toBe(2);
  });

  // @cost ~1ms
  it('tableColorStyle：border=false 与自定义颜色/宽度', () => {
    expect(tableColorStyle({ border: false })).toEqual({ border: '0 none' });
    expect(tableColorStyle({ borderColor: '#ccc', borderWidth: '2px' })).toEqual({
      borderColor: '#ccc',
      borderWidth: '2px',
    });
  });

  // @cost ~20ms
  it('FcTable：渲染表格并把 fcSlots 内容放进对应单元格', () => {
    const html = renderToStaticMarkup(
      wrap(
        createElement(FcTable, {
          rule: { row: 1, col: 2 },
          fcSlots: {
            '0:0': () => createElement('span', { className: 'cell-a' }, 'A'),
            '0:1': () => createElement('span', { className: 'cell-b' }, 'B'),
          },
        }),
      ),
    );
    expect(html).toContain('_fc-table');
    expect(html).toContain('<table');
    expect(html).toContain('cell-a');
    expect(html).toContain('cell-b');
  });

  // @cost ~20ms
  it('JsonPreview：两个页签 + 编辑器 + 下载入口', () => {
    const state = {
      ...baseState,
      getRule: () => [{ type: 'input', field: 'a' }],
      getOptions: () => ({ form: {} }),
      children: [{ type: 'input', field: 'a' }],
      formOptions: { form: {} },
    };
    const html = renderToStaticMarkup(wrap(createElement(JsonPreview, {}), state));
    expect(html).toContain('_fc-json-preview');
    expect(html).toContain('designer.json');
    expect(html).toContain('designer.form');
    expect(html).toContain('icon-download');
    expect(html).toContain('_fd-struct-editor');
  });

  // @cost ~15ms
  it('SignaturePad：无值时渲染添加按钮，有值时渲染预览图', () => {
    const empty = renderToStaticMarkup(wrap(createElement(SignaturePad, { value: '' })));
    expect(empty).toContain('_fc-signature-btn');
    expect(empty).toContain('icon-edit2');
    const filled = renderToStaticMarkup(
      wrap(createElement(SignaturePad, { value: 'data:image/png;base64,xxx' })),
    );
    expect(filled).toContain('_fc-signature-preview');
    expect(filled).toContain('icon-delete2');
  });

  // @cost ~5ms
  it('注册：FcTable/SignaturePad/JsonPreview 可从 designerForm 取回', () => {
    registerDesignerComponents();
    // addComponent('FcTable', Table, TableView)：designerForm 拿预览件（TableView），viewForm 拿渲染件（Table）
    expect(designerForm.component('FcTable')).toBe(TableView);
    expect(viewForm.component('FcTable')).toBe(FcTable);
    expect(designerForm.component('SignaturePad')).toBe(SignaturePad);
    expect(designerForm.component('JsonPreview')).toBe(JsonPreview);
  });
});
