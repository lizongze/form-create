/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/utils/template.ts`（上游 `template.js`）。
 *
 * 上游生成的是 **Vue SFC / Vue UMD 页面**（`<form-create v-model=...>`）。本移植的目标栈是 React + antd，
 * 因此这里生成 **React 组件代码**：结构等价（同样的 `parseJson` 读取 `conf/fields`、同样的提交回调兜底），
 * 只是把模板语法换成 JSX。这是 D1 里唯一"必须换语言"的文件，不试图保留 Vue 语法。
 */
function escape(code: string): string {
  return (code || '').split('\\').join('\\\\').split("'").join("\\'");
}

const IMPORT_HEADER = `import { useState } from 'react';
import { antdFormCreate } from '@form-create/react';

const formCreate = antdFormCreate();
const FcForm = formCreate.$form();
`;

export function formTemplate(json: string, options: string): string {
  return `${IMPORT_HEADER}
const rule = formCreate.parseJson('${escape(json)}');
const option = formCreate.parseJson('${escape(options)}');

export default function FormDemo() {
  const [formData, setFormData] = useState({});
  const [fapi, setFapi] = useState(null);

  return (
    <FcForm
      rule={rule}
      option={option}
      modelValue={formData}
      onUpdateModelValue={setFormData}
      onUpdateApi={setFapi}
      onSubmit={(data) => {
        // todo 提交表单
        console.log(data);
      }}
    />
  );
}
`;
}

export function formTemplateV3(json: string, options: string): string {
  return `${IMPORT_HEADER}
const rule = formCreate.parseJson('${escape(json)}');
const option = formCreate.parseJson('${escape(options)}');

export default function FormDemo() {
  const [formData, setFormData] = useState({});
  const onSubmit = (data) => {
    // todo 提交表单
    console.log(data);
  };

  return <FcForm rule={rule} option={option} modelValue={formData} onUpdateModelValue={setFormData} onSubmit={onSubmit} />;
}
`;
}

export function htmlTemplate(json: string, options: string): string {
  return `<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>form-create demo</title>
  <script type="importmap">
    {
      "imports": {
        "react": "https://esm.sh/react@18",
        "react-dom": "https://esm.sh/react-dom@18",
        "react-dom/client": "https://esm.sh/react-dom@18/client",
        "antd": "https://esm.sh/antd@6",
        "@ant-design/icons": "https://esm.sh/@ant-design/icons@6",
        "@form-create/react": "./node_modules/@form-create/react/dist/index.mjs"
      }
    }
  </script>
</head>
<body>
  <div id="root"></div>
  <script type="module">
    import { createRoot } from 'react-dom/client';
    import { antdFormCreate } from '@form-create/react';

    const formCreate = antdFormCreate();
    const FcForm = formCreate.$form();
    const rule = formCreate.parseJson('${escape(json)}');
    const option = formCreate.parseJson('${escape(options)}');

    const App = () => (
      <FcForm
        rule={rule}
        option={option}
        modelValue={{}}
        onSubmit={(data) => console.log('submit', data)}
      />
    );
    createRoot(document.getElementById('root')).render(<App />);
  </script>
</body>
</html>`;
}
