/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/utils/message.ts`（上游 `message.js`）。
 * antd 6 的 `message` 是命令式 API，签名与 antd-vue 基本一致；上游传的是 `content`，这里用位置参数。
 */
import { message as antdMessage } from 'antd';

const message = (msg: string, type?: string): any => {
  return (antdMessage as any)[type || 'info'](msg);
};

const errorMessage = (msg: string): any => {
  return message(msg, 'error');
};

export default errorMessage;
export { message };
