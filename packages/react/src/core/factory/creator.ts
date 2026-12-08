/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/factory/creator.js`。
 *
 * `Creator` 是链式规则构造器（`formCreate.maker.input('标题', 'field')` 返回它），
 * 规则本体放在 `_data` 上，`getRule()` 直接返回这个对象引用（不是副本）——上游依赖这一点做原地修改。
 *
 * `appendProto(attrs())` 把 40 多个 rule 键挂成同名链式方法（如 `.validate(...)`、`.on(...)`），
 * 这是"只转译"最容易漏的一处：漏挂会让物料定义里的 `rule.props({...})` 之类调用直接报错。
 */
import { $set, extend, is } from '../../utils';
import { attrs } from '../frame/attrs';
import { copyRule, mergeRule } from '../frame/util';

export function baseRule(): Record<string, any> {
  return {
    props: {},
    on: {},
    options: [],
    children: [],
    hidden: false,
    display: true,
    value: undefined,
  };
}

export function creatorFactory(name: string, init?: any) {
  return (title?: any, field?: any, value?: any, props: any = {}) => {
    const maker = new Creator(name, title, field, value, props);
    if (init) {
      if (is.Function(init)) init(maker);
      else maker.props(init);
    }
    return maker;
  };
}

export default class Creator {
  /** 链式方法由 `appendProto(attrs())` 动态挂到原型上，TS 侧用索引签名放行 */
  [key: string]: any;

  _data: Record<string, any>;

  event: any;

  constructor(type?: string, title?: string, field?: string, value?: any, props?: any) {
    this._data = extend(baseRule(), { type, title, field, value, props: props || {} });
    this.event = (this as any).on;
  }

  getRule(): Record<string, any> {
    return this._data;
  }

  setProp(key: string, value: any): this {
    $set(this._data, key, value);
    return this;
  }

  modelField(field: string): this {
    this._data.modelField = field;
    return this;
  }

  _clone(): Creator {
    // 上游靠 `new this.constructor()` 支持子类；这里等价于 `new Creator()`
    const clone = new (this.constructor as new () => Creator)();
    clone._data = copyRule(this._data);
    return clone;
  }
}

export function appendProto(names: string[]): void {
  names.forEach((name) => {
    (Creator.prototype as any)[name] = function (this: Creator, key: any, ...rest: any[]) {
      mergeRule(this._data, { [name]: rest.length < 1 ? key : { [key]: rest[0] } });
      return this;
    };
  });
}

appendProto(attrs());
