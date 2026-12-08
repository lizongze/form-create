/**
 * 移植自 `form-create-designer v3.6.0 packages/ant-design-vue/src/config/rule/space.js`（逐行对照，参数类型按 TS 补齐）。
 */
const label = '间距';
const name = 'space';

export default {
    menu: 'layout',
    icon: 'icon-space',
    label,
    name,
    rule() {
        return {
            type: 'div',
            wrap: {
                show: false
            },
            native: true,
            style: {
                width: '100%',
                height: '20px',
            },
            children: []
        };
    },
    props() {
        return [];
    }
};
