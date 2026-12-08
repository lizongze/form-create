/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/language/LanguageInput.vue`。
 *
 * 文案输入框：
 * - 值形如 `{{$t.key}}` 时显示为"变量"样式（`is-variable`）；`html` 模式下含换行时 `is-break`、点击打开 `HtmlEditor`；
 * - 后缀 `HtmlEditor`（`html` 时）；
 * - `addonAfter` 是语言列表 Popover：列出 `formOptions.language` 里已有的多语言键，点击插入 `{{$t.key}}`；
 *   `showLanguage === false` 时隐藏；点击"齿轮"把 `activeModule` 切到 `language`。
 *
 * React 差异：`v-model:open` → `open` 受控；`$refs.htmlEditor.open()` → `useRef<HtmlEditorRef>`；
 * designer 状态从 `useDesigner()` 取（`getConfig`/`formOptions`/`props.locale`）。
 */
import { Input, Popover } from 'antd';
import { useRef, useState } from 'react';

import HtmlEditor from './HtmlEditor';
import type { HtmlEditorRef } from './HtmlEditor';
import { emitFieldValue, fieldValue, useDesigner } from '../designerState';

export interface LanguageInputProps {
  value?: string;
  modelValue?: string;
  size?: 'small' | 'middle' | 'large';
  placeholder?: string;
  disabled?: boolean;
  html?: boolean;
  onChange?: (value: string) => void;
  onUpdateValue?: (value: string) => void;
  onBlur?: () => void;
  [key: string]: any;
}

const VAR_RE = /^\{\{\s*\$t\.(.+)\s*\}\}$/;

export function LanguageInput(props: LanguageInputProps) {
  const designer = useDesigner();
  const t = designer.t;
  const current = fieldValue(props, '');
  const [popVisible, setPopVisible] = useState(false);
  const htmlEditorRef = useRef<HtmlEditorRef>(null);

  const isVar = VAR_RE.test(current || '');
  const hasBreak = !!props.html && /[\r\n]/.test(current || '');

  const getConfig = designer.getConfig || ((_key: string, def?: any) => def);
  const localeOptions = getConfig('localeOptions', [
    { value: 'zh-cn', label: '简体中文' },
    { value: 'en', label: 'English' },
  ]) || [];
  const locale = (designer.props && designer.props.locale && designer.props.locale.name) || 'zh-cn';
  const localeList: any[] = [];
  localeOptions.forEach((item: any) => {
    if (item.value === locale) {
      localeList.unshift(item);
    } else if (localeList.length < 2) {
      localeList.push(item);
    }
  });
  if (localeList.length > 2) {
    localeList.pop();
  }

  const showLanguage = getConfig('showLanguage');
  const languageMap = (designer.formOptions && designer.formOptions.language) || {};
  const column: Record<string, any> = {};
  Object.keys(languageMap).forEach((lang) => {
    Object.keys(languageMap[lang] || {}).forEach((key) => {
      if (!column[key]) {
        column[key] = { key };
      }
      column[key][lang] = languageMap[lang][key];
    });
  });
  const language = Object.values(column);

  const onInput = (val: string) => {
    emitFieldValue(props, val);
  };

  const clickLang = (key: string) => {
    onInput(`{{$t.${key}}}`);
    setPopVisible(false);
  };

  const openConfig = () => {
    if (designer.activeModule !== undefined) {
      designer.activeModule = 'language';
    }
  };

  const onClick = (e: any) => {
    if (!hasBreak || props.disabled) {
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest('.ant-input-group-addon, ._fd-language-html')) {
      return;
    }
    htmlEditorRef.current && htmlEditorRef.current.open();
  };

  const popoverContent = (
    <div className="_fd-language-list">
      <div className="_fd-language-header">
        <div className="_fd-language-title">
          <div>
            {t('language.select')}
            <i className="fc-icon icon-setting" onClick={openConfig} />
          </div>
        </div>
        <div className="_fd-language-name">
          {localeList.map((item: any) => (
            <div key={item.value}>{item.label}</div>
          ))}
        </div>
      </div>
      {language.map((lang: any) => (
        <div className="_fd-language-item" key={lang.key} onClick={() => clickLang(lang.key)}>
          {localeList.map((item: any) => (
            <div key={item.value}>{lang[item.value] || '-'}</div>
          ))}
        </div>
      ))}
    </div>
  );

  return (
    <Input
      className={[
        '_fd-language-input',
        isVar ? 'is-variable' : '',
        hasBreak ? 'is-break' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      placeholder={props.placeholder}
      disabled={props.disabled}
      readOnly={hasBreak}
      value={current}
      size={props.size || 'small'}
      onChange={(e) => onInput(e.target.value)}
      onClick={onClick}
      onBlur={() => props.onBlur && props.onBlur()}
      suffix={
        <>
          {props.html ? (
            <HtmlEditor
              ref={htmlEditorRef}
              className="_fd-language-html"
              value={current}
              title={t('form.info')}
              onUpdateValue={onInput}
            >
              <i className="fc-icon icon-script" />
            </HtmlEditor>
          ) : null}
          {showLanguage !== false ? (
            <Popover
              open={popVisible}
              onOpenChange={(open) => setPopVisible(open)}
              placement="bottomLeft"
              trigger="click"
              overlayClassName="_fd-language-popover"
              content={popoverContent}
            >
              <i className="fc-icon icon-language" />
            </Popover>
          ) : null}
        </>
      }
    />
  );
}

LanguageInput.displayName = 'LanguageInput';

export default LanguageInput;
