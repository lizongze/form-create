/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/style/BoxSpaceInput.vue`。
 *
 * 盒模型间距（margin/padding）：四方向输入 + 锁链（一处改动同步四边）+ 清空。
 * `tidySize` 规则（逐行保留）：只接受 `数字 + px|rem|%|vh|vw|em` 或 `auto`；纯数字补 `px`；
 * 解析不出数字则置空。`tidyValue` 会用 `margin/padding` 简写值补齐四方向。
 */
import { useState } from 'react';

import { useEffect } from 'react';

import { emitFieldValue, fieldValue, useDesignerT } from '../../designerState';

export interface BoxSpaceInputProps {
  value?: Record<string, any>;
  modelValue?: Record<string, any>;
  onChange?: (value: Record<string, any>) => void;
  onUpdateValue?: (value: Record<string, any>) => void;
}

const POSITION = ['Top', 'Right', 'Bottom', 'Left'];
const SIZE_RE = /^(\d*\.?\d+)(px|rem|%|vh|vw|em)$/;

export function tidyBoxSpaceSize(val: any): string {
  const value = val == null ? '' : String(val);
  if (!SIZE_RE.test(value)) {
    if (value === 'auto') {
      return value;
    }
    const number = parseInt(value, 10);
    if (isNaN(number)) {
      return '';
    }
    return number + 'px';
  }
  return value;
}

export function tidyBoxSpaceValue(value: Record<string, any>): Record<string, string> {
  const boxStyle: Record<string, string> = {};
  ['margin', 'padding'].forEach((k) => {
    boxStyle[k] = (value || {})[k] || '';
    POSITION.forEach((p) => {
      boxStyle[k + p] = tidyBoxSpaceSize((value || {})[k + p] || (value || {})[k] || '');
    });
  });
  return boxStyle;
}

export function buildBoxSpaceValue(boxStyle: Record<string, string>): Record<string, string> {
  return Object.keys(boxStyle).reduce((acc: Record<string, string>, key) => {
    if (boxStyle[key] !== '') {
      acc[key] = boxStyle[key];
    }
    return acc;
  }, {});
}

export function BoxSpaceInput(props: BoxSpaceInputProps) {
  const t = useDesignerT();
  const current = fieldValue(props, {});
  const [boxStyle, setBoxStyle] = useState<Record<string, string>>(() => tidyBoxSpaceValue(current));
  const [marginLock, setMarginLock] = useState(false);
  const [paddingLock, setPaddingLock] = useState(false);

  useEffect(() => {
    setBoxStyle(tidyBoxSpaceValue(fieldValue(props, {})));
  }, [JSON.stringify(current)]);

  const emit = (next: Record<string, string>) => {
    setBoxStyle(next);
    emitFieldValue(props, buildBoxSpaceValue(next));
  };

  const setValue = (type: string, key: string, raw: string) => {
    const value = tidyBoxSpaceSize(raw);
    const next = { ...boxStyle };
    if (!type) {
      next[key] = value;
    } else if ((type === 'margin' && marginLock) || (type === 'padding' && paddingLock)) {
      POSITION.forEach((v) => {
        next[type + v] = value;
      });
    } else {
      next[type + key] = value;
    }
    emit(next);
  };

  const change = (key: string, raw: string) => {
    setBoxStyle({ ...boxStyle, [key]: raw });
  };

  const clear = (type: string) => {
    const next = { ...boxStyle };
    POSITION.forEach((v) => {
      next[type + v] = '';
    });
    emit(next);
  };

  const renderInput = (type: string, side: string) => {
    const key = type + side;
    const cls = '_fd-input _fd-' + side.toLowerCase();
    return (
      <input
        key={key}
        className={cls}
        placeholder="        "
        value={boxStyle[key]}
        type="text"
        onChange={(e) => change(key, e.target.value)}
        onBlur={(e) => setValue(type, side, e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            setValue(type, side, (e.target as HTMLInputElement).value);
          }
        }}
      />
    );
  };

  return (
    <div className="_fd-box-space-input">
      <div className="_padding">
        <span className="_padding-title">{t('style.margin')}</span>
        {POSITION.map((side) => renderInput('margin', side))}
        <div className="_fd-help">
          <i
            className={'fc-icon icon-link2' + (marginLock ? ' active' : '')}
            title="lock"
            onClick={() => setMarginLock(!marginLock)}
          />
          <i className="fc-icon icon-delete-circle" title="clear" onClick={() => clear('margin')} />
        </div>
        <div className="_margin">
          <span className="_margin-title">{t('style.padding')}</span>
          <div className="_fd-help">
            <i
              className={'fc-icon icon-link2' + (paddingLock ? ' active' : '')}
              title="lock"
              onClick={() => setPaddingLock(!paddingLock)}
            />
            <i className="fc-icon icon-delete-circle" title="clear" onClick={() => clear('padding')} />
          </div>
          {POSITION.map((side) => renderInput('padding', side))}
          <div className="_box" />
        </div>
      </div>
    </div>
  );
}

BoxSpaceInput.displayName = 'BoxSpaceInput';

export default BoxSpaceInput;
