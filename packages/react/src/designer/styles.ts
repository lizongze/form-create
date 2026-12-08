/**
 * CSS 汇总入口（D5d）。
 *
 * 上游各组件用 `<style>` 内联样式，esbuild/vite 打包时自动收集；React 移植后样式集中在
 * `style/index.css`（上游 style/index.css 原样搬运，17,057 B）、`style/icon.css`（图标字体）、
 * `components/panels.css`（面板与 D4 组件样式），再补 antd 适配层的 frame/group 样式。
 * 由 `designer/FcDesigner.tsx` 引入一次，保证路由懒加载时样式随模块加载；
 * `package.json` 的 `sideEffects` 必须把本文件列进去（styles.ts），否则打包器会当作纯模块摇掉。
 */
import './style/index.css';
import './style/icon.css';
import './components/panels.css';
import '../antd/styles/frame.css';
import '../antd/styles/group.css';
