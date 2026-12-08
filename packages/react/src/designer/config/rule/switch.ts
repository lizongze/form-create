/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/switch.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {localeProps} from '../../utils';
import {switchSqlType} from '../../utils/sqlType';

const label = '开关';
const name = 'switch';

export default {
    menu: 'main',
    icon: 'icon-switch',
    label,
    name,
    input: true,
    sqlType: switchSqlType,
    event: ['change'],
    rule({ t }: any) {
        return {
            type: name,
            field: uniqueId(),
            title: t('com.switch.name'),
            info: '',
            $required: false,
            props: {
                checkedValue: true,
                unCheckedValue: false,
            },
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{
            type: 'switch',
            field: 'disabled'
        }, {type: 'input', field: 'checkedChildren'}, {
            type: 'input',
            field: 'unCheckedChildren'
        }, {type: 'ValueInput', field: 'checkedValue'}, {
            type: 'ValueInput',
            field: 'unCheckedValue'
        }]);
    }
};
