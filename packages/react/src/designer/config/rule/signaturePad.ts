/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/signaturePad.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {getInjectArg, localeProps} from '../../utils';

const label = '手写签名';
const name = 'signaturePad';

export default {
    menu: 'main',
    icon: 'icon-sign',
    label: label,
    name: name,
    input: true,
    sqlType: 'text',
    mask: true,
    languageKey: ['signaturePadTip', 'signaturePadTitle', 'reset', 'ok'],
    event: ['change', 'remove'],
    rule({ t }: any) {
        return {
            type: name,
            field: uniqueId(),
            title: t('com.signaturePad.name'),
            info: '',
            $required: false,
            props: {},
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            {
                type: 'input',
                field: 'tip',
            },
            {
                type: 'input',
                field: 'padTitle',
            },
            {
                type: 'ColorInput',
                field: 'penColor',
            },
            {
                type: 'switch',
                field: 'disabled',
            },
            {
                type: 'FnInput',
                field: 'beforeRemove',
                warning: t('com.signaturePad.info'),
                props: {
                    body: true,
                    button: true,
                    fnx: true,
                    args: [getInjectArg(t)],
                    name: 'beforeRemove',
                }
            },
        ]);
    },
};

