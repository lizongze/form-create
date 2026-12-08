/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/core/provider.ts`（上游 `provider.js`，64 行）。
 *
 * `required` 属性副作用：把 `$required` / `effect.required` 转成一条 `validate` 规则（含文案）。
 * 与上游一致：`required === false` 时清掉属性并清校验态；文案支持 `{{$t.xxx}}`。
 */
import { is } from '../utils';

const required: any = {
  name: 'required',
  load(inject: any, rule: any, api: any) {
    const val = parseVal(inject.getValue());
    let _title: any = undefined;
    if (val.required === false) {
      inject.clearProp();
      api.clearValidateState([rule.field]);
    } else {
      const validate: any = {
        required: true,
        validator(_: any, v: any) {
          updateMessage();
          return new Promise<void>((resolve, reject) => {
            is.empty(v) ? reject(validate.message) : resolve();
          });
        },
        ...val,
      };
      const updateMessage = () => {
        const title = rule.__fc__ && rule.__fc__.refRule.__$title?.value;
        if (_title === title) {
          return;
        }
        _title = title;
        if (!val.message) {
          validate.message =
            api.t('required', { title }) ||
            title + (api.getLocale() === 'en' ? ' is required' : '不能为空');
        } else {
          const match = val.message.match(/^\{\{\s*\$t\.(.+)\s*\}\}$/);
          if (match) {
            validate.message = api.t(match[1], { title });
          }
        }
      };
      updateMessage();
      inject.getProp().validate = [validate];
    }
    api.sync(rule);
  },
  watch(...args: any[]) {
    required.load(...(args as [any, any, any]));
  },
};

function parseVal(val: any): any {
  if (is.Boolean(val)) {
    return { required: val };
  } else if (is.String(val)) {
    return { message: val };
  } else if (is.Undef(val)) {
    return { required: false };
  } else if (is.Function(val)) {
    return { validator: val };
  } else if (!is.Object(val)) {
    return {};
  } else {
    return val;
  }
}

export default required;
