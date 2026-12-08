/**
 * 设计器（`form-create-designer` v3.6.0）移植入口 —— D1 阶段只暴露工具层。
 *
 * 后续批次会在这里补：`config/`（43 个物料，D2）、面板组件（D3/D4）、
 * `FcDesigner` 主壳与 Provider（D5）、拖拽（D6）、集成（D7）。
 *
 * 已交付（D1）：
 * - `utils/`：规则构造、JSON 序列化、多语言、规则树、通用工具；
 * - `locale/`：`zh-cn` / `en` 语言包（纯数据，键路径与上游一致）；
 * - `style/`：`index.css` + `icon.css` + `fonts/fc-icons.woff`（上游原样搬运）。
 */
export * from './utils';
export * from './designerState';
export * from './state';
export * from './panels';
export * from './components';
export { default as globalUseLocale, t, locale, useLocale } from './utils/locale';
export { default as viewForm, designerForm } from './utils/form';
export * from './utils/language';
export * from './utils/message';
export * from './utils/template';
export { default as designerRuleList, defaultDrag } from './config';
export { default as designerMenus } from './config/menu';
export { default as baseField } from './config/base/field';
export { default as baseForm } from './config/base/form';
export { default as baseStyle } from './config/base/style';
export { default as baseValidate } from './config/base/validate';
export * from './utils/sqlType';
export { default as ZhCn } from './locale/zh-cn';
export { default as En } from './locale/en';

export { FcDesigner } from './FcDesigner';
export type { FcDesignerProps, FcDesignerRef } from './FcDesigner';
