/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/language/LanguageConfig.vue`。
 *
 * 多语言配置表：每行一个 key，列是各语言的文案；支持新增/删除/批量删除/复制 key/行内编辑。
 * 数据源是 `designer.formOptions.language`（`{ [lang]: { [key]: 文案 } }`），编辑时**直接改这个对象**
 * （上游同样直接改 setupState，保证 `getOption()` 能读到最新值）。
 */
import { Button, Input, Table } from 'antd';
import { useRef, useState } from 'react';

import { copyTextToClipboard } from '../utils';
import { useDesigner } from '../designerState';

export interface LanguageConfigProps {
  [key: string]: any;
}

const DEFAULT_LOCALES = [
  { value: 'zh-cn', label: '简体中文' },
  { value: 'en', label: 'English' },
];

export function LanguageConfig(_props: LanguageConfigProps) {
  const designer = useDesigner();
  const t = designer.t;
  const getConfig = designer.getConfig || ((_k: string, def?: any) => def);
  const localeOptions: any[] = getConfig('localeOptions', DEFAULT_LOCALES) || DEFAULT_LOCALES;

  const language = (designer.formOptions && designer.formOptions.language) || {};

  const buildColumn = () => {
    const map: Record<string, any> = {};
    Object.keys(language).forEach((lang) => {
      Object.keys(language[lang] || {}).forEach((key) => {
        if (!map[key]) {
          map[key] = { key };
        }
        map[key][lang] = language[lang][key];
      });
    });
    return Object.values(map);
  };

  const [column, setColumn] = useState<any[]>(() => buildColumn());
  const [selected, setSelected] = useState<any[]>([]);
  const uniRef = useRef(0);

  const randomString = (): string => {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 7; i++) {
      result += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return characters.charAt(uniRef.current++ % 26) + result;
  };

  const ensureLang = (lang: string) => {
    if (!language[lang]) {
      language[lang] = {};
    }
    return language[lang];
  };

  const addColumn = () => {
    setColumn([{ key: randomString(), input: true }, ...column]);
  };

  const saveColumn = (row: any, input?: boolean) => {
    row.input = input || false;
    localeOptions.forEach((item: any) => {
      ensureLang(item.value)[row.key] = row[item.value];
    });
    setColumn([...column]);
  };

  const rmColumn = (idx: number) => {
    const row = column[idx];
    const next = column.filter((_, i) => i !== idx);
    setColumn(next);
    localeOptions.forEach((item: any) => {
      if (language[item.value]) {
        delete language[item.value][row.key];
      }
    });
  };

  const batchRmColumn = () => {
    const next = column.filter((row) => selected.indexOf(row) === -1);
    selected.forEach((item) => {
      localeOptions.forEach((lo: any) => {
        if (language[lo.value]) {
          delete language[lo.value][item.key];
        }
      });
    });
    setColumn(next);
    setSelected([]);
  };

  const columns: any[] = [
    {
      title: 'Key',
      width: '90px',
      dataIndex: 'key',
      render: (value: any) => value,
    },
    ...localeOptions.map((item: any) => ({
      minWidth: '100px',
      title: item.label,
      dataIndex: item.value,
      render: (value: any, record: any, index: number) =>
        record.input ? (
          <Input
            size="small"
            value={record[item.value]}
            onChange={(e) => {
              record[item.value] = e.target.value;
              setColumn([...column]);
            }}
            onBlur={() => saveColumn(record, true)}
          />
        ) : (
          value || '-'
        ),
    })),
    {
      title: t('tableOptions.handle'),
      width: '75px',
      dataIndex: 'handle',
      render: (_: any, record: any, index: number) => (
        <div className="_fd-lc-handle">
          {record.input ? (
            <i className="fc-icon icon-check" onClick={() => saveColumn(record)} />
          ) : (
            <i
              className="fc-icon icon-edit"
              onClick={() => {
                record.input = true;
                setColumn([...column]);
              }}
            />
          )}
          <i className="fc-icon icon-group" onClick={() => copyTextToClipboard(record.key)} />
          <i className="fc-icon icon-delete-circle" onClick={() => rmColumn(index)} />
        </div>
      ),
    },
  ];

  return (
    <div className="_fd-language-config">
      <div className="_fc-l-label">{t('language.name')}</div>
      <div className="_fc-l-info">{t('warning.language')}</div>
      <div className="_fd-lc-header">
        <Button size="small" onClick={addColumn}>
          {t('language.add')}
        </Button>
        <Button size="small" danger disabled={!selected.length} onClick={batchRmColumn}>
          {t('language.batchRemove')}
        </Button>
      </div>
      <div className="_fd-lc-body">
        <Table
          dataSource={column}
          columns={columns}
          size="small"
          pagination={false}
          rowKey="key"
          rowSelection={{
            selectedRowKeys: selected.map((r) => r.key),
            onChange: (_keys, rows) => setSelected(rows),
          }}
          components={{}}
          onRow={() => ({})}
          // bodyCell 等价：用列 render 覆盖
        />
      </div>
    </div>
  );
}

LanguageConfig.displayName = 'LanguageConfig';

export default LanguageConfig;
