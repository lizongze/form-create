/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/divider.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeOptions, localeProps} from '../../utils';

const label = '分割线';
const name = 'aDivider';

export default {
    menu: 'aide',
    icon: 'icon-divider',
    label,
    name,
    rule({ t }: any) {
        return {
            type: name,
            props: {},
            children: [t('com.aDivider.name')],
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{
            type: 'select',
            field: 'type',
            options: localeOptions(t, [{label: 'horizontal', value: 'horizontal'}, {
                label: 'vertical',
                value: 'vertical'
            }])
        }, {
            type: 'input',
            field: 'formCreateChild',
        }, {
            type: 'select',
            field: 'orientation',
            options: localeOptions(t, [{label: 'left', value: 'left'}, {label: 'right', value: 'right'}, {
                label: 'center',
                value: 'center'
            }])
        }, {
            type: 'switch',
            field: 'plain',
        }, {
            type: 'switch',
            field: 'dashed',
        }]);
    }
};
