/**
 * 移植自 `form-create` v3.3.6 `packages/core/src/handler/input.ts`（上游 `input.js`，226 行）。
 *
 * 输入/取值链路：`onInput → setValue → setFormData → syncValue`，以及子表单数据、
 * `deferSyncValue`（合并同轮多次同步）、`isChange`（大值序列化优化）、联动刷新（`refreshRule`）。
 *
 * 与上游的差异只有一处：`syncForm` 里上游用 `reactive({})` 装 `toRef(...)`，靠 Vue 的 ref 解包
 * 让 `form[field]` 直接读到当前值；MobX 不做 ref 解包，这里改用 getter/setter 定义同名属性，
 * 对外读写语义等价（读即当前值、写即写回规则）。
 */
import { $set, hasProperty, is } from '../../utils';
import { nextTick } from '../reactivity';
import { invoke } from '../frame/util';
import { extendProto } from './extendProto';

function strFn(_key: string, val: any): any {
  return typeof val === 'function' ? '' + val : val;
}

export default function useInput(Handler: any): void {
  extendProto(Handler, {
    setValue(ctx: any, value: any, formValue: any, setFlag?: boolean) {
      if (ctx.deleted) return;
      if (this.options.trim) {
        if (is.String(value)) {
          value = value.trim();
        }
        if (is.String(formValue)) {
          formValue = formValue.trim();
        }
        if (value === ctx.rule.value) {
          return;
        }
      }
      ctx.rule.value = value;
      this.changeStatus = true;
      // 先写入 formData，再按 value-only 失效，便于 syncModelProp 读到新值
      this.setFormData(ctx, formValue);
      this.$render.clearCache(ctx);
      this.nextRefresh();
      this.syncValue();
      this.valueChange(ctx, value);
      this.vm.emit('change', ctx.field, value, ctx.origin, this.api, setFlag || false);
      this.effect(ctx, 'value');
      this.targetHook(ctx, 'value', { value });
      this.emitEvent('change', ctx.field, value, {
        rule: ctx.origin,
        api: this.api,
        setFlag: setFlag || false,
      });
      if (setFlag) {
        nextTick(() => {
          nextTick(() => {
            nextTick(() => {
              this.api.clearValidateState(ctx.id);
            });
          });
        });
      }
      this.$manager.fieldChange(ctx, value, formValue, setFlag);
    },
    onInput(ctx: any, value: any) {
      let val: any;
      // 与上游一致：`toValue` 只在 ctx.input 为真时求值（括号内赋值）
      if (ctx.input && (this.isQuote(ctx, (val = ctx.parser.toValue(value, ctx))) || this.isChange(ctx, value))) {
        this.setValue(ctx, val, value);
      }
    },
    onUpdateValue(ctx: any, data: any) {
      this.deferSyncValue(() => {
        const group = ctx.getParentGroup();
        const subForm = group ? this.subRuleData[group.id] : null;
        const subData: Record<string, any> = {};
        Object.keys(data || {}).forEach((k) => {
          if (subForm && hasProperty(subForm, k)) {
            subData[k] = data[k];
          } else if (hasProperty(this.api.form, k)) {
            this.api.form[k] = data[k];
          } else if (this.api.top !== this.api && hasProperty(this.api.top.form, k)) {
            this.api.top.form[k] = data[k];
          }
        });
        if (Object.keys(subData).length) {
          this.api.setChildrenFormData(group.rule, subData);
        }
      });
    },
    onBaseInput(ctx: any, value: any) {
      this.setFormData(ctx, value);
      this.$render.clearCache(ctx);
      this.nextRefresh();
    },
    setFormData(ctx: any, value: any) {
      ctx.modelValue = value;
      const group = ctx.getParentGroup();
      if (group) {
        if (!this.subRuleData[group.id]) {
          this.subRuleData[group.id] = {};
        }
        this.subRuleData[group.id][ctx.field] = ctx.rule.value;
      }
      $set(this.formData, ctx.id, value);
    },
    rmSubRuleData(ctx: any) {
      const group = ctx.getParentGroup();
      if (group && this.subRuleData[group.id]) {
        delete this.subRuleData[group.id][ctx.field];
      }
    },
    getFormData(ctx: any) {
      return this.formData[ctx.id];
    },
    syncForm() {
      const data: Record<string, any> = {};
      const fields = this.fields();
      const ignoreFields: string[] = [];
      if (this.options.appendValue !== false) {
        Object.keys(this.appendData).reduce((initial: Record<string, any>, field) => {
          if (fields.indexOf(field) === -1) {
            // 上游是 `toRef(this.appendData, field)`：保持对 appendData 的实时读取
            Object.defineProperty(initial, field, {
              enumerable: true,
              configurable: true,
              get: () => this.appendData[field],
              set: (v: any) => {
                this.appendData[field] = v;
              },
            });
          }
          return initial;
        }, data);
      }
      fields.reduce((initial: Record<string, any>, field: string) => {
        let ctx = (this.fieldCtx[field] || []).filter((c: any) => !this.isIgnore(c))[0];
        if (!ctx) {
          ctx = this.fieldCtx[field][0];
          ignoreFields.push(field);
        }
        // 上游是 `reactive({})` + `toRef` 靠 Vue 解包；这里用 getter/setter 达到同样的读写语义
        Object.defineProperty(initial, field, {
          enumerable: true,
          configurable: true,
          get: () => ctx.rule.value,
          set: (v: any) => {
            ctx.rule.value = v;
          },
        });
        return initial;
      }, data);
      this.form = data;
      this.ignoreFields = ignoreFields;
      this.syncValue();
    },
    isIgnore(ctx: any) {
      return (
        ctx.rule.ignore === true ||
        ((ctx.rule.ignore === 'hidden' || this.options.ignoreHiddenFields) && ctx.hasHidden())
      );
    },
    appendValue(rule: any) {
      if (
        (!rule.field || !hasProperty(this.appendData, rule.field)) &&
        (!is.Undef(rule.value) || !this.options.forceCoverValue)
      ) {
        return;
      }
      rule.value = this.appendData[rule.field];
      delete this.appendData[rule.field];
    },
    addSubForm(ctx: any, subForm: any) {
      this.subForm[ctx.id] = subForm;
    },
    deferSyncValue(fn: any, sync?: boolean) {
      if (!this.deferSyncFn) {
        this.deferSyncFn = fn;
      }
      if (!this.deferSyncFn.sync) {
        this.deferSyncFn.sync = sync;
      }
      invoke(fn);
      if (this.deferSyncFn === fn) {
        this.deferSyncFn = null;
        if (fn.sync) {
          this.syncForm();
        }
      }
    },
    syncValue() {
      if (this.deferSyncFn) {
        return (this.deferSyncFn.sync = true);
      }
      const data: Record<string, any> = {};
      Object.keys(this.form).forEach((k) => {
        if (this.ignoreFields.indexOf(k) === -1) {
          data[k] = this.form[k];
        }
      });
      this.vm.setupState.updateValue(data);
    },
    isChange(ctx: any, value: any) {
      const old = this.getFormData(ctx);
      // 每次输入都会走到这里，先用等价的快速路径挡掉基本类型，
      // 避免对富文本、表格这类大值反复做序列化
      if (old === value) {
        return false;
      }
      const type = typeof old;
      if (type === typeof value) {
        if (type === 'string' || type === 'boolean') {
          return true;
        }
        // NaN / Infinity 会被序列化成 null，只有有限数才能直接比较
        if (type === 'number' && Number.isFinite(old) && Number.isFinite(value)) {
          return true;
        }
      }
      return JSON.stringify(old, strFn) !== JSON.stringify(value, strFn);
    },
    isQuote(ctx: any, value: any) {
      return (
        (value instanceof Function || is.Object(value) || Array.isArray(value)) && value === ctx.rule.value
      );
    },
    refreshUpdate(ctx: any, val: any, origin?: string, field?: string) {
      if (is.Function(ctx.rule.update)) {
        const state = invoke(() =>
          ctx.rule.update(val, ctx.origin, this.api, {
            origin: origin || 'change',
            linkField: field,
          }),
        );
        if (state === undefined) return;
        ctx.rule.hidden = state === true;
      }
    },
    valueChange(ctx: any, val: any) {
      this.refreshRule(ctx, val);
      this.bus.$emit('change-' + ctx.field, val);
    },
    refreshRule(ctx: any, val: any, origin?: string, field?: string) {
      if (this.refreshControl(ctx)) {
        this.$render.clearCacheAll();
        this.loadRule();
        this.bus.$emit('update', this.api);
        this.refresh();
      }
      this.refreshUpdate(ctx, val, origin, field);
    },
    appendLink(ctx: any) {
      const link = ctx.rule.link;
      is.trueArray(link) &&
        link.forEach((field: string) => {
          const fn = () => this.refreshRule(ctx, ctx.rule.value, 'link', field);

          this.bus.$on('change-' + field, fn);
          ctx.linkOn.push(() => this.bus.$off('change-' + field, fn));
        });
    },
    fields() {
      return Object.keys(this.fieldCtx);
    },
  });
}
