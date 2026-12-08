import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 开发示例（`pnpm --filter @form-create/react run dev`）。
 *
 * 上游 `packages/ant-design-vue/vite.dev.config.mjs` 用 `examples/` 作 root，
 * 这里保持一致：示例直接 import `../src`，改源码即时热更，不需要先 build。
 */
export default defineConfig({
    root: path.join(dirname, 'examples'),
    plugins: [react()],
    server: {
        port: 8090,
        host: true,
        open: false,
    },
    optimizeDeps: {
        include: [
            'react',
            'react-dom',
            'react-dom/client',
            'antd',
            '@ant-design/icons',
            'mobx',
            'mobx-react-lite',
            'dayjs',
            '@dnd-kit/core',
            '@dnd-kit/sortable',
            '@dnd-kit/utilities',
        ],
    },
});
