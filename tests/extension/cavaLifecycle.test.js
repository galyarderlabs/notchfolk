// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

import {LEVELS, buildConfig, parseFrame} from '../../gnome-extension/src/cavaCore.js';

function loadCava() {
    const processes = [];
    const timeouts = new Map();
    let nextTimeout = 1;
    let now = 1000;

    class FakeProcess {
        constructor(argv) {
            this.argv = argv;
            this.cancelled = false;
            this.forceExited = false;
            this.nextLine = null;
            processes.push(this);
        }

        get_stdout_pipe() {
            return this;
        }

        wait_async(_cancellable, callback) {
            this.waitCallback = callback;
        }

        force_exit() {
            this.forceExited = true;
        }

        emitLine(line) {
            if (this.cancelled || !this.readCallback)
                return;
            this.nextLine = line;
            const callback = this.readCallback;
            callback(this, {});
        }

        exit() {
            this.waitCallback?.(this);
        }
    }

    class FakeStream {
        constructor({base_stream}) {
            this.process = base_stream;
        }

        read_line_async(_priority, cancellable, callback) {
            this.process.cancelled = cancellable.cancelled;
            this.process.readCallback = callback;
        }

        read_line_finish_utf8() {
            return [this.process.nextLine];
        }
    }

    class FakeCancellable {
        constructor() {
            this.cancelled = false;
        }

        cancel() {
            this.cancelled = true;
        }
    }

    const GLib = {
        PRIORITY_DEFAULT: 0,
        SOURCE_REMOVE: false,
        FileTest: {EXISTS: 1},
        find_program_in_path: () => '/usr/bin/cava',
        get_monotonic_time: () => now,
        get_user_runtime_dir: () => '/runtime',
        build_filenamev: parts => parts.join('/'),
        mkdir_with_parents: () => {},
        file_test: () => true,
        timeout_add: (_priority, ms, callback) => {
            const id = nextTimeout++;
            timeouts.set(id, {ms, callback});
            return id;
        },
        source_remove: id => timeouts.delete(id),
    };
    const Gio = {
        SubprocessFlags: {STDOUT_PIPE: 1, STDERR_SILENCE: 2},
        Subprocess: {new: argv => new FakeProcess(argv)},
        DataInputStream: FakeStream,
        Cancellable: FakeCancellable,
    };
    const source = readFileSync(new URL('../../gnome-extension/src/cava.js', import.meta.url), 'utf8')
        .replace(/^import .*;\n/gm, '')
        .replaceAll('export ', '');
    const context = {
        Gio,
        GLib,
        buildConfig,
        parseFrame,
        TextEncoder,
        console: {warn: () => {}},
    };
    runInNewContext(`${source}\nglobalThis.api = {
        CavaSource,
        listen: typeof listen === 'function' ? listen : null,
        unlisten: typeof unlisten === 'function' ? unlisten : null,
    };`, context);
    return {
        api: context.api,
        processes,
        timeouts,
        advance: ms => (now += ms * 1000),
        fireTimeout: id => {
            const timer = timeouts.get(id);
            assert.ok(timer, `missing timeout ${id}`);
            timeouts.delete(id);
            timer.callback();
        },
        fireTimeouts: () => {
            for (const id of [...timeouts.keys()]) {
                const timer = timeouts.get(id);
                timeouts.delete(id);
                timer.callback();
            }
        },
    };
}

const frame = () => Array.from({length: LEVELS}, (_, i) => i * 5).join(';') + ';';

test('a cava that exits after valid frames restarts after five seconds', () => {
    const {api, processes, timeouts, fireTimeout} = loadCava();
    const frames = [];
    const source = new api.CavaSource(levels => frames.push(levels));
    source.start();
    assert.equal(processes.length, 1);
    processes[0].emitLine(frame());
    processes[0].exit();
    assert.equal(source.running, false);
    assert.equal(frames.at(-1), null);
    assert.equal(timeouts.size, 1);
    const [id, timer] = [...timeouts.entries()][0];
    assert.equal(timer.ms, 5000);
    source.start();
    assert.equal(processes.length, 1, 'a repeated want does not bypass the restart delay');
    assert.equal(timeouts.size, 1);
    fireTimeout(id);
    assert.equal(processes.length, 2);
    assert.equal(source.running, true);
    source.destroy();
});

test('stop cancels a pending restart and ignores the old process output', () => {
    const {api, processes, timeouts, fireTimeouts} = loadCava();
    const frames = [];
    const source = new api.CavaSource(levels => frames.push(levels));
    source.start();
    processes[0].emitLine(frame());
    processes[0].exit();
    assert.equal(timeouts.size, 1);
    source.stop();
    assert.equal(timeouts.size, 0);
    const count = frames.length;
    processes[0].emitLine(frame());
    fireTimeouts();
    assert.equal(processes.length, 1);
    assert.equal(frames.length, count);
    source.destroy();
});

test('closed islands share one cava and the last unlisten stops it', () => {
    const {api, processes} = loadCava();
    assert.equal(typeof api.listen, 'function');
    assert.equal(typeof api.unlisten, 'function');
    const first = [];
    const second = [];
    const onFirst = levels => first.push(levels);
    const onSecond = levels => second.push(levels);
    api.listen(onFirst);
    api.listen(onSecond);
    assert.equal(processes.length, 1);
    processes[0].emitLine(frame());
    assert.deepEqual(first.at(-1), parseFrame(frame()));
    assert.deepEqual(second.at(-1), parseFrame(frame()));
    api.unlisten(onFirst);
    assert.equal(first.at(-1), null);
    assert.equal(processes[0].forceExited, false);
    api.unlisten(onSecond);
    assert.equal(second.at(-1), null);
    assert.equal(processes[0].forceExited, true);
    api.listen(onFirst);
    assert.equal(processes.length, 2);
    api.unlisten(onFirst);
});

test('a process with no frames still tries the next sound server without a restart timer', () => {
    const {api, processes, timeouts, advance} = loadCava();
    const source = new api.CavaSource(() => {});
    source.start();
    processes[0].exit();
    assert.equal(processes.length, 2);
    assert.match(processes[1].argv[2], /pulse\.conf$/);
    assert.equal(timeouts.size, 0);
    processes[1].exit();
    assert.equal(processes.length, 2);
    source.start();
    assert.equal(processes.length, 2);
    advance(60 * 1000);
    source.start();
    assert.equal(processes.length, 3);
    source.destroy();
});
