/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/rate.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {localeProps} from '../../utils';

const label = '评分';
const name = 'rate';

export default {
    menu: 'main',
    icon: 'icon-rate',
    label,
    name,
    input: true,
    event: ['change'],
    validate: ['number'],
    sqlType(rule: any) {
        const max = rule.props?.max ?? 5;
        const scale = 1;
        const integerDigits = Math.max(1, Math.floor(max).toString().length);
        return {type: 'decimal', precision: integerDigits + scale, scale};
    },
    rule({ t }: any) {
        return {
            type: name,
            field: uniqueId(),
            title: t('com.rate.name'),
            info: '',
            $required: false,
            props: {},
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            {type: 'inputNumber', field: 'count', props: {min: 0}}, {
                type: 'switch',
                field: 'disabled'
            }, {type: 'switch', field: 'allowHalf'},
            {type: 'switch', field: 'allowClear', value: true},]);
    }
};
