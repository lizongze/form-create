/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/html.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeProps, makeTitleRule} from '../../utils';

const label = 'HTML';
const name = 'html';

export default {
    menu: 'aide',
    icon: 'icon-html',
    label,
    name,
    rule() {
        return {
            type: name,
            title: '',
            style: {
                display: 'block',
                width: '100%',
            },
            children: ['<div style="color:blue;">\n' +
            ' html html html html html html html html html\n' +
            '  </div>'],
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            {
                type: 'HtmlEditor',
                field: 'formCreateChild',
            }
        ]);
    }
};
