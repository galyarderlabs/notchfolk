import assert from 'node:assert/strict';
import test from 'node:test';

import {isCalculatorProvider, spotlightAnswer} from '../../gnome-extension/desktop/control-center/spotlightAnswers.js';

test('Spotlight calculates with precedence and never evaluates arbitrary input', () => {
    for (const [query, value] of [['2 + 3 × 4', '14'], ['(2+3)^2', '25'], ['2^3^2', '512'],
        ['-2^2', '-4'], ['2^-2', '0.25'], ['1e-3 + .5', '0.501']])
        assert.deepEqual(spotlightAnswer(query), {kind: 'arithmetic', value});
    for (const query of ['1 / 0', '2 +', '18', 'app(2)', '2 + 3; 4', '('.repeat(161)])
        assert.equal(spotlightAnswer(query), null);
});

test('Spotlight converts compatible units and looks up time zones locally', () => {
    assert.deepEqual(spotlightAnswer('12 in to ft'), {kind: 'unit', value: '1 ft'});
    assert.deepEqual(spotlightAnswer('32 f in c'), {kind: 'unit', value: '0 c'});
    assert.deepEqual(spotlightAnswer('1 kg in m'), null);
    assert.deepEqual(spotlightAnswer('time in Asia/Jakarta', zone => {
        assert.equal(zone, 'Asia/Jakarta');
        return '15:00 WIB';
    }), {kind: 'time', value: '15:00 WIB'});
    assert.equal(spotlightAnswer('time in Invalid/Zone', () => null), null);
    assert.deepEqual(spotlightAnswer('09:00 Asia/Jakarta to utc', (target, source) => {
        assert.equal(target, 'UTC');
        assert.deepEqual(source, {zone: 'Asia/Jakarta', hour: 9, minute: 0});
        return '02:00 UTC';
    }), {kind: 'time', value: '02:00 UTC'});
});

test('only the GNOME Calculator result provider is deduplicated', () => {
    assert.ok(isCalculatorProvider({id: 'org.gnome.Calculator.desktop'}));
    assert.ok(isCalculatorProvider({appInfo: {get_id: () => 'org.gnome.Calculator.desktop'}}));
    assert.ok(!isCalculatorProvider({id: 'org.gnome.Nautilus.desktop'}));
});
