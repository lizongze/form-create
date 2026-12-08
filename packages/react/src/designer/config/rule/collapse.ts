/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/collapse.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeProps} from '../../utils';

const label = '折叠面板';
const name = 'aCollapse';

export default {
    menu: 'layout',
    icon: 'icon-collapse',
    label,
    name,
    mask: false,
    children: 'aCollapsePanel',
    event: ['change'],
    rule() {
        return {
            type: name,
            props: {
            },
            style: {
                width: '100%',
            },
            children: []
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{
            type: 'switch',
            field: 'accordion'
        }, {
            type: 'switch',
            field: 'bordered',
            value: true,
        }, {
            type: 'switch',
            field: 'ghost',
        },]);
    }
};
