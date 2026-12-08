import { defineConfig } from 'vitest/config';

/**
 * 单元测试与 jf-hetong 里的原始模块保持一致：`environment: 'node'` + `react-dom/server` SSR 冒烟。
 * 本包不引入 jsdom，组件用例只断言静态标记结构，不模拟浏览器布局。
 */
export default defineConfig({
    esbuild: {
        jsx: 'automatic',
    },
    test: {
        environment: 'node',
        include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
        testTimeout: 30_000,
        clearMocks: true,
        restoreMocks: true,
    },
});
