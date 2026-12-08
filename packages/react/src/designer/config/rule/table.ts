/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/table.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeProps} from '../../utils';

const label = '表格布局';
const name = 'fcTable';

export default {
    menu: 'layout',
    icon: 'icon-table',
    label,
    name,
    inside: false,
    mask: false,
    rule() {
        return {
            type: name,
            props: {
                rule: {
                    row: 3,
                    col: 4,
                    style: {},
                    class: {},
                    layout: []
                }
            },
            children: []
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            {type: 'switch', field: 'border', value: true},
            {type: 'switch', field: 'mini'},
            {type: 'switch', field: 'formStyle'},
            {type: 'ColorInput', field: 'borderColor'},
            {type: 'input', field: 'borderWidth'},
        ]);
    }
};
