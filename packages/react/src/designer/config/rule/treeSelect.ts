/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/treeSelect.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {localeProps, makeTreeOptions, makeTreeOptionsRule} from '../../utils/index';
import {treeSelectSqlType} from '../../utils/sqlType';

const label = '树形选择';
const name = 'aTreeSelect';

export default {
    menu: 'main',
    icon: 'icon-tree-select',
    label,
    name,
    input: true,
    event: ['check', 'treeExpand', 'select'],
    validate: ['string', 'number', 'array'],
    sqlType: treeSelectSqlType,
    rule({ t }: any) {
        return {
            type: name,
            field: uniqueId(),
            modelField: 'value',
            title: t('com.aTreeSelect.name'),
            info: '',
            effect: {
                fetch: ''
            },
            $required: false,
            props: {
                treeNodeFilterProp: 'label',
                treeData: makeTreeOptions(t('props.option'), {label: 'label', value: 'value'}, 3),
            },
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            makeTreeOptionsRule(t, 'props.treeData', 'label', 'value'),
            {type: 'switch', field: 'multiple'}, {
                type: 'switch',
                field: 'disabled'
            }, {type: 'switch', field: 'allowClear'}, {
                type: 'switch',
                field: 'showSearch'
            }, {
                type: 'switch',
                field: 'treeCheckable'
            }, {
                type: 'switch',
                field: 'treeDefaultExpandAll',
            }, {
                type: 'switch',
                field: 'treeLine',
            },
            {
                type: 'TableOptions',
                field: 'fieldNames',
                props: {
                    column: [{label: t('props.key'), key: 'label'}, {label: t('props.value'), key: 'value'}],
                    valueType: 'object'
                }
            }]);
    }
};
