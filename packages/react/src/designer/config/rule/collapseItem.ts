/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/collapseItem.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeProps} from '../../utils';
import { uniqueId } from '../../../utils';

const label = '面板';
const name = 'aCollapsePanel';

export default {
    icon: 'icon-cell',
    label,
    name,
    drag: true,
    dragBtn: false,
    inside: true,
    mask: false,
    rule({ t }: any) {
        return {
            type: name,
            props: {
                header: t('com.aCollapsePanel.name'),
                key: uniqueId()
            },
            style: {},
            children: [],
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{
            type: 'input',
            field: 'header',
        }, {
            type: 'input',
            field: 'key',
        }, {
            type: 'switch',
            field: 'disabled'
        }, {
            type: 'switch',
            field: 'showArrow',
            value: true,
        }]);
    }
};
