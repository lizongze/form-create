/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/image.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeProps} from '../../utils';

const label = '图片';
const name = 'aImage';

export default {
    menu: 'aide',
    icon: 'icon-image',
    label,
    name,
    rule() {
        return {
            type: name,
            title: '',
            style: {
                width: '100px',
                height: '100px',
            },
            props: {
                src: 'https://static.form-create.com/example.png',
            }
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            {
                type: 'input',
                field: 'src',
            },
            {
                type: 'switch',
                field: 'preview',
                value: true,
            },
        ]);
    }
};
