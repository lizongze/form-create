/**
 * 移植自 `@form-create/component-antdv-group` v3.3.6 `src/component.tsx`（上游 `component.jsx`，490 行）。
 *
 * `fcGroup`（数组/子表单组）：把 `modelValue` 数组映射为 N 个独立子表单实例，按 `sort` 顺序渲染。
 * 逐条保留的上游行为：
 * - `cacheRule[key] = {rule, options, $f}`、`sort` 即键序；`len` 单调自增生成键；
 * - `created()` 里先为已有值建规则，再按 `expand` 补齐；
 * - `rule` 深监听：先 `deferSyncValue` 取旧值，`once('reloading')` 后 `setValue` 回填（本次用 JSON 比较判定变更）；
 * - `modelValue` 监听：值变多 → `addRule` 补齐，值变少 → `removeRule`，再逐个 `setValue`；
 * - `formData(key, data)` 汇总所有子表单 `$f.form`（`field` 存在时取 `data[field]`）；
 * - `max/min/add/del`、`onBeforeAdd/onBeforeRemove`（`toPromise` 支持异步拒绝）、`title`（函数/`{index}` 模板）；
 * - 拖拽排序（`DRAG_EDGE`、`hitGroupIndex`、`dragStart/DragOver/Leave/Drop`、`moveSort`）。
 *
 * React 差异：
 * - `$emit('update:modelValue')` → `props.onUpdateValue`（模型）+ `props.onChange`（antd Form.Item 触发器）；
 * - `$emit('itemMounted')/('add')/('remove')` → `props.onItemMounted/onAdd/onRemove`；
 * - `$slots.button` → `props.renderButton`（可选），`$slots.default` → `props.children`；
 * - 子表单挂载用 `onUpdateApi`（FcForm 的 `update:api` 事件）而不是 `onReady`，与上游一致。
 */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { deepCopy, extend, is, toPromise } from '../../utils';
import { nextTick } from '../../core/reactivity';
import '../styles/group.css';

const DRAG_EDGE = 4;

function hitGroupIndex(rects: any[], x: number, y: number): number | null {
  let found: number | null = null;
  let best = Infinity;
  rects.forEach((rect, index) => {
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
      return;
    }
    const dx = x - (rect.left + rect.right) / 2;
    const dy = y - (rect.top + rect.bottom) / 2;
    const dist = dx * dx + dy * dy;
    if (dist < best) {
      best = dist;
      found = index;
    }
  });
  return found;
}

function emitValue(props: any, value: any): void {
  // 先写 form-create 模型（触发 change 链路），再通知 antd Form.Item 的触发器（store + 校验）
  if (typeof props.onUpdateValue === 'function') {
    props.onUpdateValue(value);
  }
  if (typeof props.onChange === 'function') {
    props.onChange(value);
  }
}

export const FcGroup = (props: any) => {
  const {
    field,
    expand = 0,
    button = true,
    max = 0,
    min = 0,
    defaultValue,
    disabled = false,
    syncDisabled = true,
    type = 'default',
  } = props;
  const titleProp = props.title;
  const sortBtn = props.sortBtn === undefined ? true : props.sortBtn;
  const fc = props.formCreateInject && props.formCreateInject.form;
  const FcComponent = fc && fc.$form ? fc.$form() : null;

  const lenRef = useRef(0);
  const cacheRuleRef = useRef<Record<string, any>>({});
  const cacheValueRef = useRef<Record<string, any>>({});
  const dragRef = useRef<{ from: number | null; over: number | null }>({ from: null, over: null });
  const [sort, setSort] = useState<string[]>(() => {
    const values = (props.value || []) as any[];
    for (let i = 0; i < values.length; i++) {
      buildRule();
    }
    return Object.keys(cacheRuleRef.current);
  });
  const [, forceRender] = useState(0);
  const syncingRef = useRef(false);

  const valueOf = (v: any) => (v && Object.prototype.hasOwnProperty.call(v, field) ? v[field] : v);

  const cache = (k: string, val: any) => {
    cacheValueRef.current[k] = JSON.stringify(val);
  };

  const input = (value: any) => {
    syncingRef.current = true;
    try {
      emitValue(props, value);
    } finally {
      syncingRef.current = false;
    }
  };

  const currentValue = () => {
    return (props.value || []) as any[];
  };

  /** 只写 ref（可在 useState 初始化里调用），返回新键 */
  function buildRule() {
    const rule = fc && fc.copyRules ? fc.copyRules(props.rule || []) : deepCopy(props.rule || []);
    const options = props.options
      ? { ...props.options }
      : { submitBtn: false, resetBtn: false };
    if (defaultValue) {
      if (!options.formData) options.formData = {};
      const defVal = deepCopy(defaultValue);
      extend(options.formData, field ? { [field]: defVal } : defVal);
    }
    if (typeof props.parse === 'function') {
      props.parse({ rule, options, index: Object.keys(cacheRuleRef.current).length });
    }
    const key = ++lenRef.current;
    cacheRuleRef.current[key] = { rule, options };
    return key;
  }

  const addRule = (i?: number, emit?: boolean) => {
    const key = buildRule();
    setSort(Object.keys(cacheRuleRef.current));
    if (emit) {
      nextTick(() => {
        props.onAdd && props.onAdd(cacheRuleRef.current[key].rule, Object.keys(cacheRuleRef.current).length - 1);
      });
    }
    return key;
  };

  const removeRule = (key: string, emit?: boolean) => {
    const keys = Object.keys(cacheRuleRef.current);
    const index = keys.indexOf(key);
    delete cacheRuleRef.current[key];
    delete cacheValueRef.current[key];
    setSort(Object.keys(cacheRuleRef.current));
    if (emit && props.onRemove) {
      nextTick(() => props.onRemove(index));
    }
  };

  const setValue = (key: string, value: any) => {
    let next = value;
    if (field) {
      next = { [field]: valueOf(value) };
    }
    const cmp = JSON.stringify(field ? next[field] : next);
    if (cacheValueRef.current[key] === cmp) {
      return;
    }
    const item = cacheRuleRef.current[key];
    if (item && item.$f) {
      item.$f.coverValue(next);
    }
    cache(key, next);
  };

  const formData = (key: any, data: any) => {
    const keys = Object.keys(cacheRuleRef.current);
    if (keys.filter((k) => cacheRuleRef.current[k] && cacheRuleRef.current[k].$f).length !== keys.length) {
      return;
    }
    const value = keys.map((k) => {
      const item = cacheRuleRef.current[k];
      const raw = String(key) === k ? data : { ...item.$f.form };
      const v = field ? (is.Undef(raw[field]) ? null : raw[field]) : raw;
      cache(k, v);
      return v;
    });
    input(value);
  };

  const add = () => {
    if (disabled || (props.onBeforeAdd && false === props.onBeforeAdd(currentValue()))) {
      return;
    }
    const value = [...currentValue()];
    value.push(defaultValue ? deepCopy(defaultValue) : field ? null : {});
    input(value);
  };

  const del = (index: number, key: string) => {
    if (disabled) return;
    const doDel = () => {
      removeRule(key, true);
      const value = [...currentValue()];
      value.splice(index, 1);
      input(value);
    };
    toPromise(props.onBeforeRemove ? props.onBeforeRemove(currentValue(), index) : undefined).then((res) => {
      if (false !== res) doDel();
    });
  };

  const expandRule = (n: number) => {
    const value = [...currentValue()];
    for (let i = 0; i < n; i++) {
      value.push(field ? null : {});
    }
    input(value);
  };

  // 首次挂载：按 expand 补齐（对应上游 created() 的后半段；已有值在 useState 初始化时已建规则）
  useEffect(() => {
    const d = (props.expand || 0) - (props.value || []).length;
    if (d > 0) expandRule(d);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // modelValue 变化：补齐/删除规则并写值（对应上游 watch.modelValue）
  const valueKey = JSON.stringify(props.value || []);
  const prevValueRef = useRef(valueKey);
  useEffect(() => {
    if (prevValueRef.current === valueKey) return;
    prevValueRef.current = valueKey;
    const values = (props.value || []) as any[];
    const keys = Object.keys(cacheRuleRef.current);
    const total = keys.length;
    const len = total - values.length;
    if (len < 0) {
      for (let i = len; i < 0; i++) {
        addRule(values.length + i, true);
      }
      for (let i = 0; i < total; i++) {
        setValue(keys[i], values[i]);
      }
    } else {
      if (len > 0) {
        for (let i = 0; i < len; i++) {
          removeRule(keys[total - i - 1]);
        }
      }
      values.forEach((val, i) => {
        setValue(keys[i], val);
      });
    }
  }, [valueKey]);

  // expand 变化：补齐
  const prevExpand = useRef(props.expand);
  useEffect(() => {
    if (prevExpand.current === props.expand) return;
    prevExpand.current = props.expand;
    const d = (props.expand || 0) - currentValue().length;
    if (d > 0) expandRule(d);
  }, [props.expand]);

  // rule 变化：保留子表单值后重载规则（对应上游 watch.rule 的第二个分支）
  const ruleKey = JSON.stringify(props.rule || []);
  const prevRuleRef = useRef(ruleKey);
  useEffect(() => {
    if (prevRuleRef.current === ruleKey) return;
    prevRuleRef.current = ruleKey;
    Object.keys(cacheRuleRef.current).forEach((k) => {
      const item = cacheRuleRef.current[k];
      if (item && item.$f) {
        const val = item.$f.formData();
        item.$f.once('reloading', () => {
          item.$f.setValue(val);
        });
        item.rule = deepCopy(props.rule || []);
      }
    });
    forceRender((v) => v + 1);
  }, [ruleKey]);

  const add$f = (index: number, key: string, $f: any) => {
    const item = cacheRuleRef.current[key];
    if (item) item.$f = $f;
    if (props.onItemMounted) {
      nextTick(() => props.onItemMounted($f, index));
    }
  };

  const canDrag = (total: number) => sortBtn && !disabled && total > 1;

  const moveSort = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= sort.length || to >= sort.length) return;
    const next = sort.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setSort(next);
    if (props.formCreateInject && props.formCreateInject.subForm) {
      props.formCreateInject.subForm(next.map((k) => cacheRuleRef.current[k].$f));
    }
    formData(0, undefined);
  };

  const dragStart = (e: any, index: number) => {
    dragRef.current.from = index;
    dragRef.current.over = null;
    if (!e.dataTransfer) return;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
    const container = e.currentTarget.closest('._fc-group-container');
    if (container) {
      const rect = container.getBoundingClientRect();
      e.dataTransfer.setDragImage(container, e.clientX - rect.left, e.clientY - rect.top);
    }
  };

  const dragEnd = () => {
    dragRef.current.from = null;
    dragRef.current.over = null;
  };

  const itemBounds = (el: Element) => {
    const rect = el.getBoundingClientRect();
    let top = rect.top;
    let right = rect.right;
    let bottom = rect.bottom;
    let left = rect.left;
    el.querySelectorAll(':scope > ._fc-group-handle, :scope > ._fc-group-idx').forEach((node) => {
      const bound = node.getBoundingClientRect();
      top = Math.min(top, bound.top);
      right = Math.max(right, bound.right);
      bottom = Math.max(bottom, bound.bottom);
      left = Math.min(left, bound.left);
    });
    return { top: top - DRAG_EDGE, right: right + DRAG_EDGE, bottom: bottom + DRAG_EDGE, left: left - DRAG_EDGE };
  };

  const locateDrag = (e: any) => {
    const items = e.currentTarget.querySelectorAll(':scope > ._fc-group-container');
    return hitGroupIndex(
      Array.from(items, (item) => itemBounds(item as Element)),
      e.clientX,
      e.clientY,
    );
  };

  const groupDragOver = (e: any) => {
    if (dragRef.current.from == null || disabled) return;
    const index = locateDrag(e);
    if (dragRef.current.over !== index) dragRef.current.over = index;
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = index == null || index === dragRef.current.from ? 'none' : 'move';
    }
  };

  const groupDragLeave = (e: any) => {
    if (dragRef.current.from == null) return;
    const next = e.relatedTarget;
    if (next && e.currentTarget.contains(next)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
      return;
    }
    dragRef.current.over = null;
  };

  const groupDrop = (e: any) => {
    if (dragRef.current.from == null) return;
    e.preventDefault();
    const from = dragRef.current.from;
    const to = locateDrag(e);
    dragRef.current.from = null;
    dragRef.current.over = null;
    if (to == null || from === to) return;
    moveSort(from, to);
  };

  const indexIcon = (index: number, total: number) => {
    const sortable = canDrag(total);
    return (
      <div
        className={'_fc-group-idx' + (sortable ? ' _fc-group-drag' : '')}
        draggable={sortable}
        role={sortable ? 'button' : undefined}
        aria-label={sortable ? '拖动排序' : undefined}
        title={sortable ? '拖动排序' : undefined}
        onDragStart={sortable ? (e) => dragStart(e, index) : undefined}
        onDragEnd={sortable ? dragEnd : undefined}
      >
        {sortable ? (
          <span className="_fc-group-grip" lang="en">
            ⋮⋮
          </span>
        ) : null}
        <span>{index + 1}</span>
      </div>
    );
  };

  const dragHandle = (index: number, total: number) => {
    if (!canDrag(total)) return null;
    return (
      <div
        className="_fc-group-drag-btn"
        lang="en"
        draggable
        role="button"
        aria-label="拖动排序"
        title="拖动排序"
        onDragStart={(e) => dragStart(e, index)}
        onDragEnd={dragEnd}
      >
        ⋮⋮
      </div>
    );
  };

  const makeIcon = (total: number, index: number, key: string) => {
    if (typeof props.renderButton === 'function') {
      return props.renderButton({ total, index, vm: api, key, del: () => del(index, key), add });
    }
    const btn: ReactNode[] = [];
    if ((!max || total < max) && total === index + 1) {
      btn.push(<div className="_fc-group-btn _fc-group-plus-minus" onClick={add} key={'a' + key} />);
    }
    if (total > min) {
      btn.push(
        <div
          className="_fc-group-btn _fc-group-plus-minus _fc-group-minus"
          onClick={() => del(index, key)}
          key={'d' + key}
        />,
      );
    }
    return btn;
  };

  const getTitle = (index: number, key: string) => {
    if (typeof titleProp === 'function') {
      return titleProp(index, currentValue()[index], key);
    }
    if (typeof titleProp === 'string') {
      return titleProp.replace('{index}', String(index + 1));
    }
    return false;
  };

  const api = {
    add,
    del,
    sort,
    get modelValue() {
      return currentValue();
    },
  };

  const renderItem = (key: string, index: number) => {
    const item = cacheRuleRef.current[key];
    if (!item) return null;
    const { rule, options } = item;
    const btn = button && !disabled ? makeIcon(sort.length, index, key) : [];
    const title = getTitle(index, key);
    const isCardType = type === 'card';
    const dragging = dragRef.current.from === index;
    const dragOver = dragRef.current.over === index && dragRef.current.from !== index;
    const child = FcComponent ? (
      <FcComponent
        key={key}
        disabled={disabled}
        inFor
        modelValue={
          field ? { [field]: valueOf(currentValue()[index]) } : currentValue()[index]
        }
        rule={rule}
        option={options}
        extendOption
        onUpdateModelValue={(data: any) => formData(key, data)}
        onUpdateApi={($f: any) => add$f(index, key, $f)}
      />
    ) : null;

    if (isCardType) {
      return (
        <div
          className={
            '_fc-group-container' +
            (dragging ? ' _fc-group-dragging' : '') +
            (dragOver ? ' _fc-group-drag-over' : '')
          }
          key={key}
        >
          <div className="_fc-group-header">
            {title === false ? indexIcon(index, sort.length) : dragHandle(index, sort.length)}
            {title !== false ? <div className="_fc-group-title">{title}</div> : null}
            <div className="_fc-group-handle fc-clock">{btn.length ? btn : null}</div>
          </div>
          <div className="_fc-group-content">{child}</div>
        </div>
      );
    }

    return (
      <div
        className={
          '_fc-group-container' +
          (dragging ? ' _fc-group-dragging' : '') +
          (dragOver ? ' _fc-group-drag-over' : '')
        }
        key={key}
      >
        {child}
        {indexIcon(index, sort.length)}
        {btn.length ? <div className="_fc-group-handle fc-clock">{btn}</div> : null}
      </div>
    );
  };

  let children: ReactNode;
  if (sort.length === 0) {
    children =
      props.children !== undefined ? (
        props.children
      ) : (
        <div key={'a_def'} className="_fc-group-plus-minus _fc-group-add fc-clock" onClick={add} />
      );
  } else {
    children = sort.map((key, index) => renderItem(key, index));
  }

  return (
    <div
      key={'con'}
      className={
        '_fc-group ' +
        (disabled ? '_fc-group-disabled' : '') +
        (type === 'card' ? ' _fc-group-card' : '')
      }
      onDragEnter={groupDragOver}
      onDragOver={groupDragOver}
      onDragLeave={groupDragLeave}
      onDrop={groupDrop}
    >
      {children}
    </div>
  );
};

FcGroup.displayName = 'fcGroup';

export default FcGroup;
