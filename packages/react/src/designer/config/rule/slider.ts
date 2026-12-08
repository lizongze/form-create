/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/slider.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {localeProps} from '../../utils';
import {sliderSqlType} from '../../utils/sqlType';

const label = '滑块';
const name = 'slider';

export default {
    menu: 'main',
    icon: 'icon-slider',
    label,
    name,
    input: true,
    event: ['change'],
    validate: ['number', 'array'],
    sqlType: sliderSqlType,
    rule({ t }: any) {
        return {
            type: name,
            field: uniqueId(),
            title: t('com.slider.name'),
            info: '',
            $required: false,
            props: {},
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{type: 'switch', field: 'disabled'}, {
            type: 'switch',
            field: 'range'
        }, {
            type: 'inputNumber',
            field: 'min',
            props: {min: 0}
        }, {
            type: 'inputNumber',
            field: 'max',
            props: {min: 0},
        }, {
            type: 'inputNumber',
            field: 'step',
            props: {min: 0},
        }, {type: 'switch', field: 'dots'}, {
            type: 'switch',
            field: 'vertical'
        }]);
    }
};
