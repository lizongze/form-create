/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/number.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {localeProps} from '../../utils';
import {inputNumberSqlType} from '../../utils/sqlType';

const label = '计数器';
const name = 'inputNumber';

export default {
    menu: 'main',
    icon: 'icon-number',
    label,
    name,
    input: true,
    event: ['blur', 'focus', 'change', 'pressEnter', 'step'],
    validate: ['number', 'integer', 'float'],
    sqlType: inputNumberSqlType,
    rule({ t }: any) {
        return {
            type: name,
            field: uniqueId(),
            title: t('com.inputNumber.name'),
            info: '',
            $required: false,
            props: {}
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{type: 'switch', field: 'disabled'}, {
            type: 'inputNumber',
            field: 'min'
        }, {
            type: 'inputNumber',
            field: 'max',
        }, {
            type: 'inputNumber',
            title: 'precision',
            field: 'precision',
        }, {type: 'inputNumber', field: 'step', props: {min: 0}}, {
            type: 'switch',
            field: 'controls',
            value: true
        }, {
            type: 'switch',
            field: 'bordered',
            value: true
        }, {type: 'input', field: 'placeholder'}]);
    }
};
