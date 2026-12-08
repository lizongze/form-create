/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/factory/parser.js`。
 *
 * `BaseParser` 是所有物料解析器的基类（UI 适配层的 12 个 parser 都用 `setPrototypeOf` 继承它）。
 * 默认实现就是"原样把值/子节点交给渲染层"，各 UI 适配器再覆写 `toFormValue/toValue/render`。
 *
 * 与上游的差异：`render` 里访问 `ctx.$render` 的方式不变，但 `defaultRender` 在 R5 重写为 React 版本。
 */
export interface BaseParserShape {
  init?(ctx: any): void;
  toFormValue?(value: any, ctx: any): any;
  toValue?(formValue: any, ctx: any): any;
  mounted?(ctx: any): void;
  render?(children: any, ctx: any): any;
  preview?(children: any, ctx: any): any;
  mergeProp?(ctx: any): void;
  [key: string]: any;
}

const BaseParser: BaseParserShape = {
  init(_ctx: any) {},

  toFormValue(value: any, _ctx: any) {
    return value;
  },

  toValue(formValue: any, _ctx: any) {
    return formValue;
  },

  mounted(_ctx: any) {},

  render(children: any, ctx: any) {
    if (ctx.$handle.fc.renderDriver && ctx.$handle.fc.renderDriver.defaultRender) {
      return ctx.$handle.fc.renderDriver.defaultRender(ctx, children);
    }
    return ctx.$render.defaultRender(ctx, children);
  },

  preview(children: any, ctx: any) {
    if (ctx.$handle.fc.renderDriver && ctx.$handle.fc.renderDriver.defaultPreview) {
      return ctx.$handle.fc.renderDriver.defaultPreview(ctx, children);
    }
    return this.render!(children, ctx);
  },

  mergeProp(_ctx: any) {},
};

export default BaseParser;
