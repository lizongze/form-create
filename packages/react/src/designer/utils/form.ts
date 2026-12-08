/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/utils/form.ts`（上游 `form.js`）。
 *
 * 设计器内部有两个运行时实例：
 * - `viewForm`：预览/渲染用（已装 antd 适配层）；
 * - `designerForm`：设计器画布用（`viewForm.factory()`，可以在其上注册设计器专属组件而不污染预览）。
 */
import antdFormCreate from '../../antd';

const viewForm = antdFormCreate();

const designerForm = viewForm.factory();

export default viewForm;
export { designerForm };
