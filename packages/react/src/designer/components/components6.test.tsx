import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import FetchConfig from './FetchConfig';
import LanguageConfig from './LanguageConfig';
import { DesignerProvider } from '../designerState';
import { designerForm } from '../utils/form';
import { registerDesignerComponents } from './index';

const t = (k: string) => k;
const baseState = (extra: any = {}) => ({ t, ...extra });
const wrap = (state: any, node: any) => createElement(DesignerProvider, { state }, node);

describe('designer/components（D3d-2：FetchConfig / LanguageConfig）', () => {
  // @cost ~20ms
  it('FetchConfig：未配置时按钮无点，已配置时显示配置点', () => {
    const empty = renderToStaticMarkup(wrap(baseState(), createElement(FetchConfig, { value: null })));
    expect(empty).toContain('_fd-fetch-config');
    expect(empty).toContain('struct.title');
    expect(empty).not.toContain('ant-badge-dot');
    const configured = renderToStaticMarkup(
      wrap(baseState(), createElement(FetchConfig, { value: { action: '/api/list' } })),
    );
    expect(configured).toContain('ant-badge-dot');
  });

  // @cost ~30ms
  it('LanguageConfig：按 language 数据汇总成行，渲染各语言列与操作列', () => {
    const state = baseState({
      formOptions: {
        language: {
          'zh-cn': { hello: '你好' },
          en: { hello: 'Hello' },
        },
      },
      getConfig: (k: string, def: any) => def,
    });
    const html = renderToStaticMarkup(wrap(state, createElement(LanguageConfig, {})));
    expect(html).toContain('_fd-language-config');
    expect(html).toContain('ant-table');
    expect(html).toContain('hello');
    expect(html).toContain('你好');
    expect(html).toContain('Hello');
    expect(html).toContain('language.add');
  });

  // @cost ~15ms
  it('LanguageConfig：空数据时只有表头与新增按钮', () => {
    const state = baseState({ formOptions: {}, getConfig: (k: string, def: any) => def });
    const html = renderToStaticMarkup(wrap(state, createElement(LanguageConfig, {})));
    expect(html).toContain('language.batchRemove');
    expect(html).not.toContain('icon-delete-circle');
  });

  // @cost ~5ms
  it('注册：FetchConfig/LanguageConfig 可从 designerForm 取回', () => {
    registerDesignerComponents();
    expect(designerForm.component('FetchConfig')).toBe(FetchConfig);
    expect(designerForm.component('LanguageConfig')).toBe(LanguageConfig);
  });
});
