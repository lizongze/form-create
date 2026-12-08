/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/password.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {localeProps} from '../../utils';

const label = '密码输入框';
const name = 'password';

export default {
    menu: 'main',
    icon: 'icon-password',
    label,
    name,
    input: true,
    event: ['blur', 'focus', 'change', 'pressEnter'],
    validate: ['string'],
    sqlType: 'string',
    rule({ t }: any) {
        return {
            type: 'input',
            field: uniqueId(),
            title: t('com.password.name'),
            info: '',
            $required: false,
            props: {
                type: 'password'
            }
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            {
                type: 'switch',
                field: 'disabled'
            },
            {
                type: 'inputNumber',
                field: 'maxlength',
                props: {min: 0}
            },
            {
                type: 'input',
                field: 'placeholder'
            },
            {
                type: 'switch',
                field: 'allowClear'
            },
            {
                type: 'switch',
                field: 'visibilityToggle'
            },
            {
                type: 'switch',
                field: 'showCount'
            },
            {
                type: 'switch',
                field: 'bordered',
                value: true,
            },
        ]);
    }
};
