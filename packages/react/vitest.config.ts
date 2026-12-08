import { defineConfig } from 'vitest/config';

/**
 * 单元测试与 jf-hetong 里的原始模块保持一致：默认 `environment: 'node'` + `react-dom/server` SSR 冒烟。
 * 需要真实 DOM 交互的用例（`src/antd/*.interaction.test.tsx`）在文件头用 `// @vitest-environment jsdom`
 * 单文件覆盖，并与使用工程共用 jsdom + @testing-library/react 依赖。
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
