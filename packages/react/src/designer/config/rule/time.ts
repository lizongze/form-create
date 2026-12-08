/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/time.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {localeProps} from '../../utils';
import {timePickerSqlType} from '../../utils/sqlType';

const label = '时间';
const name = 'timePicker';

export default {
    menu: 'main',
    icon: 'icon-time',
    label,
    name,
    input: true,
    sqlType: timePickerSqlType,
    event: ['change'],
    rule({ t }: any) {
        return {
            type: name,
            field: uniqueId(),
            title: t('com.timePicker.name'),
            info: '',
            $required: false,
            props: {},
        };
    },
    watch: {
        isRange({ rule }: any) {
            rule.key = uniqueId();
        },
        __format({ value, rule }: any) {
            rule.props.format = value;
            rule.props.valueFormat = value;
        },
    },
    attrs: {
        format({ rule }: any) {
            return rule.props.format || '';
        },
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{
            type: 'switch',
            field: 'disabled'
        }, {
            type: 'switch',
            field: 'allowClear',
            value: true
        }, {
            type: 'select',
            field: '__format',
            options: [
                {
                    label: t('com.' + name + '.HH:mm:ss'),
                    value: 'HH:mm:ss'
                },
                {
                    label: t('com.' + name + '.HH:mm'),
                    value: 'HH:mm'
                }
            ]
        }, {
            type: 'inputNumber',
            field: 'hourStep'
        }, {
            type: 'inputNumber',
            field: 'minuteStep'
        }, {
            type: 'inputNumber',
            field: 'secondStep'
        }, {type: 'switch', field: 'inputReadOnly', value: false}, {
            type: 'input',
            field: 'placeholder'
        }, {
            type: 'switch',
            field: 'bordered',
            value: true,
        }]);
    }
};
