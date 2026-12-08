/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/tableFormColumn.js`（逐行对照，参数类型按 TS 补齐）。
 */
import {localeProps, localeOptions} from '../../utils';

const name = 'tableFormColumn';

export default {
    icon: 'icon-cell',
    name,
    aide: true,
    drag: true,
    dragBtn: false,
    mask: false,
    style: false,
    rule({ t }: any) {
        return {
            type: name,
            props: {
                label: t('com.tableFormColumn.label'),
                width: 'auto',
            },
            children: [],
        };
    },
    props(_: any, { t }: any) {
        return localeProps(t, name + '.props', [
            {
                type: 'LanguageInput',
                field: 'label',
            },
            {
                type: 'select',
                field: 'align',
                options: localeOptions(t, [
                    {label: 'left', value: 'left'},
                    {label: 'center', value: 'center'},
                    {
                        label: 'right',
                        value: 'right',
                    },
                ]),
            },
            {
                type: 'switch',
                field: 'required',
            },
            {
                type: 'input',
                field: 'width',
            },
            {
                type: 'ColorInput',
                field: 'color',
            },
        ]);
    },
};
