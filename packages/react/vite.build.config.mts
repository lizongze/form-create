import { createRequire } from 'node:module';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import banner from 'vite-plugin-banner';
import cssInjectedByJsPlugin from 'vite-plugin-css-injected-by-js';

const require = createRequire(import.meta.url);
const { author, license, name, version } = require('./package.json');

const EXTERNALS = [
    'react',
    'react-dom',
    'react/jsx-runtime',
    'react-dom/client',
    'antd',
    '@ant-design/icons',
    'mobx',
    'mobx-react-lite',
    'dayjs',
    '@dnd-kit/core',
    '@dnd-kit/sortable',
    '@dnd-kit/utilities',
];

/**
 * 上游 `vite.build.config.mjs` 的 external 判断：整包 + 子路径。
 *
 * 例外：`dayjs/plugin/*` 不打 external。dayjs 的插件是 CJS 且 Node 原生 ESM 解析
 * 不带扩展名的子路径会失败，打进产物后 ESM/CJS 都能直接跑；`dayjs` 本体仍 external。
 */
function isExternal(id: string): boolean {
    if (id.startsWith('dayjs/')) return false;
    return EXTERNALS.some((pkg) => id === pkg || id.startsWith(`${pkg}/`));
}

function getBanner(): string {
    return (
        '/*!\n' +
        ' * FormCreate 低代码表单（React + antd 移植版）\n' +
        ` * ${name} v${version}\n` +
        ` * (c) ${author || ''}\n` +
        ` * 上游 https://github.com/xaboy/form-create (${license || 'MIT'})\n` +
        ` * Released under the ${license || 'MIT'} License.\n` +
        ' */'
    );
}

export default defineConfig({
    publicDir: false,
    build: {
        target: 'es2018',
        sourcemap: false,
        // 设计器图标字体约 33KB：内联为 base64，避免 CSS 内联进 JS 后 url() 相对路径失效。
        assetsInlineLimit: 64 * 1024,
        lib: {
            entry: 'src/index.ts',
            name: 'FormCreateReact',
            formats: ['es', 'cjs'],
            fileName: (format) => (format === 'es' ? 'index.mjs' : 'index.js'),
        },
        rollupOptions: {
            external: isExternal,
        },
    },
    define: {
        'process.env.NODE_ENV': '"production"',
    },
    plugins: [react(), cssInjectedByJsPlugin(), banner(getBanner())],
});
