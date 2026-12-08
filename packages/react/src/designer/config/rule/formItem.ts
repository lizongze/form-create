/**
 * 表单项容器（`fcFormItem`）—— 参照 ruoyi-office「容器组件 · 表单项」的交互新增。
 *
 * 行为（与参考实现一致）：
 * - 画布中是一个容器块：显示标签文本 + 子级拖放区，空时提示「拖拽左侧列表中的组件到此处」；
 * - 右栏属性：标签文本、标签的宽度、表单布局（横向/竖向）；
 * - 运行/预览时渲染成 antd `Form.Item`（label + 子级），本身不产生字段值（`input: false`）。
 */
import { localeProps } from '../../utils';

const name = 'fcFormItem';
const label = '表单项';

export default {
  menu: 'layout',
  icon: 'icon-form-item',
  label,
  name,
  input: false,
  inside: false,
  drag: true,
  dragBtn: true,
  mask: false,
  rule({ t }: any) {
    return {
      type: name,
      props: {
        label: t('com.fcFormItem.name') || label,
        layout: 'horizontal',
      },
      children: [],
    };
  },
  props(_: any, { t }: any) {
    return localeProps(t, name + '.props', [
      { type: 'input', field: 'label', title: t('com.fcFormItem.props.label') || '标签文本' },
      { type: 'inputNumber', field: 'labelWidth', title: t('com.fcFormItem.props.labelWidth') || '标签的宽度' },
      {
        type: 'select',
        field: 'layout',
        title: t('com.fcFormItem.props.layout') || '表单布局',
        value: 'horizontal',
        options: [
          { label: t('props.horizontal') || '横向', value: 'horizontal' },
          { label: t('props.vertical') || '竖向', value: 'vertical' },
        ],
      },
    ]);
  },
};
