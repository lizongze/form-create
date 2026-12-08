/**
 * 运行时表单挂载入口。
 *
 * 「预览 / 填报 / 单据详情 / FormRuntime」都必须用 **`viewForm`**（预览实例），而不是
 * `designerForm`（画布实例）：后者装了设计态组件，例如「表单项」容器会渲染成
 * `FormItemView`（虚线框 + 「拖拽左侧列表中的组件到此处」），这些是画布专用的。
 *
 * 两个实例的定义见 `designer/utils/form.ts`；`addComponent(id, 运行时组件, 设计态视图)`
 * 会把两者分别注册到 viewForm / designerForm。
 */
import viewForm from '../designer/utils/form';

/** 预览/渲染实例（不要在页面里直接用 designerForm） */
export const runtimeForm = viewForm;

/** 用运行时实例把表单挂到宿主元素（等价于 `viewForm.create`，仅做意图收口） */
export function createRuntimeForm(rule: any[], option: Record<string, any>, extraProps?: Record<string, any>): any {
  return (runtimeForm as any).create(rule, option, extraProps);
}
