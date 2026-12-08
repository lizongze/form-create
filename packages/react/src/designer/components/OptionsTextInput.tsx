/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/OptionsTextInput.vue`。
 *
 * "文本"模式的选项编辑：把选项数组 ↔ 多行文本互相转换。
 * - `optionsToText`：按 `label/value/children` 键取文本，`parseSpace` 时按层级缩进；
 * - `textToOptions`：按行缩进还原层级（`parseSpace` 时最多按当前栈深度下沉），空行忽略；
 * - 双向同步用 `syncingFromModel` 标志防止自激。
 *
 * React 差异：`v-model` → `value`/`onChange`；`watch` → `useEffect`（用 JSON 比较避免无谓更新）。
 */
import { useEffect, useRef, useState } from 'react';

import Struct from './Struct';
import { emitFieldValue, fieldValue, useDesignerT } from '../designerState';

export interface OptionsTextInputProps {
  value?: any[];
  modelValue?: any[];
  field?: { label?: string; value?: string; children?: string };
  parseSpace?: boolean;
  placeholder?: string;
  onChange?: (value: any[]) => void;
  onUpdateValue?: (value: any[]) => void;
}

export function OptionsTextInput(props: OptionsTextInputProps) {
  const t = useDesignerT();
  const current = fieldValue(props, []) as any[];
  const labelKey = (props.field && props.field.label) || 'label';
  const valueKey = (props.field && props.field.value) || 'value';
  const childrenKey = (props.field && props.field.children) || 'children';

  const [structValue, setStructValue] = useState('');
  const syncingRef = useRef(false);

  const optionsToText = (options: any[], depth = 0): string => {
    if (!Array.isArray(options) || !options.length) {
      return '';
    }
    const lines: string[] = [];
    options.forEach((item) => {
      const text = item?.[labelKey] ?? item?.[valueKey] ?? '';
      if (text !== '') {
        const level = props.parseSpace ? depth : 0;
        lines.push(`${' '.repeat(level)}${text}`);
      }
      if (Array.isArray(item?.[childrenKey]) && item[childrenKey].length) {
        const childText = optionsToText(item[childrenKey], depth + 1);
        if (childText) {
          lines.push(childText);
        }
      }
    });
    return lines.join('\n');
  };

  const textToOptions = (text: string): any[] => {
    const lines = String(text || '')
      .replace(/\t/g, ' ')
      .split(/\r?\n/)
      .filter((line) => line.trim() !== '');
    const root: any[] = [];
    const stack: any[] = [];

    lines.forEach((line) => {
      const indent = (line.match(/^ */) || [''])[0].length;
      const depth = props.parseSpace ? Math.min(indent, stack.length) : 0;
      const content = line.trim();
      const node: any = {};
      node[labelKey] = content;
      node[valueKey] = content;

      while (stack.length > depth) {
        stack.pop();
      }

      if (depth === 0 || !stack[depth - 1]) {
        root.push(node);
      } else {
        const parent = stack[depth - 1];
        if (!Array.isArray(parent[childrenKey])) {
          parent[childrenKey] = [];
        }
        parent[childrenKey].push(node);
      }

      stack[depth] = node;
      stack.length = depth + 1;
    });

    return root;
  };

  useEffect(() => {
    syncingRef.current = true;
    setStructValue(optionsToText(Array.isArray(current) ? current : []));
    queueMicrotask(() => {
      syncingRef.current = false;
    });
  }, [JSON.stringify(current), props.parseSpace]);

  const onStructInput = (text: string) => {
    setStructValue(text);
    if (syncingRef.current) {
      return;
    }
    emitFieldValue(props, textToOptions(text));
  };

  return (
    <Struct
      value={structValue}
      text
      title={t('struct.editText')}
      defaultValue=""
      placeholder={props.placeholder}
      validate={(val: any) => typeof val === 'string'}
      onChange={onStructInput}
    />
  );
}

OptionsTextInput.displayName = 'OptionsTextInput';

export default OptionsTextInput;
