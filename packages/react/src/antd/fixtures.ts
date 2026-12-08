/**
 * R8 集成夹具（按 `doc/technical/表单设计器移植计划.md` §4.2 的已知键手写）。
 *
 * 三份夹具对应计划里的 `simple / linkage`，第三份 `upload` 用来覆盖自定义组件；
 * `system`（DictSelect/DeptSelect/ApiSelect）依赖 D2 的物料移植，等设计器阶段再补。
 *
 * 注意：这里刻意保留 `$required`、`info: ''`、`modelField` 这些源实现会写出的键，
 * 用于验证 I2「只写已知键」与 I3「往返等价」。
 */
export const simpleConf = {
  form: {
    labelWidth: '100px',
  },
  submitBtn: {
    show: false,
  },
  resetBtn: {
    show: false,
  },
};

export const simpleFields: Record<string, any>[] = [
  {
    type: 'input',
    field: 'name',
    title: '姓名',
    info: '',
    $required: true,
    props: { placeholder: '请输入姓名' },
  },
  {
    type: 'inputNumber',
    field: 'age',
    title: '年龄',
    info: '',
    props: { min: 0, max: 150 },
  },
  {
    type: 'select',
    field: 'city',
    title: '城市',
    info: '',
    $required: true,
    options: [
      { label: '北京', value: 'bj' },
      { label: '上海', value: 'sh' },
    ],
  },
];

export const linkageFields: Record<string, any>[] = [
  {
    type: 'radio',
    field: 'kind',
    title: '类型',
    info: '',
    value: 1,
    options: [
      { label: '个人', value: 1 },
      { label: '企业', value: 2 },
    ],
    control: [{ rule: ['company'], condition: '==', value: 2 }],
  },
  {
    type: 'input',
    field: 'company',
    title: '企业名称',
    info: '',
  },
  {
    type: 'datePicker',
    field: 'birthday',
    title: '生日',
    info: '',
  },
];

export const uploadFields: Record<string, any>[] = [
  {
    type: 'upload',
    field: 'avatar',
    title: '头像',
    info: '',
    modelField: 'value',
    props: { limit: 1, listType: 'picture-card' },
  },
];
