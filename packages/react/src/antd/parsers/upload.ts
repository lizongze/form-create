/**
 * `upload` 的类型适配（React 专属，上游把这段藏在 `fcUpload` 组件的 `formCreateParser` 与 antd-vue 的 v-model 里）。
 *
 * 为什么需要：React 的 `Form.Item` 会 `cloneElement` 注入 `value/onChange`，而 antd `Upload` 用的是
 * `fileList`。这里用 Form.Item 的 `getValueProps` / `getValueFromEvent` 做一层映射：
 * - 存储值 = URL 数组（与 form-create 的规则值一致）；
 * - 组件属性 = `fileList`（antd Upload 的受控属性）。
 */
import { toArray } from '../../utils';
import { parseFile, parseUpload, uploadValueOf } from '../components/Upload';

export default {
  name: 'upload',
  modelField: 'value',
  toFormValue(value: any) {
    return toArray(value);
  },
  toValue(formValue: any, ctx: any) {
    return ctx.prop.props.limit === 1 ? formValue[0] || '' : formValue;
  },
  mergeProp(ctx: any) {
    ctx.prop.formItemProps = {
      getValueProps: (value: any) => ({
        fileList: toArray(value).map(parseFile).map(parseUpload),
      }),
      getValueFromEvent: (info: any) => {
        if (!info || !info.fileList) return undefined;
        return uploadValueOf(info.fileList);
      },
    };
  },
};
