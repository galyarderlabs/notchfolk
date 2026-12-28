// Copyright (C) 2026 Galyarder Labs

export const LEGACY_METRICS = [
    'cpu', 'memory', 'swap', 'temperature', 'network', 'disk',
    'uptime', 'load', 'processes', 'cpu_frequency', 'gpu',
];
export const METRICS = [...LEGACY_METRICS, 'fan'];
const MORE = ['disk', 'swap', 'load', 'processes', 'cpu_frequency', 'uptime'];

export function requiredMetrics({page = false, home = null, closed = 'none', flags = {}, fan = false, desktop = false} = {}) {
    const wanted = new Set(desktop ? ['cpu', 'memory', 'disk'] : []);
    if (page) {
        for (const name of MORE)
            wanted.add(name);
        if (flags.cpu) {
            wanted.add('cpu');
            wanted.add('temperature');
        }
        if (flags.gpu)
            wanted.add('gpu');
        if (flags.memory)
            wanted.add('memory');
        if (flags.network)
            wanted.add('network');
        if (fan)
            wanted.add('fan');
    }
    if (home === 'bars') {
        for (const name of ['cpu', 'memory', 'temperature'])
            wanted.add(name);
    } else if (home === 'tiles') {
        for (const name of ['cpu', 'memory', 'temperature', 'gpu', 'disk'])
            wanted.add(name);
    }
    if (closed === 'cpu' || closed === 'temperature')
        wanted.add(closed);
    return METRICS.filter(name => wanted.has(name));
}

export function sampledMetrics(vitals) {
    return new Set(Array.isArray(vitals?.sampled_metrics)
        ? vitals.sampled_metrics
        : LEGACY_METRICS);
}

export function metricFresh(vitals, name) {
    return sampledMetrics(vitals).has(name);
}

export function fanReadings(vitals) {
    return metricFresh(vitals, 'fan') && Array.isArray(vitals?.fans) ? vitals.fans : null;
}

export function vitalsConfig({enabled, intervalSeconds, metrics}) {
    const interval = [1, 2, 5, 10].includes(intervalSeconds) ? intervalSeconds : 2;
    const config = {enabled, interval_seconds: interval};
    if (enabled)
        config.metrics = METRICS.filter(name => metrics.includes(name));
    return JSON.stringify(config);
}
