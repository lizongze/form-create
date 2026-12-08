/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/base/validate.js`（逐行对照，参数类型按 TS 补齐）。
 */
export default function validate({ t }: any) {
    return [
        {
            type: 'Required',
            field: '$required',
            title: t('validate.required')
        },
        {
            type: 'validate',
            field: 'validate',
            title: t('validate.rule'),
            value: []
        },
    ];
}