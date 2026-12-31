// SPDX-License-Identifier: GPL-3.0-or-later

const NUMBER = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i;
const UNITS = [
    {mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344},
    {mg: 0.001, g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237},
    {ml: 0.001, l: 1, gal: 3.785411784},
    {ms: 0.001, s: 1, min: 60, h: 3600, day: 86400},
];
const ZONE = '(UTC|[A-Za-z_+-]+(?:/[A-Za-z_+0-9-]+)+)';
const ZONE_NOW = new RegExp(`^time\\s+(?:(?:in|at)\\s+)?${ZONE}$`, 'i');
const ZONE_CONVERSION = new RegExp(`^([01]?\\d|2[0-3]):([0-5]\\d)\\s+${ZONE}\\s+(?:in|to)\\s+${ZONE}$`, 'i');
const timezoneId = id => id.toLowerCase() === 'utc' ? 'UTC' : id;
const PRECISION = {'+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3};
const OPERATE = {
    '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b,
    '/': (a, b) => a / b, '%': (a, b) => a % b, '^': (a, b) => a ** b,
};

function arithmetic(text) {
    const input = text.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');
    if (!/^[\d.eE+*/%()^\s-]+$/.test(input) || /^[+-]?\d+$/.test(input))
        return null;
    let offset = 0;
    const next = () => {
        while (/\s/.test(input[offset] ?? ''))
            offset++;
        return input[offset];
    };
    function expression(minimum = 1) {
        const head = next();
        let value;
        if (head === '+' || head === '-') {
            offset++;
            value = (head === '-' ? -1 : 1) * expression(3);
        } else if (head === '(') {
            offset++;
            value = expression();
            if (next() !== ')')
                throw new SyntaxError();
            offset++;
        } else {
            const number = NUMBER.exec(input.slice(offset))?.[0];
            if (!number)
                throw new SyntaxError();
            offset += number.length;
            value = Number(number);
        }
        let operator = next();
        while ((PRECISION[operator] ?? 0) >= minimum) {
            offset++;
            const precedence = PRECISION[operator];
            const right = expression(precedence + (operator === '^' ? 0 : 1));
            value = OPERATE[operator](value, right);
            operator = next();
        }
        return value;
    }
    try {
        const value = expression();
        return next() === undefined ? value : null;
    } catch {
        return null;
    }
}

function convert(value, from, to) {
    from = from.toLowerCase();
    to = to.toLowerCase();
    if (/^[cfk]$/.test(from) && /^[cfk]$/.test(to)) {
        const kelvin = {c: value + 273.15, f: (value - 32) * 5 / 9 + 273.15, k: value}[from];
        if (kelvin < 0)
            return null;
        return {c: kelvin - 273.15, f: (kelvin - 273.15) * 9 / 5 + 32, k: kelvin}[to];
    }
    const units = UNITS.find(group => Object.hasOwn(group, from) && Object.hasOwn(group, to));
    return units ? value * units[from] / units[to] : null;
}

export function spotlightAnswer(query, localTime) {
    const text = typeof query === 'string' ? query.trim() : '';
    if (!text)
        return null;
    if (text.length > 160)
        return null;
    const zone = ZONE_NOW.exec(text);
    const conversion = ZONE_CONVERSION.exec(text);
    if (zone || conversion) {
        const value = zone ? localTime(timezoneId(zone[1]))
            : localTime(timezoneId(conversion[4]), {
                zone: timezoneId(conversion[3]), hour: Number(conversion[1]), minute: Number(conversion[2]),
            });
        return value ? {kind: 'time', value} : null;
    }
    const unit = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([a-z]+)\s+(?:in|to)\s+([a-z]+)$/i.exec(text);
    const value = unit ? convert(Number(unit[1]), unit[2], unit[3]) : arithmetic(text);
    if (!Number.isFinite(value))
        return null;
    const formatted = String(Number(value.toPrecision(12)));
    return unit ? {kind: 'unit', value: `${formatted} ${unit[3]}`}
        : {kind: 'arithmetic', value: formatted};
}

export function isCalculatorProvider(provider) {
    return /^org\.gnome\.Calculator(?:\.desktop)?$/i.test(provider?.appInfo?.get_id?.() ?? provider?.id);
}
