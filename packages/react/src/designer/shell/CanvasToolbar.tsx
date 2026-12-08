/**
 * 画布工具条（`FcDesigner.vue` 的 `._fc-m-tools`，D5d）。
 *
 * 左：设备切换（pc/pad/mobile）+ 撤销/重做；右：保存（showSaveBtn）、预览、清空、自定义按钮组、
 * 「录入数据」开关。录入数据模式下隐藏设计期按钮，与上游 `v-if="!inputForm.state"` 一致。
 */
import { Button, Dropdown, Popconfirm, Switch } from 'antd';

export interface CanvasToolbarProps {
  designer: any;
  header?: any;
  /** 自定义下拉项：[{label, handle}] */
  handle?: any;
  /** 工具条右侧插槽（保存按钮等） */
  footerHandle?: any;
}

export function CanvasToolbar(props: CanvasToolbarProps) {
  const { designer } = props;
  const state = designer.state;
  const t = state.t;
  const config = (key: string, def?: any) => designer.getConfig(key, def);

  const devices: Array<[string, string]> = [
    ['pc', 'icon-pc'],
    ['pad', 'icon-pad'],
    ['mobile', 'icon-mobile'],
  ];

  const handleItems = Array.isArray(props.handle) ? props.handle : [];
  const handleMenu = handleItems.map((item: any, index: number) => ({
    key: String(index),
    label: item.label,
    onClick: () => designer.triggerHandle(item),
  }));

  return (
    <div className="_fc-m-tools" style={{ height: 40 }}>
      <div className="_fc-m-tools-l">
        {!state.inputForm.state ? (
          <>
            {config('showDevice') !== false ? (
              <>
                <div className="devices">
                  {devices.map(([device, icon]) => (
                    <i
                      key={device}
                      className={'fc-icon ' + icon + (state.device === device ? ' active' : '')}
                      onClick={() => designer.setDevice(device)}
                    />
                  ))}
                </div>
                <div className="line" />
              </>
            ) : null}
            <div>
              <i
                className={
                  'fc-icon icon-pre-step' +
                  (state.operation.list[state.operation.idx - 1] ? '' : ' disabled')
                }
                onClick={() => designer.prevOperationRecord()}
              />
              <i
                className={
                  'fc-icon icon-next-step' +
                  (state.operation.list[state.operation.idx + 1] ? '' : ' disabled')
                }
                onClick={() => designer.nextOperationRecord()}
              />
            </div>
          </>
        ) : null}
      </div>
      <div className="_fc-m-tools-r">
        {!state.inputForm.state ? (
          <>
            {props.footerHandle}
            {config('showSaveBtn', false) ? (
              <Button className="_fd-btn-success" size="small" onClick={() => designer.handleSave()}>
                <i className="fc-icon icon-save" /> {t('props.save')}
              </Button>
            ) : null}
            {config('showPreviewBtn') !== false ? (
              <Button className="_fd-btn-primary" size="small" onClick={() => designer.openPreview()}>
                <i className="fc-icon icon-preview" /> {t('props.preview')}
              </Button>
            ) : null}
            <Popconfirm
              title={t('designer.clearWarn')}
              okText={t('props.clear')}
              cancelText={t('props.cancel')}
              placement="bottom"
              onConfirm={() => designer.clearDragRule()}
            >
              <Button className="_fd-btn-danger" size="small">
                <i className="fc-icon icon-delete" /> {t('props.clear')}
              </Button>
            </Popconfirm>
            {handleMenu.length ? (
              <Dropdown menu={{ items: handleMenu }} trigger={['click']} placement="bottom">
                <Button className="_fd-m-extend" ghost size="small">
                  <i className="fc-icon icon-more" />
                </Button>
              </Dropdown>
            ) : null}
          </>
        ) : null}
        {config('showInputData', true) ? (
          <>
            <div className="line" />
            <div className="_fd-input-btn">
              {state.inputForm && Object.keys(state.inputForm.data || {}).length > 0 ? (
                <i className="fc-icon icon-check" />
              ) : null}
              <span>{t('props.inputData')}：</span>
              <Switch size="small" checked={!!state.inputForm.state} onChange={(v) => designer.openInputData(v)} />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

export default CanvasToolbar;
