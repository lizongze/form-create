/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/editor.js`（逐行对照，参数类型按 TS 补齐）。
 */
import { uniqueId } from '../../../utils';
import {localeProps} from '../../utils';

const label = '富文本框';
const name = 'fcEditor';

export default {
    menu: 'main',
    icon: 'icon-editor',
    label,
    name,
    input: true,
    event: ['change'],
    validate: ['string'],
    sqlType: 'text',
    rule({ t }: any) {
        return {
            type: name,
            field: uniqueId(),
            title: t('com.fcEditor.name'),
            info: '',
            $required: false,
            props: {},
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{
            type: 'switch',
            field: 'disabled'
        }]);
    }
};
