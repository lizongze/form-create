/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/tabs.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeOptions, localeProps} from '../../utils';

const label = '标签页';
const name = 'aTabs';

export default {
    menu: 'layout',
    icon: 'icon-tab',
    label,
    name,
    mask: false,
    event: ['change', 'tabClick', 'edit'],
    children: 'aTabPane',
    rule() {
        return {
            type: name,
            style: {width: '100%'},
            props: {
            },
            children: []
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{
            type: 'select',
            field: 'type',
            options: [{
                label: 'card',
                value: 'card'
            }, {label: 'line', value: 'line'}, {label: 'editable-card', value: 'editable-card'}]
        }, {
            type: 'select',
            field: 'tabPosition',
            options: localeOptions(t, [{label: 'top', value: 'top'}, {
                label: 'bottom',
                value: 'bottom'
            }, {label: 'right', value: 'right'}, {
                label: 'left',
                value: 'left'
            }])
        }, {type: 'switch', field: 'centered'}]);
    }
};
