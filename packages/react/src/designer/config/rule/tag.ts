/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/tag.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeProps, makeTitleRule} from '../../utils';

const label = '标签';
const name = 'aTag';

export default {
    menu: 'aide',
    icon: 'icon-tag',
    label,
    name,
    mask: true,
    event: ['click', 'close'],
    rule({ t }: any) {
        return {
            type: name,
            title: '',
            children: [t('com.aTag.name')]
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            {
                type: 'input',
                field: 'formCreateChild'
            }, {
                type: 'ColorInput', field: 'color'
            }, {
                type: 'switch', field: 'closable'
            }, {
                type: 'switch', field: 'bordered', value: true
            }]);
    }
};
