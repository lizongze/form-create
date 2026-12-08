export function inputNumberSqlType(rule: any) {
    const { precision, step, max, min } = rule.props || {};
    if (precision != null && precision >= 0) {
        const scale = precision;
        const bound = Math.max(Math.abs(Number(max) || 0), Math.abs(Number(min) || 0));
        const integerDigits = bound ? Math.max(1, Math.floor(bound).toString().length) : 8;
        return { type: 'decimal', precision: integerDigits + scale, scale };
    }
    if (step != null && !Number.isInteger(Number(step))) {
        return { type: 'decimal', precision: 10, scale: 2 };
    }
    return 'number';
}

export function sliderSqlType(rule: any) {
    return rule.props?.range ? 'array' : 'number';
}

export function switchSqlType(rule: any) {
    const active = rule.props?.checkedValue ?? true;
    const inactive = rule.props?.unCheckedValue ?? false;
    if (typeof active === 'boolean' && typeof inactive === 'boolean') {
        return 'boolean';
    }
    if (typeof active === 'number' && typeof inactive === 'number') {
        return 'number';
    }
    return 'string';
}

export function selectSqlType(rule: any) {
    return rule.props?.multiple ? 'array' : 'string';
}

export function cascaderSqlType(rule: any) {
    return 'array';
}

export function treeSelectSqlType(rule: any) {
    return rule.props?.multiple ? 'array' : 'string';
}

export function treeSqlType(rule: any) {
    return rule.props?.checkable !== false ? 'array' : 'string';
}

export function datePickerSqlType(rule: any) {
    const type = rule.props?.picker || 'date';
    if (['date', 'year', 'month', 'week', 'quarter'].includes(type)) {
        return 'date';
    }
    return 'string';
}

export function timePickerSqlType(rule: any) {
    return 'string';
}

export function fcDataSelectSqlType(rule: any) {
    return rule.props?.multiple ? 'array' : 'object';
}

export function fcJsonSqlType(rule: any) {
    return rule.props?.type === 'array' ? 'array' : 'object';
}

export function segmentedSqlType(rule: any) {
    const options = rule.props?.options || [];
    return options.some((opt: any) => typeof opt.value === 'number') ? 'number' : 'string';
}
