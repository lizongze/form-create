/**
 * 移植自 `form-create-designer` v3.6.0 `packages/ant-design-vue/src/components/FcTitle.vue`。
 * 画布里的标题组件：按 `size` 加 `h1`–`h6` 类（默认 `h2`），`align` 控制对齐。
 */
export interface FcTitleProps {
  title?: string;
  size?: string;
  align?: string;
}

export function FcTitle(props: FcTitleProps) {
  const size = props.size || 'h2';
  return (
    <div className={'_fc-title ' + size} style={{ textAlign: (props.align as any) || 'left' }}>
      {props.title}
    </div>
  );
}

FcTitle.displayName = 'FcTitle';

export default FcTitle;
