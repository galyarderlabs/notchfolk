// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import {clockDateVisible, parseClockDateState, settleClockDate} from '../../gnome-extension/src/clockDate.js';
import {PREVIEWS} from '../../gnome-extension/src/previewMap.js';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const compact = read('gnome-extension/src/compact.js');
const controller = read('gnome-extension/src/controller.js');
const installer = read('install.sh');
const prefs = read('gnome-extension/prefs.js');
const schema = read('gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');

function method(source, signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

function fakeSettings({saved = null, defaultValue = false, schemaDefault = false} = {}) {
    const state = {saved, defaultValue, schemaDefault};
    const writes = [];
    return {
        state,
        writes,
        settings_schema: {
            get_key: () => ({get_default_value: () => ({unpack: () => state.schemaDefault})}),
        },
        get_default_value(key) {
            return {unpack: () => state.defaultValue};
        },
        get_user_value(key) {
            return key === 'clock-date' && state.saved !== null ? {unpack: () => state.saved} : null;
        },
        set_boolean(key, value) {
            writes.push([key, value]);
            state.saved = value;
        },
    };
}

const noAdministeredDefault = () => fakeSettings({defaultValue: true, schemaDefault: true});

test('only explicit pending states settle, and visibility preserves song artist text', () => {
    assert.equal(parseClockDateState('true\n'), true);
    assert.equal(parseClockDateState(' false \n'), false);
    assert.equal(parseClockDateState('settled\n'), 'settled');
    for (const malformed of ['', 'yes\n', 'true false\n', null, undefined])
        assert.equal(parseClockDateState(malformed), null);

    const base = {enabled: true, recording: false, showsSong: false, karaoke: false, serviceDown: false};
    assert.equal(clockDateVisible(base), true, 'the same enabled date fits clock, music, call, and timer');
    assert.equal(clockDateVisible({...base, enabled: false}), false);
    assert.equal(clockDateVisible({...base, recording: true}), false);
    assert.equal(clockDateVisible({...base, karaoke: true}), false);
    assert.equal(clockDateVisible({...base, serviceDown: true}), false);
    assert.equal(clockDateVisible({...base, enabled: false, showsSong: true}), true,
        'the shared label still shows the artist when the date is off');
    assert.equal(clockDateVisible({...base, recording: true, showsSong: true}), true,
        'song artist explicitly outranks recording and the date switch');
    assert.equal(clockDateVisible({...base, showsSong: true, karaoke: true}), false);
});

test('fresh and upgrade defaults settle once and later manual false wins', () => {
    const fresh = fakeSettings();
    let freshConsumes = 0;
    assert.equal(settleClockDate(fresh, 'false\n', () => (freshConsumes++, true), noAdministeredDefault()), 'settled');
    assert.equal(fresh.state.saved, null);
    assert.equal(fresh.get_user_value('clock-date'), null);
    assert.deepEqual(fresh.writes, []);
    assert.equal(freshConsumes, 1);

    const upgrade = fakeSettings();
    assert.equal(settleClockDate(upgrade, 'true\n', () => true, noAdministeredDefault()), 'settled');
    assert.equal(upgrade.state.saved, true);
    upgrade.set_boolean('clock-date', false);
    const writes = upgrade.writes.length;
    assert.equal(settleClockDate(upgrade, 'settled\n', () => assert.fail('must not consume again')), 'settled');
    assert.equal(upgrade.state.saved, false);
    assert.equal(upgrade.writes.length, writes);
});

test('a pending value equal to the schema default creates no user state', () => {
    const settings = fakeSettings({defaultValue: true, schemaDefault: true});
    assert.equal(settleClockDate(settings, 'true\n', () => true, noAdministeredDefault()), 'settled');
    assert.equal(settings.get_user_value('clock-date'), null);
    assert.deepEqual(settings.writes, []);
});

test('explicit choices, external resets, and malformed states are never overwritten', () => {
    const chosen = fakeSettings({saved: false});
    let consumes = 0;
    assert.equal(settleClockDate(chosen, 'true\n', () => (consumes++, true), noAdministeredDefault()), 'settled');
    assert.equal(chosen.state.saved, false);
    assert.deepEqual(chosen.writes, []);
    assert.equal(consumes, 1);

    const administered = fakeSettings({defaultValue: true});
    assert.equal(settleClockDate(administered, 'false\n', () => true, noAdministeredDefault()), 'settled');
    assert.equal(administered.state.saved, null, 'a non-schema default is left intact');
    assert.deepEqual(administered.writes, []);

    const administeredFalse = fakeSettings({defaultValue: false});
    const falseProbe = fakeSettings({defaultValue: false, schemaDefault: true});
    assert.equal(settleClockDate(administeredFalse, 'true\n', () => true, falseProbe), 'settled');
    assert.equal(administeredFalse.state.saved, null, 'an administered false is distinct from no administered default');
    assert.deepEqual(administeredFalse.writes, []);

    const reset = fakeSettings();
    assert.equal(settleClockDate(reset, 'settled\n', () => assert.fail('must not consume')), 'settled');
    assert.equal(reset.state.saved, null, 'an external dconf reset stays at the schema default false');
    assert.deepEqual(reset.writes, []);

    for (const stored of [null, '', 'malformed\n']) {
        const pending = fakeSettings({saved: false});
        assert.equal(settleClockDate(pending, stored, () => assert.fail('must not consume')), 'pending');
        assert.equal(pending.state.saved, false);
        assert.deepEqual(pending.writes, []);
    }
});

test('a missing opposite-default probe leaves an unset choice pending', () => {
    const settings = fakeSettings();
    let consumes = 0;
    assert.equal(settleClockDate(settings, 'true\n', () => (consumes++, true)), 'pending');
    assert.equal(settings.state.saved, null);
    assert.equal(consumes, 0);
    assert.deepEqual(settings.writes, []);
});

test('a failed consume retries without writing the choice twice', () => {
    const settings = fakeSettings();
    let attempts = 0;
    const consume = () => (attempts++, attempts === 2);
    assert.equal(settleClockDate(settings, 'true\n', consume, noAdministeredDefault()), 'pending');
    assert.equal(settings.state.saved, true);
    assert.equal(settleClockDate(settings, 'true\n', consume, noAdministeredDefault()), 'settled');
    assert.equal(attempts, 2);
    assert.deepEqual(settings.writes, [['clock-date', true]]);
});

function installerFunction() {
    const start = installer.indexOf('settle_clock_date() {');
    assert.notEqual(start, -1, 'install.sh has no clock-date settlement function');
    const end = installer.indexOf('\n}', start);
    assert.notEqual(end, -1, 'unclosed installer settlement function');
    return installer.slice(start, end + 2);
}

function publisherFunction() {
    const start = installer.indexOf('publish_fresh_clock_date() {');
    assert.notEqual(start, -1, 'install.sh has no fresh clock-date publisher');
    const end = installer.indexOf('\n}', start);
    assert.notEqual(end, -1, 'unclosed fresh clock-date publisher');
    return installer.slice(start, end + 2);
}

function runInstaller({first, hadData = first === 1 ? 0 : 1, existing = null}) {
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-clock-date-installer-'));
    try {
        mkdirSync(join(dir, 'notchfolk'));
        const marker = join(dir, 'notchfolk', 'clock-date-default');
        if (existing !== null) {
            writeFileSync(marker, existing);
            chmodSync(marker, 0o600);
        }
        const links = join(dir, 'links');
        const script = `
            set -euo pipefail
            DATA=${JSON.stringify(dir)}
            LOG=${JSON.stringify(links)}
            ln() { printf 'link\\n' >> "$LOG"; command ln "$@"; }
            ${installerFunction()}
            settle_clock_date ${first} ${hadData}
        `;
        const result = spawnSync('bash', ['-c', script], {encoding: 'utf8'});
        assert.equal(result.status, 0, result.stderr);
        const publications = existsSync(links) ? readFileSync(links, 'utf8').trim().split('\n').length : 0;
        return {value: readFileSync(marker, 'utf8').trim(), mode: statSync(marker).mode & 0o777, publications};
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
}

test('the real installer writes the same private pending file once for fresh and upgrade', () => {
    assert.deepEqual(runInstaller({first: 1}), {value: 'false', mode: 0o600, publications: 1});
    assert.deepEqual(runInstaller({first: 0}), {value: 'true', mode: 0o600, publications: 1});
    assert.deepEqual(runInstaller({first: 1, hadData: 1}), {value: 'true', mode: 0o600, publications: 1},
        'installer-first with old per-user data is an upgrade, matching the daemon');
    assert.deepEqual(runInstaller({first: 0, existing: 'false\n'}), {value: 'false', mode: 0o600, publications: 0});
});

test('the fresh installer publishes false with its directory and resumes fixed staging', () => {
    const publisher = publisherFunction();
    const settle = installerFunction();
    assert.match(publisher, /mv -T "\$staging" "\$DATA\/notchfolk"/);
    const run = retry => {
        const dir = mkdtempSync(join(tmpdir(), 'notchfolk-clock-date-publisher-'));
        try {
            const staging = join(dir, '.notchfolk-clock-date');
            if (retry) {
                mkdirSync(staging);
                writeFileSync(join(staging, 'clock-date-default'), 'false\n');
                chmodSync(join(staging, 'clock-date-default'), 0o600);
            }
            const script = `
                set -euo pipefail
                DATA=${JSON.stringify(dir)}
                FIRST=1
                HAD_DATA=0
                ${publisher}
                ${settle}
                publish_fresh_clock_date
                mkdir -p "$DATA/notchfolk"
                settle_clock_date "$FIRST" "$HAD_DATA"
            `;
            const result = spawnSync('bash', ['-c', script], {encoding: 'utf8'});
            assert.equal(result.status, 0, result.stderr);
            return {
                value: readFileSync(join(dir, 'notchfolk', 'clock-date-default'), 'utf8').trim(),
                mode: statSync(join(dir, 'notchfolk', 'clock-date-default')).mode & 0o777,
                staging: existsSync(staging),
            };
        } finally {
            rmSync(dir, {recursive: true, force: true});
        }
    };
    assert.deepEqual(run(false), {value: 'false', mode: 0o600, staging: false});
    assert.deepEqual(run(true), {value: 'false', mode: 0o600, staging: false});
});

test('the fresh installer preserves invalid staging instead of publishing it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-clock-date-invalid-publisher-'));
    try {
        const staging = join(dir, '.notchfolk-clock-date');
        mkdirSync(staging);
        writeFileSync(join(staging, 'keep'), 'do not delete');
        const script = `
            set -euo pipefail
            DATA=${JSON.stringify(dir)}
            FIRST=1
            HAD_DATA=0
            ${publisherFunction()}
            publish_fresh_clock_date
        `;
        const result = spawnSync('bash', ['-c', script], {encoding: 'utf8'});
        assert.notEqual(result.status, 0);
        assert.equal(readFileSync(join(staging, 'keep'), 'utf8'), 'do not delete');
        assert.equal(existsSync(join(dir, 'notchfolk', 'clock-date-default')), false);
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
});

test('the real compact clock clears a disabled date and restores the numeric date when enabled', () => {
    const tick = runInNewContext('({' + method(compact, '_tickClock() {') + '})._tickClock', {
        Format: {clockParts: () => ({time: '20:40', meridiem: ''}), numericDate: () => '22/12'},
    });
    const view = {
        _showsSong: false,
        _settings: {get_boolean: key => key === 'clock-date' && view.enabled},
        _clock: {text: ''},
        _restDate: {text: 'artist'},
        mapped: false,
        enabled: false,
    };
    tick.call(view);
    assert.equal(view._clock.text, '20:40');
    assert.equal(view._restDate.text, '');
    view.enabled = true;
    tick.call(view);
    assert.equal(view._restDate.text, '22/12');
});

test('the real compact visibility rule runs after song title settlement and has one owner', () => {
    const sync = runInNewContext('({' + method(compact, '_syncDateVisibility(recording) {') + '})._syncDateVisibility', {
        clockDateVisible,
    });
    const view = {
        _settings: {get_boolean: () => false},
        _showsSong: true,
        _karaokeActive: false,
        _isServiceDown: false,
        _restDate: {visible: false},
    };
    sync.call(view, false);
    assert.equal(view._restDate.visible, true, 'artist remains visible with clock-date off');
    view._showsSong = false;
    sync.call(view, false);
    assert.equal(view._restDate.visible, false);
    assert.equal([...compact.matchAll(/this\._restDate\.visible\s*=/g)].length, 1);
    assert.ok(compact.indexOf('this._showsSong =') < compact.indexOf('this._syncDateVisibility(recording);'));
    assert.match(compact, /changed::clock-date[\s\S]{0,160}this\._tickClock\(\);[\s\S]{0,80}this\._refresh\(\);/);
    assert.match(compact, /this\._settings\.disconnect\(this\._clockDateChanged\);/);
});

test('date width changes re-spread statuses after final visibility without disturbing the early measure', () => {
    const spread = runInNewContext('({' + method(compact, '_spreadStatuses(statuses) {') + '})._spreadStatuses', {
        px: value => value,
    });
    const side = () => ({
        children: [],
        visible: false,
        get_children() { return this.children; },
        add_child(item) { this.children.push(item); item.parent = this; },
        remove_child(item) { this.children = this.children.filter(child => child !== item); item.parent = null; },
        set_child_at_index(item, index) {
            this.children = this.children.filter(child => child !== item);
            this.children.splice(index, 0, item);
            item.parent = this;
        },
    });
    const item = width => ({
        width,
        visible: true,
        parent: null,
        get_preferred_width: () => [0, width],
        get_parent() { return this.parent; },
    });
    const status = item(20);
    const view = {
        _inBar: false,
        _statusItems: [status],
        _statusSignature: null,
        _statusIds: null,
        _placedByForce: false,
        _clockBox: item(40),
        _restDate: item(60),
        _privacyDots: item(0),
        _notificationStatus: null,
        _leftStatuses: side(),
        _rightStatuses: side(),
    };
    view._privacyDots.visible = false;
    spread.call(view, [status]);
    assert.equal(status.parent, view._leftStatuses);
    view._restDate.visible = false;
    spread.call(view, [status]);
    assert.equal(status.parent, view._rightStatuses, 'the same status set must respond to the date width');
    const first = compact.indexOf('this._spreadStatuses(statuses);');
    const settled = compact.indexOf('this._syncDateVisibility(recording);');
    const last = compact.lastIndexOf('this._spreadStatuses(statuses);');
    assert.ok(first < settled && last > settled, 'an early measure and a final spread both remain');
});

test('the real controller retries without a probe, then consumes a pending file once', () => {
    let reads = 0;
    let probeReads = 0;
    let probe = null;
    const writes = [];
    const settle = runInNewContext('({' + method(controller, '_settleClockDate() {') + '})._settleClockDate', {
        CLOCK_DATE_PROBE_SCHEMA: 'org.gnome.shell.extensions.notchfolk.clock-date-probe',
        GLib: {
            get_user_data_dir: () => '/data',
            build_filenamev: parts => parts.join('/'),
            file_get_contents: path => {
                reads++;
                assert.equal(path, '/data/notchfolk/clock-date-default');
                return [true, new TextEncoder().encode('true\n')];
            },
            file_set_contents: (path, contents) => writes.push([path, contents]),
        },
        TextDecoder,
        parseClockDateState,
        settleClockDate,
    });
    const settings = fakeSettings();
    const view = {
        _settings: settings,
        _extension: {
            getSettings(id) {
                probeReads++;
                assert.equal(id, 'org.gnome.shell.extensions.notchfolk.clock-date-probe');
                return probe;
            },
        },
    };
    settle.call(view);
    assert.equal(settings.state.saved, null);
    assert.equal(view._clockDateSettled, false);
    assert.deepEqual(writes, []);

    probe = noAdministeredDefault();
    settle.call(view);
    assert.equal(settings.state.saved, true);
    assert.equal(view._clockDateSettled, true);
    assert.deepEqual(writes, [['/data/notchfolk/clock-date-default', 'settled\n']]);
    settle.call(view);
    assert.equal(reads, 2, 'a settled controller does not re-read for every daemon interface');
    assert.equal(probeReads, 2, 'a missing probe is retried, then cached');
    assert.equal(writes.length, 1);
    assert.match(controller, /daemon\.connect\('running-changed', \(\) => \{[\s\S]{0,100}this\._settleClockDate\(\);/);
    assert.match(controller, /daemon\.connect\('appeared', \(_daemon, name\) => \{[\s\S]{0,100}this\._settleClockDate\(\);/);
});

test('the real controller contains settlement errors and retries later', () => {
    let attempts = 0;
    const settle = runInNewContext('({' + method(controller, '_settleClockDate() {') + '})._settleClockDate', {
        CLOCK_DATE_PROBE_SCHEMA: 'org.gnome.shell.extensions.notchfolk.clock-date-probe',
        GLib: {
            get_user_data_dir: () => '/data',
            build_filenamev: parts => parts.join('/'),
            file_get_contents: () => [true, new TextEncoder().encode('true\n')],
            file_set_contents: () => assert.fail('the stub owns settlement'),
        },
        TextDecoder,
        parseClockDateState,
        settleClockDate: () => {
            attempts++;
            if (attempts === 1)
                throw new Error('broken probe');
            return 'settled';
        },
    });
    const view = {_settings: fakeSettings(), _clockDateProbe: noAdministeredDefault()};
    assert.doesNotThrow(() => settle.call(view));
    assert.equal(view._clockDateSettled, false);
    settle.call(view);
    assert.equal(attempts, 2);
    assert.equal(view._clockDateSettled, true);
});

test('schema and preview decisions need only the public clock-date key', () => {
    const key = schema.match(/<key name="clock-date"[\s\S]*?<\/key>/)?.[0] ?? '';
    assert.match(key, /<default>false<\/default>/);
    const probe = schema.match(/<schema id="org\.gnome\.shell\.extensions\.notchfolk\.clock-date-probe"[\s\S]*?<\/schema>/)?.[0] ?? '';
    assert.match(probe, /path="\/org\/gnome\/shell\/extensions\/notchfolk\/"/);
    assert.match(probe, /<key name="clock-date" type="b">[\s\S]*?<default>true<\/default>/);
    assert.equal(schema.includes('name="clock-date-settled"'), false);
    assert.equal(prefs.includes('clock-date-settled'), false, 'reset needs no GSettings migration marker');
    assert.ok(prefs.includes("switchRow(settings, 'clock-date'"));
    assert.equal(Object.hasOwn(PREVIEWS, 'clock-date'), true);
    assert.equal(PREVIEWS['clock-date'], null);
    assert.equal(Object.hasOwn(PREVIEWS, 'clock-date-settled'), false);
});
