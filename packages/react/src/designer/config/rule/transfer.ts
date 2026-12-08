/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/transfer.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {localeProps, makeOptionsRule, makeTreeOptions} from '../../utils';

const label = '穿梭框';
const name = 'aTransfer';

export default {
    menu: 'main',
    icon: 'icon-transfer',
    label,
    name,
    input: true,
    event: ['change', 'search', 'selectChange'],
    validate: ['array'],
    sqlType: 'array',
    rule({ t }: any) {
        return {
            type: name,
            field: uniqueId(),
            modelField: 'targetKeys',
            title: t('com.aTransfer.name'),
            info: '',
            $required: false,
            props: {
                render: new Function('item', 'return item.label || item.title'),
                dataSource: makeTreeOptions(t('props.option'), {label: 'label', value: 'key'}, 1)
            }
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            makeOptionsRule(t, 'props.dataSource', 'label', 'key'),
            {type: 'switch', field: 'oneWay'},
            {type: 'switch', field: 'pagination'},
            {type: 'switch', field: 'showSearch'},
            {type: 'switch', field: 'showSelectAll'}, {
                type: 'TableOptions',
                field: 'titles',
                props: {
                    column: [{label: t('props.value'), key: 'value'}],
                    valueType: 'string',
                    max: 2,
                }
            }]);
    }
};
