/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/EventConfig.vue`。
 *
 * 事件配置：左侧事件列表（内置事件 + 8 个 hook + 自定义事件），右侧用 `FnEditor` 编辑函数体。
 * 关键语义（逐行保留）：
 * - `eventName` 缺省为 `['click']`；`eventInfo` 依次取 `com.<组件>.event.<名>` → `eventInfo.<名>`；
 * - `init()` 把 `activeRule._hook` 的键加上 `hook_` 前缀并入事件列表，值数组逐项展开；
 * - `loadFnStr`：`$FNX:` 去前缀；函数取其 `__json`；`$GLOBAL:` 原样；
 * - `getValue()`：普通事件按名称聚合（单项解包为单值），`hook_` 前缀拆回 `_hook`；返回 `{on, hooks, num}`；
 * - `submit()` 保存后回写 `on`，并把 `hooks` 写回 `activeRule._hook`。
 */
import { Badge, Button, Dropdown, Input, Layout, Modal } from 'antd';
import { useEffect, useRef, useState } from 'react';

import FnEditor from './FnEditor';
import type { FnEditorRef } from './FnEditor';
import { deepCopy, is } from '../../utils';
import { getInjectArg, injectFnPlaceholder } from '../utils';
import { emitFieldValue, fieldValue, useDesigner, useDesignerT } from '../designerState';

export interface EventConfigProps {
  value?: Record<string, any>;
  modelValue?: Record<string, any>;
  componentName?: string;
  eventName?: Array<string | { name: string; info?: string }>;
  onChange?: (value: any) => void;
  onUpdateValue?: (value: any) => void;
}

const HOOK_LIST = [
  'hook_load',
  'hook_mounted',
  'hook_beforeUnmount',
  'hook_deleted',
  'hook_watch',
  'hook_value',
  'hook_hidden',
  'hook_titleClick',
];

const $T = '$FNX:';

const isFNX = (v: any) => is.String(v) && v.indexOf($T) === 0;

export function loadFnStr(v: any): string | undefined {
  if (isFNX(v)) {
    return v.replace($T, '');
  } else if (is.Function(v)) {
    const json = (v as any).__json || '';
    if (!json) {
      return '' + v;
    } else if (isFNX(json)) {
      return json.replace($T, '');
    }
    return json;
  } else if (v && v.indexOf('$GLOBAL:') === 0) {
    return v;
  }
  return undefined;
}

export function EventConfig(props: EventConfigProps) {
  const t = useDesignerT();
  const designer = useDesigner();
  const current = fieldValue(props, {}) || {};
  const activeRule = designer.activeRule;
  const idRef = useRef(0);
  const [visible, setVisible] = useState(false);
  const [event, setEvent] = useState<any[]>([]);
  const [eventNum, setEventNum] = useState(0);
  const [activeId, setActiveId] = useState<string | number | null>(null);
  const [eventStr, setEventStr] = useState('');
  const eventStrRef = useRef('');
  const [cus, setCus] = useState(false);
  const [cusValue, setCusValue] = useState('');
  const editorRef = useRef<FnEditorRef>(null);

  const orgEvent = props.eventName && props.eventName.length ? props.eventName : ['click'];
  const eventList = orgEvent.map((v) => (typeof v === 'object' ? v.name : v));

  const eventInfo: Record<string, string> = {};
  orgEvent.forEach((v) => {
    if (typeof v === 'object') {
      eventInfo[v.name] =
        t('com.' + props.componentName + '.event.' + v.name) || v.info || t('eventInfo.' + v.name) || '';
    } else {
      eventInfo[v] =
        t('com.' + props.componentName + '.event.' + v) || t('eventInfo.' + v) || '';
    }
  });
  HOOK_LIST.forEach((v) => {
    eventInfo[v] = t('eventInfo.' + v) || '';
  });

  const init = () => {
    const hooks = activeRule ? { ...(activeRule._hook || {}) } : {};
    const ons = { ...deepCopy(current || {}) };
    Object.keys(hooks).forEach((k) => {
      ons['hook_' + k] = hooks[k];
    });
    const list: any[] = [];
    Object.keys(ons).forEach((k) => {
      const val = Array.isArray(ons[k]) ? ons[k] : [ons[k]];
      val.forEach((v: any) => {
        const item: any = { name: k, id: idRef.current++ };
        const fn = loadFnStr(v);
        if (fn) {
          item.handle = fn;
        }
        list.push(item);
      });
    });
    setEvent(list);
    setEventNum(list.length);
    setActiveId(null);
  };

  useEffect(() => {
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const getValue = () => {
    const on: Record<string, any> = {};
    const hooks: Record<string, any> = {};
    let num = 0;

    event.forEach((item) => {
      let flag = false;
      if (item.handle) {
        flag = true;
        const handle = item.handle.indexOf('$GLOBAL:') !== 0 ? $T + item.handle : item.handle;
        if (item.name.indexOf('hook_') > -1) {
          hooks[item.name.replace('hook_', '')] = handle;
        } else {
          if (!on[item.name]) {
            on[item.name] = [];
          }
          on[item.name].push(handle);
        }
      }
      if (flag) {
        num++;
      }
    });

    Object.keys(on).forEach((k) => {
      on[k] = on[k].length === 1 ? on[k][0] : on[k];
    });

    return { on, hooks, num };
  };

  const add = (name: string) => {
    const next = [...event, { name, id: idRef.current++ }];
    setEvent(next);
    if (activeId == null) {
      edit(next, next.length - 1);
    }
  };

  const edit = (list: any[], idx: number) => {
    if (activeId === list[idx].id) {
      return;
    }
    const data = list[idx];
    setActiveId(data.id);
    eventStrRef.current = data.handle || '';
    setEventStr(data.handle || '');
  };

  const rm = (idx: number) => {
    const removed = event[idx];
    const next = event.filter((_, i) => i !== idx);
    setEvent(next);
    if (activeId != null && removed && activeId === removed.id) {
      setActiveId(null);
    }
  };

  const save = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (activeId != null) {
        if (editorRef.current && !editorRef.current.save()) {
          resolve(false);
          return;
        }
        const next = event.map((item) =>
          item.id === activeId ? { ...item, handle: eventStrRef.current } : item,
        );
        setEvent(next);
        setActiveId(null);
        resolve(true);
      } else {
        resolve(true);
      }
    });
  };

  const submit = () => {
    save().then((ok) => {
      if (!ok) return;
      const { on, num, hooks } = getValue();
      emitFieldValue(props, on);
      if (activeRule) {
        activeRule._hook = hooks;
      }
      setVisible(false);
      setEventNum(num);
    });
  };

  const addCus = () => {
    const val = cusValue && cusValue.trim();
    if (val) {
      setCus(false);
      setCusValue('');
      add(val);
    }
  };

  const useEventKeys = event.map((item) => item.name);
  const activeData = activeId != null ? event.find((item) => item.id === activeId) : null;

  const createMenuItems: any[] = [
    ...eventList.map((name) => ({
      key: 'evt-' + name,
      disabled: useEventKeys.indexOf(name) > -1,
      label: (
        <div className="_fd-event-item">
          <span>{name}</span>
          {eventInfo[name] ? <span className="_fd-label">{eventInfo[name]}</span> : null}
        </div>
      ),
      onClick: () => add(name),
    })),
    ...HOOK_LIST.map((hook) => ({
      key: 'hook-' + hook,
      disabled: useEventKeys.indexOf(hook) > -1,
      label: (
        <div className="_fd-event-item">
          <span>{hook}</span>
          <span className="_fd-label">{eventInfo[hook]}</span>
        </div>
      ),
      onClick: () => add(hook),
    })),
    {
      key: 'custom',
      label: <div>{t('props.custom')}</div>,
      onClick: () => setCus(true),
    },
  ];

  return (
    <div className="_fd-event">
      <Badge color="orange" count={eventNum}>
        <Button className="_fd-plain-button" type="primary" size="small" ghost onClick={() => setVisible(true)}>
          {t('event.title')}
        </Button>
      </Badge>
      <Modal
        className="_fd-event-dialog _fd-config-dialog"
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
        <Layout className="_fd-event-con" style={{ height: 600 }}>
          <Layout.Sider width="300px">
            <Layout className="_fd-event-l">
              <Layout.Header className="_fd-event-head" style={{ height: 40 }}>
                <Dropdown
                  trigger={['click']}
                  menu={{ items: createMenuItems }}
                >
                  <Button type="link" size="middle">
                    {t('event.create')}
                    <i className="fc-icon icon-down" style={{ fontSize: 14 }} />
                  </Button>
                </Dropdown>
              </Layout.Header>
              <Layout.Content>
                <div className="_fd-menu">
                  {event.map((item, idx) => (
                    <div
                      className={'_fd-menu-item' + (item.id === activeId ? ' is-active' : '')}
                      key={item.id}
                    >
                      <div className="_fd-event-title" onClick={() => edit(event, idx)}>
                        <div className="_fd-event-method">
                          <span>
                            function<span>{item.name}</span>
                          </span>
                          {eventInfo[item.name] ? (
                            <span className="_fd-label">{eventInfo[item.name]}</span>
                          ) : null}
                        </div>
                        <i
                          className="fc-icon icon-delete-circle"
                          onClick={(e) => {
                            e.stopPropagation();
                            rm(idx);
                          }}
                        />
                      </div>
                    </div>
                  ))}
                  {cus ? (
                    <div className="_fd-menu-item" style={{ paddingLeft: 10 }}>
                      <div className="_fd-event-title">
                        <Input
                          value={cusValue}
                          size="middle"
                          placeholder={t('event.placeholder')}
                          onChange={(e) => setCusValue(e.target.value)}
                          onPressEnter={addCus}
                        />
                        <div>
                          <i className="fc-icon icon-add" onClick={addCus} />
                          <i
                            className="fc-icon icon-delete"
                            onClick={() => {
                              setCus(false);
                              setCusValue('');
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </Layout.Content>
            </Layout>
          </Layout.Sider>
          <Layout.Content>
            <Layout className="_fd-event-r">
              {activeData ? (
                <Layout.Header className="_fd-event-head" style={{ height: 40 }}>
                  <div>
                    <a target="_blank" rel="noreferrer" href="https://form-create.com/v3/instance/">
                      {t('form.document')}
                    </a>
                  </div>
                  <div>
                    <Button size="small" onClick={() => setActiveId(null)}>
                      {t('props.cancel')}
                    </Button>
                    <Button size="small" type="primary" style={{ marginLeft: 8 }} onClick={() => save()}>
                      {t('props.save')}
                    </Button>
                  </div>
                </Layout.Header>
              ) : null}
              {activeData ? (
                <Layout.Content>
                  <FnEditor
                    ref={editorRef}
                    value={eventStr}
                    body
                    name={activeData.name}
                    args={[getInjectArg(t)]}
                    placeholder={injectFnPlaceholder}
                    onChange={(v: any) => {
                      eventStrRef.current = v;
                      setEventStr(v);
                    }}
                  />
                </Layout.Content>
              ) : null}
            </Layout>
          </Layout.Content>
        </Layout>
      </Modal>
    </div>
  );
}

EventConfig.displayName = 'EventConfig';

export default EventConfig;
