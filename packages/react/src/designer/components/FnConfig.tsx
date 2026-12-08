/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/FnConfig.vue`。
 *
 * 事件函数列表：左侧按 `eventConfig` 列出所有事件（有函数时显示绿点、说明文案），
 * 右侧用 `FnEditor` 编辑当前事件；确认时把 `{事件名: 函数源码}` 回写。
 *
 * 关键语义（逐行保留）：
 * - 打开时 `loadFN(deepExtend({}, modelValue))` 建列表，关闭时销毁；
 * - 默认函数体是 `[[FORM-CREATE-PREFIX-function name(args){}-FORM-CREATE-SUFFIX]]`；
 * - `parseFN` 只回写有 `fn` 的事件；
 * - `submit` 时若正在编辑则先 `save()`，失败则不提交。
 *
 * React 差异：`$refs.fn.save()` → `FnEditorRef`；`eventStr` 用 ref 保存，避免受控 state 的时序问题。
 */
import { Badge, Button, Layout, Modal } from 'antd';
import { useRef, useState } from 'react';

import FnEditor, { FN_PREFIX, FN_SUFFIX } from './FnEditor';
import type { FnEditorRef } from './FnEditor';
import { deepExtend, uniqueId } from '../../utils';
import { emitFieldValue, fieldValue, useDesignerT } from '../designerState';

export interface FnConfigProps {
  value?: Record<string, any>;
  modelValue?: Record<string, any>;
  eventConfig?: Array<{ name: string; info?: string; args?: any[] }>;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
}

const { Sider, Content, Header } = Layout;

export function FnConfig(props: FnConfigProps) {
  const t = useDesignerT();
  const current = fieldValue(props, {}) || {};
  const eventConfig = props.eventConfig || [];
  const [visible, setVisible] = useState(false);
  const [event, setEvent] = useState<Record<string, any>>({});
  const [activeName, setActiveName] = useState<string | null>(null);
  const eventStrRef = useRef<string>('');
  const [eventStr, setEventStr] = useState('');
  const editorRef = useRef<FnEditorRef>(null);

  const eventInfo: Record<string, string | undefined> = {};
  eventConfig.forEach((v) => {
    eventInfo[v.name] = v.info;
  });
  const eventNum = Object.keys(current).filter((k) => current[k]).length;

  const loadFN = (e: Record<string, any>) => {
    const val: Record<string, any> = {};
    eventConfig.forEach((item) => {
      const fn = (e && e[item.name]) || '';
      val[item.name] = { item, fn };
    });
    return val;
  };

  const parseFN = (e: Record<string, any>) => {
    const on: Record<string, any> = {};
    Object.keys(e).forEach((k) => {
      if (e[k] && e[k].fn) {
        on[k] = e[k].fn;
      }
    });
    return on;
  };

  const destroy = () => {
    setActiveName(null);
  };

  const edit = (name: string, data: any) => {
    data.key = uniqueId();
    setActiveName(name);
    const str =
      data.fn ||
      FN_PREFIX + `function ${data.item.name}(${(data.item.args || []).join(', ')}){}` + FN_SUFFIX;
    eventStrRef.current = str;
    setEventStr(str);
  };

  const save = (): boolean => {
    if (editorRef.current && editorRef.current.save()) {
      const name = activeName as string;
      const nextEvent = { ...event, [name]: { ...event[name], fn: eventStrRef.current } };
      setEvent(nextEvent);
      destroy();
      return true;
    }
    return false;
  };

  const submit = () => {
    if (activeName && !save()) {
      return;
    }
    emitFieldValue(props, parseFN(event));
    setVisible(false);
    destroy();
  };

  const open = () => {
    setEvent(loadFN(deepExtend({}, current)));
    setVisible(true);
  };

  const activeData = activeName ? event[activeName] : null;

  return (
    <div className="_fd-fn-list">
      <Badge color="orange" count={eventNum}>
        <Button className="_fd-plain-button" type="primary" size="small" ghost onClick={open}>
          {t('event.title')}
        </Button>
      </Badge>
      <Modal
        className="_fd-fn-list-dialog _fd-config-dialog"
        title={t('event.title')}
        open={visible}
        centered
        mask={{ closable: false }}
        destroyOnHidden
        width="1080px"
        onCancel={() => setVisible(false)}
        footer={
          <div>
            <Button size="middle" onClick={() => setVisible(false)}>
              {t('props.cancel')}
            </Button>
            <Button type="primary" size="middle" onClick={submit}>
              {t('props.ok')}
            </Button>
          </div>
        }
      >
        <Layout className="_fd-fn-list-con" style={{ height: 600 }}>
          <Sider width="300px">
            <Layout className="_fd-fn-list-l">
              <Header className="_fd-fn-list-head" style={{ height: 40 }}>
                <span style={{ color: '#2E73FF' }}>{t('event.list')}</span>
              </Header>
              <Content>
                <div className="_fd-menu">
                  {Object.keys(event).map((name) => (
                    <div
                      className={'_fd-menu-item' + (name === activeName ? ' is-active' : '')}
                      key={name}
                      onClick={(e) => {
                        e.stopPropagation();
                        edit(name, event[name]);
                      }}
                    >
                      <div className="_fd-fn-list-method">
                        <span>
                          function<span>{name}</span>
                        </span>
                        {eventInfo[name] ? <span className="_fd-label">{eventInfo[name]}</span> : null}
                        {event[name].fn ? <span className="_fd-dot" /> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </Content>
            </Layout>
          </Sider>
          <Content>
            <Layout className="_fd-fn-list-r">
              {activeData ? (
                <Header className="_fd-fn-list-head" style={{ height: 40 }}>
                  <Button size="small" onClick={destroy}>
                    {t('props.cancel')}
                  </Button>
                  <Button size="small" type="primary" style={{ marginLeft: 8 }} onClick={() => save()}>
                    {t('props.save')}
                  </Button>
                </Header>
              ) : null}
              {activeData ? (
                <Content>
                  <FnEditor
                    ref={editorRef}
                    value={eventStr}
                    name={activeData.item.name}
                    args={activeData.item.args}
                    onChange={(v: any) => {
                      eventStrRef.current = v;
                      setEventStr(v);
                    }}
                  />
                </Content>
              ) : null}
            </Layout>
          </Content>
        </Layout>
      </Modal>
    </div>
  );
}

FnConfig.displayName = 'FnConfig';

export default FnConfig;
