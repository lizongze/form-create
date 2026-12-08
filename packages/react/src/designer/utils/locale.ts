/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/utils/locale.ts`（上游 `locale.js`）。
 *
 * 全局语言上下文：`locale` 是一个 `ref`，`globalUseLocale(locale)` 切换语言并重建 `t`；
 * 模块加载时默认用 `zh-cn`（与上游一致，保证 `t()` 在任何组件之前都可用）。
 */
import { computed, ref } from '../../core/reactivity';

import ZhCn from '../locale/zh-cn';
import { buildLocaleContext } from './index';

let _t: any = null;
const locale = ref<any>(ZhCn);

function t(...args: any[]): any {
  return _t(...args);
}

/** 与上游 `useLocale` 等价：`buildLocaleContext(computed(() => locale.value || ZhCn))` */
export const useLocale = (loc: any) => buildLocaleContext(computed(() => loc.value || ZhCn));

const globalUseLocale = (_locale?: any) => {
  locale.value = _locale || ZhCn;
  const data = useLocale(locale);
  _t = data.t;
  return data;
};

globalUseLocale();

export default globalUseLocale;
export { t, locale };
