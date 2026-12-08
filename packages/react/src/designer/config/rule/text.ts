/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/text.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeProps, makeTitleRule} from '../../utils';

const label = '文字';
const name = 'text';

export default {
    menu: 'aide',
    icon: 'icon-span',
    label,
    name,
    rule({ t }: any) {
        return {
            type: 'div',
            title: '',
            style: {
                whiteSpace: 'pre-line',
            },
            children: [t('com.text.name')],
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            {
                type: 'input',
                field: 'formCreateChild',
                props: {
                    type: 'textarea'
                }
            }
        ]);
    }
};
