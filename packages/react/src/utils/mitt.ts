/**
 * 移植自 `@form-create/utils` v3.3.6 `lib/mitt.js`（上游注释指向 developit/mitt）。
 *
 * 与 mitt 的差别：事件名以 `$on/$once/$off/$emit` 形式挂在对象上（form-create 的 `bus` 用法），
 * 且 `$emit` 会额外通知 `'*'` 通配处理器，参数是 `(type, args)` 而不是展开参数。
 */
export type MittHandler = (...args: any[]) => void;
type OnceHandler = MittHandler & { _once?: boolean };

export interface MittBus {
  $on(type: string, handler: MittHandler): void;
  $once(type: string, handler: MittHandler): void;
  $off(type: string, handler: MittHandler): void;
  $emit(type: string, ...args: any[]): void;
}

export default function Mitt(all?: Map<string, MittHandler[]>): MittBus {
  const handlers = all || new Map<string, MittHandler[]>();

  const mitt: MittBus = {
    $on(type, handler) {
      const list = handlers.get(type);
      const added = list && list.push(handler);
      if (!added) {
        handlers.set(type, [handler]);
      }
    },

    $once(type, handler) {
      (handler as OnceHandler)._once = true;
      mitt.$on(type, handler);
    },

    $off(type, handler) {
      const list = handlers.get(type);
      if (list) {
        list.splice(list.indexOf(handler) >>> 0, 1);
      }
    },

    $emit(type, ...args) {
      (handlers.get(type) || []).slice().map((handler) => {
        if ((handler as OnceHandler)._once) {
          mitt.$off(type, handler);
          delete (handler as OnceHandler)._once;
        }
        handler(...args);
      });
      (handlers.get('*') || []).slice().map((handler) => {
        handler(type, args);
      });
    },
  };

  return mitt;
}
