/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/utils/index.ts`（上游 `index.js`，约 630 行）。
 *
 * 设计器的工具函数集合：规则/配置构造（`makeRequiredRule`/`makeOptionsRule`/`makeTreeOptions`/
 * `makeTitleRule`）、JSON 序列化（`toJSON`/`deepParseFn`）、多语言（`translate`/`localeProps`/
 * `localeOptions`）、规则树（`getRuleTree`/`getRuleDescription`）、以及若干通用工具
 * （`upper`/`deepGet`/`isNull`/`escapeRegExp`/`compareVersion`/`throttle`/`uniqueArray`/`addParentReference`）。
 *
 * React / 本仓适配点：
 * - Vue 的 `ref/computed/unref/isRef` → 核心的 MobX 门面 + 本地 `unref`/`isRef`；
 * - 依赖 antd-vue 的 `message` → antd 6 `message`（见 `./message`）；
 * - `formTemplate*`/`htmlTemplate` 在 Vue 版生成的是 Vue SFC / UMD 页面，这里改为 **React + antd** 的等价模板
 *   （导出代码功能只能导出目标栈的代码，这一处是语义等价而非逐字翻译）。
 */
import { message as antdMessage } from 'antd';

import { copy, hasProperty, is, toCase } from '../../utils';
import { parseFn } from '../../utils/json';
import { computed, ref } from '../../core/reactivity';

export { formTemplate, formTemplateV3, htmlTemplate } from './template';
export { sqlTemplate, sqlAlterTemplate, diffSqlAlter } from './sql';

export function makeRequiredRule() {
  return {
    type: 'Required',
    field: 'formCreate$required',
    title: '是否必填',
  };
}

export function addAutoKeyMap(_cm: any): void {
  // 上游空实现，保留占位
}

export function makeTreeOptions(pre: string, config: any, level: number, data: any[] = []): any[] {
  if (!config.id) {
    config.id = 1;
  }
  level && level--;
  for (let i = 0; i < 3; i++) {
    const item: any = {
      [config.label]: pre + level * 10 + (i + 1),
      [config.value]: '' + config.id++,
    };
    if (level) {
      makeTreeOptions(pre, config, level, (item.children = []));
    }
    data.push(item);
  }
  return data;
}

export function makeOptionsRule(t: any, to: string, label?: string, value?: string, children?: string) {
  const options = [
    { label: t('fetch.optionsType.struct'), value: 2 },
    { label: t('fetch.optionsType.text'), value: 4 },
    { label: t('fetch.optionsType.json'), value: 5 },
    { label: t('fetch.optionsType.fetch'), value: 1 },
  ];
  const field = 'formCreate' + upper(to).replace('.', '>');

  const control = [
    {
      value: 1,
      rule: [
        {
          type: 'FetchConfig',
          field: 'formCreateEffect>fetch',
          props: { to },
        },
      ],
    },
    {
      value: 2,
      rule: [
        {
          type: 'TableOptions',
          field,
          props: {
            column: [
              { label: t('props.key'), key: 'label' },
              { value: true, label: t('props.value'), key: 'value' },
            ],
            keyValue: 'label',
          },
        },
      ],
    },
    {
      value: 4,
      rule: [
        {
          type: 'OptionTextInput',
          field,
          props: {
            placeholder: `选项1\n选项2\n选项3`,
            field: {
              label: label || 'label',
              value: value || 'value',
              children: children || 'children',
            },
          },
        },
      ],
    },
    {
      value: 5,
      rule: [
        {
          type: 'Struct',
          field,
          props: {
            validate(val: any) {
              return Array.isArray(val);
            },
          },
        },
      ],
    },
  ];

  return {
    type: 'select',
    title: t('props.options'),
    field: '_optionType',
    value: 2,
    options,
    wrap: { class: '_fd-form-item-wrap' },
    props: { allowClear: false },
    control,
  };
}

export function makeTreeOptionsRule(t: any, to: string, label?: string, value?: string, children?: string) {
  const options = [
    { label: t('fetch.optionsType.struct'), value: 2 },
    { label: t('fetch.optionsType.text'), value: 4 },
    { label: t('fetch.optionsType.json'), value: 5 },
    { label: t('fetch.optionsType.fetch'), value: 1 },
  ];
  const field = 'formCreate' + upper(to).replace('.', '>');

  const control = [
    {
      value: 1,
      rule: [
        {
          type: 'FetchConfig',
          field: 'formCreateEffect>fetch',
          props: { to },
        },
      ],
    },
    {
      value: 2,
      rule: [
        {
          type: 'TreeOptions',
          field,
          props: {
            columns: { label, value },
            keyValue: label,
          },
        },
      ],
    },
    {
      value: 4,
      rule: [
        {
          type: 'OptionTextInput',
          field,
          props: {
            placeholder: `选项1\n 选项1-1\n  选项1-1-1\n选项2\n 选项2-1\n 选项2-2`,
            parseSpace: true,
            field: {
              label: label || 'label',
              value: value || 'value',
              children: children || 'children',
            },
          },
        },
      ],
    },
    {
      value: 5,
      rule: [
        {
          type: 'Struct',
          field,
          props: {
            validate(val: any) {
              return Array.isArray(val);
            },
          },
        },
      ],
    },
  ];

  return {
    type: 'select',
    title: t('props.options'),
    field: '_optionType',
    value: 2,
    options,
    wrap: { class: '_fd-form-item-wrap' },
    props: { allowClear: false },
    control,
  };
}

export function upper(str: string): string {
  return str.replace(str[0], str[0].toLocaleUpperCase());
}

export const toJSON = function (val: any): string {
  const type = /object ([a-zA-Z]*)/.exec(Object.prototype.toString.call(val));
  if (type && (_toJSON as any)[type[1].toLowerCase()]) {
    return (_toJSON as any)[type[1].toLowerCase()](val);
  } else {
    return val;
  }
} as any;

const _toJSON: Record<string, (val: any) => string> = {
  object(val: any) {
    const json: string[] = [];
    for (const i in val) {
      if (!hasProperty(val, i)) continue;
      json.push(toJSON(i) + ': ' + (val[i] != null ? toJSON(val[i]) : 'null'));
    }
    return '{\n ' + json.join(',\n ') + '\n}';
  },
  function(val: any) {
    val = '' + val;
    const exec = /^ *([\w]+) *\(/.exec(val);
    if (exec && exec[1] !== 'function') {
      return 'function ' + val;
    }
    return val;
  },
  array(val: any[]) {
    const json: string[] = [];
    for (let i = 0; i < val.length; i++) json[i] = val[i] != null ? toJSON(val[i]) : 'null';
    return '[' + json.join(', ') + ']';
  },
  string(val: string) {
    const tmp = val.split('');
    for (let i = 0; i < tmp.length; i++) {
      const c = tmp[i];
      if (c >= ' ') {
        if (c === '\\') tmp[i] = '\\\\';
        else if (c === '"') tmp[i] = '\\"';
      } else if (c === '\n') tmp[i] = '\\n';
      else if (c === '\r') tmp[i] = '\\r';
      else if (c === '\t') tmp[i] = '\\t';
      else if (c === '\b') tmp[i] = '\\b';
      else if (c === '\f') tmp[i] = '\\f';
      else {
        const code = c.charCodeAt(0);
        tmp[i] = '\\u00' + (code > 15 ? 1 : 0) + (code % 16);
      }
    }
    return '"' + tmp.join('') + '"';
  },
};

export const deepParseFn = function (target: any): any {
  if (target && typeof target === 'object') {
    for (const key in target) {
      if (Object.prototype.hasOwnProperty.call(target, key)) {
        const data = target[key];
        if (Array.isArray(data) || is.Object(data)) {
          deepParseFn(data);
        }
        if (is.String(data)) {
          target[key] = parseFn(data);
        }
      }
    }
  }
  return target;
};

export function deepGet(object: any, path?: string, defaultValue?: any): any {
  const split = (path || '').split('.');

  let index = 0;
  const length = split.length;

  while (object != null && index < length) {
    object = object[split[index++]];
  }
  return index && index === length ? (object !== undefined ? object : defaultValue) : defaultValue;
}

export const isRef = (val: any): boolean => !!(val && val.__v_isRef);
export const unref = (val: any): any => (isRef(val) ? val.value : val);

export const buildTranslator =
  (locale: any) =>
  (path: string, option?: any): any =>
    translate(path, option, unref(locale));

export const translate = (path: string, option: any, locale: any): any => {
  const val = deepGet(locale, path, '');
  if (typeof val === 'object') {
    return val;
  }
  return String(val).replace(/\{(\w+)\}/g, (_: string, key: string) => `${option?.[key] ?? `{${key}}`}`);
};

export const buildLocaleContext = (locale: any) => {
  const lang = computed(() => unref(locale).name);
  const name = computed(() => upper(toCase(lang.value || '')));
  const localeRef = isRef(locale) ? locale : ref(locale);
  return {
    lang,
    name,
    locale: localeRef,
    t: buildTranslator(locale),
  };
};

export const localeOptions = (t: any, options: any[], prefix?: string): any[] => {
  return options.map((opt) => {
    opt.label = t((prefix || 'props') + '.' + opt.label || opt.value) || opt.label;
    return opt;
  });
};

export const localeProps = (t: any, prefix: string, rules: any[]): any[] => {
  return rules.map((rule) => {
    if (rule.field === 'formCreate$required') {
      rule.title = t('validate.required') || rule.title;
    } else if (rule.field && rule.field !== '_optionType') {
      rule.title = t('com.' + prefix + '.' + rule.field) || rule.title;
    }
    if (rule.type === 'template' && is.trueArray(rule.children)) {
      rule.children = localeProps(t, prefix, rule.children);
    }
    return rule;
  });
};

export const getRuleTree = (children: any[] | undefined): any[] => {
  const tree: any[] = [];
  children &&
    children.forEach((rule: any) => {
      if (rule._fc_drag_tag) {
        const item: any = {
          id: rule.__fc__.id,
          rule,
          children: getRuleTree(rule.children),
        };
        if (!item.children.length) {
          delete item.children;
        }
        tree.push(item);
      } else {
        tree.push(...getRuleTree(rule.children));
      }
    });
  return tree;
};

export const getFormRuleDescription = (tree: any[]): any[] => {
  const getTree = (children: any[] | undefined): any[] => {
    const result: any[] = [];
    children &&
      children.forEach((rule: any) => {
        if (rule.field) {
          rule.children = getTree(rule.children || []);
          if (!rule.children.length) {
            delete rule.children;
          }
          result.push(rule);
        } else {
          result.push(...getTree(rule.children || []));
        }
      });
    return result;
  };
  return getTree(tree);
};

export const getRuleDescription = (children: any[] | undefined): any[] => {
  const getTree = (children: any[] | undefined): any[] => {
    const tree: any[] = [];
    children &&
      children.forEach((rule: any) => {
        if (typeof rule !== 'object') {
          return;
        }
        if (rule._fc_drag_tag) {
          const item: any = {
            _fc_id: rule._fc_id,
            type: rule.type,
            field: rule.field,
            title: rule.title,
            name: rule.name,
            slot: rule.slot,
            props: { ...(rule.props || {}) },
            options: copy(rule.options),
            children: getTree(rule.children || []),
          };
          if (rule.children && typeof rule.children[0] === 'string') {
            item.content = rule.children[0];
          }
          if (!item.children.length) {
            delete item.children;
          }
          tree.push(item);
        } else {
          tree.push(...getTree(rule.children));
        }
      });
    return tree;
  };
  return getTree(children);
};

export function getInjectArg(t: any) {
  return {
    name: '$inject',
    info: `${t('event.injectDesc')} <a href="https://view.form-create.com/inject" target="_blank">${t('form.document')}</a>`,
  };
}

export const injectFnPlaceholder = `// $inject 参数说明
// api    表单 API 实例
// self   当前组件的生成规则
// args   事件的原始参数数组

// 示例
const value = $inject.args[0];
const api = $inject.api;`;

export function isElementInside(x: number, y: number, element: Element): boolean {
  const rect = element.getBoundingClientRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

export function isNull(v: any): boolean {
  return ['', null, undefined].indexOf(v) !== -1;
}

export function escapeRegExp(str: string): string {
  return str.replace(/[\ .*+?^${}()|[\]\\]/g, '\\$&');
}

export function compareVersion(v1: string, v2: string): number {
  const a1 = v1.split('.');
  const a2 = v2.split('.');
  const minLength = Math.min(a1.length, a2.length);

  for (let i = 0; i < minLength; i++) {
    const diff = parseInt(a1[i], 10) - parseInt(a2[i], 10);
    if (diff > 0) {
      return 1;
    } else if (diff < 0) {
      return -1;
    }
  }

  return a1.length === a2.length ? 0 : a1.length < a2.length ? -1 : 1;
}

export function copyTextToClipboard(text: string): void {
  const textArea = document.createElement('textarea');

  textArea.style.position = 'fixed';
  textArea.style.top = '0';
  textArea.style.left = '-9999px';

  textArea.value = text;

  document.body.appendChild(textArea);

  textArea.focus();
  textArea.select();

  try {
    document.execCommand('copy');
  } catch (err) {
    console.log('Oops, unable to copy');
  }

  antdMessage.success('已复制!');

  document.body.removeChild(textArea);
}

export function uniqueArray<T>(arr: T[]): T[] {
  return arr.filter((item, index) => arr.indexOf(item) === index);
}

export function throttle(func: any, delay: number, options: any = {}): any {
  const { leading = false, trailing = true } = options;
  let timeout: any;
  let previous = 0;
  let result: any;
  let lastArgs: any;
  let lastContext: any;

  const throttled = function (this: any, ...args: any[]) {
    const now = Date.now();
    lastArgs = args;
    lastContext = this;

    if (!previous && !leading) {
      previous = now;
    }

    const remaining = delay - (now - previous);

    if (remaining <= 0 || remaining > delay) {
      if (timeout) {
        clearTimeout(timeout);
        timeout = null;
      }
      previous = now;
      result = func.apply(lastContext, lastArgs);
    } else if (!timeout && trailing) {
      timeout = setTimeout(() => {
        previous = leading ? 0 : Date.now();
        timeout = null;
        result = func.apply(lastContext, lastArgs);
      }, remaining);
    }

    return result;
  };

  throttled.cancel = function () {
    clearTimeout(timeout);
    previous = 0;
    timeout = null;
    lastArgs = null;
    lastContext = null;
  };

  return throttled;
}

export function addParentReference(nodes: any[], parent: any = null): any[] {
  nodes.forEach((node) => {
    Object.defineProperty(node, '$parent', {
      value: parent,
      enumerable: false,
      writable: true,
      configurable: true,
    });

    if (node.children && Array.isArray(node.children)) {
      addParentReference(node.children, node);
    }
  });
  return nodes;
}

export const makeTitleRule = () => {
  return [
    {
      type: 'switch',
      field: 'formCreateNative',
      props: {
        checkedValue: false,
        unCheckedValue: true,
      },
      control: [{ value: false, rule: ['formCreateTitle'] }],
    },
    {
      type: 'input',
      field: 'formCreateTitle',
    },
  ];
};