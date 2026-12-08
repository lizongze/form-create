/**
 * 移植自 `@form-create/ant-design-vue` v3.3.6 `src/core/maker.ts`（上游 `maker.js`，70 行）。
 *
 * 链式构造器：`formCreate.maker.input(...)`、`.selectMultiple(...)`、`.uploadImage(...)` 等。
 * 与上游一致：`creatorFactory(name)` 生成同名构造器，带默认 props 的变体（multiple/tags/range/uploadType）。
 */
import { creatorFactory } from '../core/factory/creator';

const maker: Record<string, any> = {};

function useAlias(m: Record<string, any>) {
  [
    'treeSelect',
    'transfer',
    'mentions',
    'upload',
    'frame',
    'autoComplete',
    'cascader',
    'datePicker',
    'inputNumber',
    'inputPassword',
    'radio',
    'rate',
    'switch',
    'slider',
    'timePicker',
  ].forEach((name) => {
    m[name] = creatorFactory(name);
  });
  m.auto = m.autoComplete;
  m.number = m.inputNumber;
  m.time = m.timePicker;
  m.password = m.inputPassword;
}

function useFrame(m: Record<string, any>) {
  const types: Record<string, [string, number]> = {
    frameInputs: ['input', 0],
    frameFiles: ['file', 0],
    frameImages: ['image', 0],
    frameInputOne: ['input', 1],
    frameFileOne: ['file', 1],
    frameImageOne: ['image', 1],
  };

  Object.keys(types).forEach((key) => {
    m[key] = creatorFactory('frame', (mm: any) =>
      mm.props({ type: types[key][0], maxLength: types[key][1] }),
    );
  });

  m.frameInput = m.frameInputs;
  m.frameFile = m.frameFiles;
  m.frameImage = m.frameImages;
}

function useSlider(m: Record<string, any>) {
  m.sliderRange = creatorFactory('slider', { range: true });
}

function useSelect(m: Record<string, any>) {
  const name = 'select';
  m.selectMultiple = creatorFactory(name, { mode: 'multiple' });
  m.selectTags = creatorFactory(name, { mode: 'tags' });
  m.selectCombobox = creatorFactory(name, { mode: 'combobox' });
}

function useUpload(m: Record<string, any>) {
  const types: Record<string, [string, number]> = {
    image: ['image', 0],
    file: ['file', 0],
    uploadFileOne: ['file', 1],
    uploadImageOne: ['image', 1],
  };

  Object.keys(types).forEach((key) => {
    m[key] = creatorFactory('upload', (mm: any) =>
      mm.props({ uploadType: types[key][0], maxLength: types[key][1] }),
    );
  });

  m.uploadImage = m.image;
  m.uploadFile = m.file;
}

useAlias(maker);
useSlider(maker);
useFrame(maker);
useUpload(maker);
useSelect(maker);

export default maker;
