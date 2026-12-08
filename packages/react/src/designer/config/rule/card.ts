/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/card.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeOptions, localeProps} from '../../utils';

const label = '卡片';
const name = 'aCard';

export default {
    menu: 'layout',
    icon: 'icon-card',
    label,
    name,
    drag: true,
    inside: false,
    mask: false,
    rule({ t }: any) {
        return {
            type: name,
            props: {
                title: t('com.aCard.props.title')
            },
            style: {
                width: '100%'
            },
            children: []
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [{
            type: 'input',
            field: 'title',
        }, {
            type: 'select',
            field: 'size',
            options: localeOptions(t, [{label: 'default', value: 'default'}, {label: 'small', value: 'small'}])
        }, {
            type: 'select',
            field: 'type',
            options: localeOptions(t, [{label: 'inner', value: 'inner'}, {label: 'default', value: ''}])
        }, {
            type: 'switch',
            field: 'hoverable',
        }]);
    }
};
