/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/base/style.js`（逐行对照，参数类型按 TS 补齐）。
 */
export default function field({ t }: any) {
    return [
        {
            type: 'input',
            title: 'ID',
            field: 'id',
        },
        {
            type: 'input',
            title: 'Class',
            field: 'class',
        },
        {
            type: 'StyleConfig',
            field: 'style',
            title: '',
            value: {},
        }
    ];
}
