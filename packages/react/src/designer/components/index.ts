/**
 * 设计器面板组件入口（D3 起逐步补全）。
 *
 * 同时负责把组件注册进两个运行时实例（与上游 `src/index.js` 的注册段对应）：
 * - `designerForm`：属性面板、画布拖拽用的表单实例；
 * - `viewForm`：预览/渲染用实例（`addComponent` 会同时注册到两边）。
 */
import './panels.css';

import viewForm, { designerForm } from '../utils/form';

import Warning from './Warning';
import FormLabel from './FormLabel';
import FcTitle from './FcTitle';
import DesignerRow from './Row';
import ValueInput from './ValueInput';
import HtmlEditor from './HtmlEditor';
import LanguageInput from './LanguageInput';
import Required from './Required';
import FieldInput from './FieldInput';
import TypeSelect from './TypeSelect';
import Struct from './Struct';
import StructEditor from './StructEditor';
import TableOptions from './TableOptions';
import TreeOptions from './TreeOptions';
import PropsInput from './PropsInput';
import OptionsTextInput from './OptionsTextInput';
import FnEditor from './FnEditor';
import FnInput from './FnInput';
import FnConfig from './FnConfig';
import Validate from './Validate';
import FetchConfig from './FetchConfig';
import LanguageConfig from './LanguageConfig';
import EventConfig from './EventConfig';
import ColorInput from './style/ColorInput';
import ConfigItem from './style/ConfigItem';
import SizeInput from './style/SizeInput';
import BackgroundInput from './style/BackgroundInput';
import BorderInput from './style/BorderInput';
import BoxSizeInput from './style/BoxSizeInput';
import BoxSpaceInput from './style/BoxSpaceInput';
import FontInput from './style/FontInput';
import PositionInput from './style/PositionInput';
import RadiusInput from './style/RadiusInput';
import ShadowInput from './style/ShadowInput';
import ShadowContent from './style/ShadowContent';
import StyleConfig from './style/StyleConfig';
import FcTable from './table/Table';
import TableView from './table/TableView';
import StructTree from './tree/StructTree';
import FormItemView from './FormItemView';
import FcFormItem from '../../antd/components/FormItem';
import FcTree from './tree/FcTree';
import JsonPreview from './JsonPreview';
import SignaturePad from './SignaturePad';
import TableForm from './tableForm/TableForm';
import TableFormView from './tableForm/TableFormView';
import TableFormColumnView from './tableForm/TableFormColumnView';
import DragTool from './drag/DragTool';
import DragBox from './drag/DragBox';

export {
  Warning,
  FormLabel,
  FcTitle,
  DesignerRow,
  ValueInput,
  HtmlEditor,
  LanguageInput,
  Required,
  FieldInput,
  TypeSelect,
  Struct,
  StructEditor,
  TableOptions,
  TreeOptions,
  PropsInput,
  OptionsTextInput,
  FnEditor,
  FnInput,
  FnConfig,
  Validate,
  FetchConfig,
  LanguageConfig,
  EventConfig,
  ColorInput,
  ConfigItem,
  SizeInput,
  BackgroundInput,
  BorderInput,
  BoxSizeInput,
  BoxSpaceInput,
  FontInput,
  PositionInput,
  RadiusInput,
  ShadowInput,
  ShadowContent,
  StyleConfig,
  FcTable,
  JsonPreview,
  SignaturePad,
  TableForm,
  TableFormView,
  TableFormColumnView,
  DragTool,
  DragBox,
};

/** 与上游 `addComponent(id, component, previewComponent)` 对应 */
export function addComponent(id: string, component: any, previewComponent?: any): void {
  designerForm.component(id, previewComponent || component);
  viewForm.component(id, component);
}

/**
 * 注册当前批次已移植的面板组件。
 * 幂等：重复调用只会覆盖同名注册（核心 `component()` 本身就是覆盖语义）。
 */
export function registerDesignerComponents(): void {
  designerForm.component('Warning', Warning);
  designerForm.component('FormLabel', FormLabel);
  designerForm.component('FcRow', DesignerRow);
  designerForm.component('ValueInput', ValueInput);
  designerForm.component('HtmlEditor', HtmlEditor);
  designerForm.component('LanguageInput', LanguageInput);
  designerForm.component('Required', Required);
  designerForm.component('FieldInput', FieldInput);
  designerForm.component('TypeSelect', TypeSelect);
  designerForm.component('Struct', Struct);
  designerForm.component('StructEditor', StructEditor);
  designerForm.component('TableOptions', TableOptions);
  designerForm.component('TreeOptions', TreeOptions);
  designerForm.component('PropsInput', PropsInput);
  designerForm.component('OptionTextInput', OptionsTextInput);
  designerForm.component('FnEditor', FnEditor);
  designerForm.component('FnInput', FnInput);
  designerForm.component('FnConfig', FnConfig);
  designerForm.component('Validate', Validate);
  designerForm.component('FetchConfig', FetchConfig);
  designerForm.component('LanguageConfig', LanguageConfig);
  designerForm.component('EventConfig', EventConfig);
  designerForm.component('ColorInput', ColorInput);
  designerForm.component('ConfigItem', ConfigItem);
  designerForm.component('SizeInput', SizeInput);
  designerForm.component('BackgroundInput', BackgroundInput);
  designerForm.component('BorderInput', BorderInput);
  designerForm.component('BoxSizeInput', BoxSizeInput);
  designerForm.component('BoxSpaceInput', BoxSpaceInput);
  designerForm.component('FontInput', FontInput);
  designerForm.component('PositionInput', PositionInput);
  designerForm.component('RadiusInput', RadiusInput);
  designerForm.component('ShadowInput', ShadowInput);
  designerForm.component('ShadowContent', ShadowContent);
  designerForm.component('StyleConfig', StyleConfig);
  designerForm.component('JsonPreview', JsonPreview);
  addComponent('FcTable', FcTable, TableView);
  addComponent('fcFormItem', FcFormItem, FormItemView);
  addComponent('SignaturePad', SignaturePad);
  addComponent('TableForm', TableForm, TableFormView);
  designerForm.component('TableFormColumn', TableFormColumnView);
  designerForm.component('DragTool', DragTool);
  designerForm.component('DragBox', DragBox);
  designerForm.component('StructTree', StructTree);
  designerForm.component('FcTree', FcTree);
  addComponent('FcTitle', FcTitle);
}

registerDesignerComponents();
