/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/components/fragment.ts`（上游 `fragment.js`）。
 *
 * 上游的 `fcFragment` 是一个只渲染默认插槽的 Vue 组件；React 版等价于 `<>{children}</>`。
 * 名字保持 `fcFragment`：`loadCtrl` 注入的联动规则用 `{type:'fragment'}`，渲染时靠别名映射到它。
 */
import type { ReactNode } from 'react';

export interface FcFragmentProps {
  children?: ReactNode;
}

export function FcFragment(props: FcFragmentProps) {
  return <>{props.children}</>;
}

FcFragment.displayName = 'fcFragment';

export default FcFragment;
