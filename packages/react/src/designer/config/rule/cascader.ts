/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/cascader.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {localeProps, makeTreeOptions, makeTreeOptionsRule} from '../../utils/index';
import {cascaderSqlType} from '../../utils/sqlType';

const label = '级联选择器';
const name = 'cascader';

export default {
    menu: 'main',
    icon: 'icon-cascader',
    label,
    name,
    input: true,
    event: ['change', 'dropdownVisibleChange', 'search'],
    validate: ['string', 'number', 'array'],
    sqlType: cascaderSqlType,
    rule({ t }: any) {
        return {
            type: name,
            field: uniqueId(),
            title: t('com.cascader.name'),
            info: '',
            effect: {
                fetch: ''
            },
            $required: false,
            props: {
                options: makeTreeOptions(t('props.option'), {label: 'label', value: 'value'}, 3)
            }
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            makeTreeOptionsRule(t, 'props.options'),
            ...[
                {
                    type: 'switch',
                    field: 'disabled'
                },
                {
                    type: 'switch',
                    field: 'allowClear'
                },
                {
                    type: 'switch',
                    field: 'multiple'
                },
                {
                    type: 'input',
                    field: 'placeholder'
                },
                {
                    type: 'switch',
                    field: 'showSearch'
                },
            ]
        ]);
    }
};
