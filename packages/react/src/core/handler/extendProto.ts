/**
 * handler 层共用的"把方法挂到构造函数原型"工具。
 *
 * 上游用 `extend(Handler.prototype, {...})`；本仓 TS 严格模式下，直接传对象字面量会让方法里的
 * `this` 被推断成 `{}`（访问 `this.fc` 报错）。这里用一个带索引签名的参数类型给出上下文类型，
 * 使 `this.xxx` 合法，同时执行结果与 `Object.assign(Handler.prototype, proto)` 完全一致。
 */
export interface HandlerProto {
  [key: string]: any;
}

export function extendProto(Handler: any, proto: HandlerProto): void {
  Object.keys(proto).forEach((k) => {
    Handler.prototype[k] = proto[k];
  });
}
