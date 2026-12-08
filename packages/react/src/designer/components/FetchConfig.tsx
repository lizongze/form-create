/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/FetchConfig.vue`。
 *
 * 数据源配置：四个页签 —— 基础配置（action/method/dataType/headers/query/data）、`beforeFetch`、`parse`、`onError`，
 * 以及"测试"预览块。
 * 关键语义（逐行保留）：
 * - 基础配置本身是一张 form-create 表单（`makeRule`），保存前 `api.validate()`；
 * - `save()` 里先校验表单，再对三个 `FnEditor` 调 `save()`，最后 `parseFn` 转换后回写；
 * - `formData.to = props.to || 'options'`；
 * - 预览用设计器画布表单的 `api.fetch(formData)`，记录耗时，失败显示"请求失败"。
 *
 * React 差异：`DragForm` 用 `designerForm.$form()`；`$refs.xxx.save()` → `FnEditorRef`；
 * 页签用 antd 6 `Tabs items`。
 */
import { Badge, Button, Layout, Modal, Tabs, Tag } from 'antd';
import { useEffect, useRef, useState } from 'react';

import FnEditor from './FnEditor';
import type { FnEditorRef } from './FnEditor';
import Warning from './Warning';
import errorMessage from '../utils/message';
import { deepCopy, is } from '../../utils';
import { designerForm } from '../utils/form';
import { emitFieldValue, fieldValue, useDesigner, useDesignerT } from '../designerState';

export interface FetchConfigProps {
  value?: any;
  modelValue?: any;
  to?: string;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
}

const DragForm = designerForm.$form();

function makeRule(t: any): any[] {
  return [
    {
      type: 'input',
      field: 'action',
      title: t('fetch.action'),
      value: '',
      validate: [{ required: true, message: t('fetch.actionRequired'), trigger: 'blur' }],
    },
    {
      type: 'radio',
      field: 'method',
      title: t('fetch.method'),
      value: 'GET',
      options: [
        { label: 'GET', value: 'GET' },
        { label: 'POST', value: 'POST' },
      ],
      $required: true,
    },
    {
      type: 'radio',
      field: 'dataType',
      title: t('fetch.dataType'),
      warning: t('warning.fetchDataType'),
      value: 'json',
      options: [
        { label: 'JSON', value: 'json' },
        { label: 'FormData', value: 'formData' },
      ],
      $required: true,
    },
    {
      type: 'TableOptions',
      field: 'headers',
      title: t('fetch.headers'),
      value: {},
      props: {
        column: [
          { label: t('props.key'), key: 'label' },
          { label: t('props.value'), key: 'value' },
        ],
        valueType: 'object',
        size: 'default',
      },
    },
    {
      type: 'TableOptions',
      field: 'query',
      title: t('fetch.query'),
      warning: t('warning.fetchQuery'),
      value: {},
      props: {
        column: [
          { label: t('props.key'), key: 'label' },
          { label: t('props.value'), key: 'value' },
        ],
        valueType: 'object',
        size: 'default',
      },
    },
    {
      type: 'TableOptions',
      field: 'data',
      title: t('fetch.data'),
      warning: t('warning.fetchData'),
      value: {},
      props: {
        column: [
          { label: t('props.key'), key: 'label' },
          { label: t('props.value'), key: 'value' },
        ],
        valueType: 'object',
        size: 'default',
      },
    },
  ];
}

export function FetchConfig(props: FetchConfigProps) {
  const t = useDesignerT();
  const designer = useDesigner();
  const current = fieldValue(props, {});
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState<any>(() => deepCopy(current || {}));
  const [formData, setFormData] = useState<any>({});
  const [rule, setRule] = useState<any[]>(() => makeRule(t));
  const [parse, setParse] = useState('');
  const [beforeFetch, setBeforeFetch] = useState('');
  const [onError, setOnError] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewResult, setPreviewResult] = useState<any>(null);
  const fapiRef = useRef<any>(null);
  const parseRef = useRef<FnEditorRef>(null);
  const beforeFetchRef = useRef<FnEditorRef>(null);
  const errorRef = useRef<FnEditorRef>(null);

  const configured = !is.empty(current);

  const active = (source: any) => {
    setValue(source);
    setRule(source && source.type === 'static' ? [] : makeRule(t));
    setFormData({ ...(source || {}) });
    setParse(source.parse || '');
    setBeforeFetch(source.beforeFetch || '');
    setOnError(source.onError || '');
    setPreviewResult(null);
  };

  useEffect(() => {
    if (visible) {
      active(deepCopy(current || {}));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const open = () => setVisible(true);

  const save = () => {
    const api = fapiRef.current;
    if (!api) return;
    api
      .validate()
      .then(() => {
        const data = { ...formData };
        const okParse = parseRef.current ? parseRef.current.save() : true;
        const okBefore = beforeFetchRef.current ? beforeFetchRef.current.save() : true;
        const okError = errorRef.current ? errorRef.current.save() : true;
        if (!okParse || !okBefore || !okError) {
          return;
        }
        data.parse = designerForm.parseFn(parse);
        data.beforeFetch = designerForm.parseFn(beforeFetch);
        data.onError = onError;
        data.label = value && value.label;
        data.type = value && value.type;
        data.to = props.to || 'options';
        emitFieldValue(props, data);
        setVisible(false);
      })
      .catch((err: any) => {
        console.error(err);
        const msg = err && err.errorFields && err.errorFields[0] && err.errorFields[0].errors[0];
        errorMessage(msg);
      });
  };

  const previewData = () => {
    const api = fapiRef.current;
    if (!api) return;
    api
      .validate()
      .then(() => {
        setPreviewLoading(true);
        setPreviewResult(null);
        const startTime = Date.now();
        const data: any = { ...formData };
        delete data.beforeFetch;
        delete data.parse;
        delete data.onError;
        if (beforeFetch) {
          data.beforeFetch = designerForm.parseFn(beforeFetch);
        }
        const dragApi = designer.dragForm && designer.dragForm.api;
        const target = dragApi || api;
        target
          .fetch(data)
          .then((response: any) => {
            const endTime = Date.now();
            setPreviewResult({
              success: true,
              time: endTime - startTime,
              data: JSON.stringify(response, null, 2),
            });
            setPreviewLoading(false);
          })
          .catch(() => {
            const endTime = Date.now();
            setPreviewResult({
              success: false,
              time: endTime - startTime,
              data: t('fetch.requestFailed'),
            });
            setPreviewLoading(false);
          });
      })
      .catch(() => undefined);
  };

  const configPane = (
    <div>
      {rule.length ? (
        <DragForm
          rule={rule}
          option={{
            form: { labelWidth: '90px', size: 'default' },
            submitBtn: false,
            resetBtn: false,
          }}
          modelValue={formData}
          onUpdateModelValue={(data: any) => setFormData(data)}
          onReady={(api: any) => {
            fapiRef.current = api;
          }}
        />
      ) : null}
      <div className="_fd-fetch-preview">
        <div className="_fd-fetch-preview-header">
          <span className="_fd-fetch-preview-title">{t('fetch.preview')}</span>
          <Button size="small" type="primary" loading={previewLoading} onClick={previewData}>
            {t('fetch.test')}
          </Button>
        </div>
        <div className="_fd-fetch-preview-content">
          {!previewResult ? (
            <div className="_fd-fetch-preview-empty">{t('fetch.previewEmpty')}</div>
          ) : (
            <div className="_fd-fetch-preview-result">
              <div className="_fd-fetch-preview-status">
                <Tag color={previewResult.success ? 'success' : 'error'}>
                  {previewResult.success ? t('props.success') : t('props.error')}
                </Tag>
                <span className="_fd-fetch-preview-time">{previewResult.time}ms</span>
              </div>
              <div className="_fd-fetch-preview-data">
                <pre>{previewResult.data}</pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="_fd-fetch-config">
      <Badge color="orange" dot={configured}>
        <Button className="_fd-plain-button" type="primary" size="small" ghost onClick={open}>
          {t('struct.title')}
        </Button>
      </Badge>
      <Modal
        className="_fd-fetch-dialog _fd-config-dialog"
        open={visible}
        centered
        mask={{ closable: false }}
        destroyOnHidden
        width="1080px"
        onCancel={() => setVisible(false)}
        title={
          <span>
            {t('fetch.optionsType.fetch')}
            <Warning tooltip={t('warning.fetch')} />
          </span>
        }
        footer={
          <div>
            <Button size="middle" onClick={() => setVisible(false)}>
              {t('props.cancel')}
            </Button>
            <Button type="primary" size="middle" onClick={save}>
              {t('props.ok')}
            </Button>
          </div>
        }
      >
        <Layout className="_fd-fetch-con" style={{ height: 600, background: '#FFFFFF' }}>
          <Tabs
            className="_fc-tabs"
            items={[
              { key: 'first', label: t('fetch.config'), children: configPane },
              {
                key: 'second',
                label: (
                  <span>
                    {t('fetch.beforeFetch')}
                    <Warning tooltip={t('warning.beforeFetch')} />
                  </span>
                ),
                children: (
                  <FnEditor
                    ref={beforeFetchRef}
                    value={beforeFetch}
                    name="beforeFetch"
                    args={['config', 'data']}
                    onChange={(v: any) => setBeforeFetch(v)}
                  />
                ),
              },
              {
                key: 'third',
                label: (
                  <span>
                    {t('fetch.parse')}
                    <Warning tooltip={t('warning.fetchParse')} />
                  </span>
                ),
                children: (
                  <FnEditor
                    ref={parseRef}
                    value={parse}
                    name="parse"
                    args={[{ name: 'res', info: t('fetch.response') }, 'rule', 'api']}
                    onChange={(v: any) => setParse(v)}
                  />
                ),
              },
              {
                key: 'fourth',
                label: t('fetch.onError'),
                children: (
                  <FnEditor
                    ref={errorRef}
                    value={onError}
                    name="onError"
                    args={['e']}
                    onChange={(v: any) => setOnError(v)}
                  />
                ),
              },
            ]}
          />
        </Layout>
      </Modal>
    </div>
  );
}

FetchConfig.displayName = 'FetchConfig';

export default FetchConfig;
