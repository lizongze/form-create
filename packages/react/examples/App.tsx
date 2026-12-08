import { Button, Divider, Segmented, Space, Tag } from 'antd';
import { useRef, useState } from 'react';

import { FcDesigner, FormRuntime } from '../src';
import type { FcDesignerRef } from '../src';
import { demoOption, demoRules } from './demo-data';
import './demo.css';

type View = 'runtime' | 'designer';

export default function App() {
  const [view, setView] = useState<View>('runtime');

  return (
    <div className="demo-root">
      <header className="demo-head">
        <div>
          <div className="demo-title">@form-create/react</div>
          <div className="demo-sub">React 18 + antd 6 移植版 · 开发示例</div>
        </div>
        <Segmented
          value={view}
          onChange={(value) => setView(value as View)}
          options={[
            { label: '运行时渲染', value: 'runtime' },
            { label: '表单设计器', value: 'designer' },
          ]}
        />
      </header>
      {view === 'runtime' ? <RuntimeDemo /> : <DesignerDemo />}
    </div>
  );
}

function RuntimeDemo() {
  const [value, setValue] = useState<Record<string, any>>({
    projectName: '办公楼网络改造',
    purchaseType: 'server',
    budget: 128000,
    urgent: 'urgent',
  });

  return (
    <div className="demo-grid">
      <section className="demo-card">
        <div className="demo-card-title">
          FormRuntime <Tag color="blue">conf + fields</Tag>
        </div>
        <FormRuntime
          conf={demoOption}
          fields={demoRules}
          value={value}
          onChange={(_field: string, _value: any, _rule: any, api: any) => {
            if (api?.formData) setValue(api.formData());
          }}
        />
      </section>
      <aside className="demo-card demo-side">
        <div className="demo-card-title">当前表单数据</div>
        <pre className="demo-json">{JSON.stringify(value, null, 2)}</pre>
        <Divider />
        <p className="demo-hint">
          修改左侧字段，右侧数据实时同步（<code>change</code> 事件 + <code>api.formData()</code>）。
        </p>
      </aside>
    </div>
  );
}

function DesignerDemo() {
  const ref = useRef<FcDesignerRef>(null);
  const [json, setJson] = useState('');
  const [optionJson, setOptionJson] = useState('');

  function read() {
    setJson(ref.current?.getJson() || '[]');
    setOptionJson(JSON.stringify(ref.current?.getOption() || {}, null, 2));
  }

  function clear() {
    ref.current?.setRule([]);
    setJson('');
    setOptionJson('');
  }

  return (
    <div className="demo-designer">
      <div className="demo-toolbar">
        <Space wrap>
          <Button onClick={() => ref.current?.setRule(demoRules)}>载入示例规则</Button>
          <Button type="primary" onClick={read}>
            读取规则 / 选项
          </Button>
          <Button onClick={() => ref.current?.openPreview()}>预览</Button>
          <Button onClick={() => ref.current?.undo()}>撤销</Button>
          <Button onClick={() => ref.current?.redo()}>重做</Button>
          <Button danger onClick={clear}>
            清空
          </Button>
        </Space>
      </div>
      <div className="demo-canvas">
        <FcDesigner ref={ref} height="100%" />
      </div>
      {(json || optionJson) && (
        <div className="demo-output">
          {json && (
            <div>
              <div className="demo-card-title">规则 JSON（getJson）</div>
              <pre className="demo-json">{json}</pre>
            </div>
          )}
          {optionJson && (
            <div>
              <div className="demo-card-title">选项 JSON（getOption）</div>
              <pre className="demo-json">{optionJson}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
