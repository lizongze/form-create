/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/tabPane.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeProps} from '../../utils';

const label = '选项卡';
const name = 'aTabPane';

export default {
    label,
    name,
    inside: true,
    drag: true,
    dragBtn: false,
    mask: false,
    rule({ t }: any) {
        return {
            type: name,
            props: {
                tab: t('com.aTabPane.name'),
            },
            children: []
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{type: 'input', field: 'tab'}, {
            type: 'switch',
            field: 'disabled'
        }, {type: 'input', field: 'key'}]);
    }
};
