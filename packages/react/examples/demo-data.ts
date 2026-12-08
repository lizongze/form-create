/**
 * dev 示例用的表单规则/配置。
 *
 * 与业务侧一致：`conf` 是 option JSON，`fields` 是规则数组。这里直接用对象，
 * `FormRuntime` 同时支持对象与后端存储的字符串形态。
 */
export const demoOption: Record<string, any> = {
  form: {
    labelCol: { style: { width: '110px' } },
  },
  submitBtn: {
    show: true,
    innerText: '提交',
  },
  resetBtn: {
    show: false,
  },
};

export const demoRules: any[] = [
  {
    type: 'input',
    field: 'projectName',
    title: '项目名称',
    value: '',
    props: { placeholder: '请输入项目名称' },
    validate: [{ required: true, message: '请输入项目名称' }],
  },
  {
    type: 'select',
    field: 'purchaseType',
    title: '采购类型',
    value: 'office',
    options: [
      { label: '办公用品', value: 'office' },
      { label: '服务器', value: 'server' },
      { label: '技术服务', value: 'service' },
    ],
    props: { allowClear: true },
  },
  {
    type: 'inputNumber',
    field: 'budget',
    title: '预算金额',
    value: 10000,
    props: { min: 0, suffix: '元', style: { width: '100%' } },
  },
  {
    type: 'datePicker',
    field: 'expectDate',
    title: '期望到货日期',
    value: '',
    props: { style: { width: '100%' } },
  },
  {
    type: 'radio',
    field: 'urgent',
    title: '紧急程度',
    value: 'normal',
    options: [
      { label: '普通', value: 'normal' },
      { label: '加急', value: 'urgent' },
    ],
  },
  {
    type: 'textarea',
    field: 'remark',
    title: '备注',
    value: '',
    props: { rows: 3, placeholder: '补充说明' },
  },
];
