// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

// Split pills, ported from upstream (3f459e2 and the final files, main 920330e): with the Pill shape, a second and
// third activity at once, and an active timer on its own, take round capsules beside the island rather than its right
// end; the capsules part once the island rests, joined at first as a drop pinching in two. The Notch shape keeps them
// in the island. This checks the wiring end to end, read from the sources as text (GNOME is not needed): the schema key, the
// Settings row (offered for the pill shape only), the controller passing the capsules' width to the island (on every
// display, mirrors included), the compact view's `split`/`splitWidth` and capsule signs, and the shape, glass and glow
// shaders that draw the capsules. `node --test tests/extension/*.test.js`.

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

import {capsuleActivities} from '../../gnome-extension/src/barRules.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../gnome-extension');
const read = name => readFileSync(resolve(root, name), 'utf8');
const schema = read('schemas/org.gnome.shell.extensions.notchfolk.gschema.xml');
const prefs = read('prefs.js');
const controller = read('src/controller.js');
const compact = read('src/compact.js');
const island = read('src/island.js');
const glass = read('src/glass.js');
const glow = read('src/glow.js');

/** The `<key name="…">` element's body, from its tag to `</key>`. */
function keyBody(name) {
    const start = schema.indexOf(`<key name="${name}"`);
    assert.notEqual(start, -1, `schema has no key ${name}`);
    const close = schema.indexOf('</key>', start);
    assert.notEqual(close, -1, `schema key ${name} never closes`);
    return schema.slice(start, close);
}

test('split-pills is in the schema, off by default', () => {
    const body = keyBody('split-pills');
    assert.ok(/<key name="split-pills" type="b">/.test(body), 'split-pills is not a boolean key');
    assert.ok(/<default>false<\/default>/.test(body), 'split-pills is not off by default');
});

test('Settings offers the row, for the pill shape only', () => {
    assert.ok(prefs.includes("switchRow(settings, 'split-pills'"), 'prefs.js offers no Split pills row');
    // The row shows with the pill shape and hides with the notch, as the notch keeps every activity in the island.
    assert.ok(/split\.visible = !notch/.test(prefs), 'the Split pills row is not gated on the pill shape');
});

test('the controller reads the setting, tells every compact view, and passes the capsules\' width to the island', () => {
    assert.ok(controller.includes("changed::split-pills"), 'controller.js never reacts to split-pills');
    assert.ok(controller.includes("get_boolean('split-pills')"), 'controller.js never reads split-pills');
    // The closed island and its copies on the other displays both get it (the mirrors' compact views).
    assert.ok(/compact\.split = this\._settings\.get_boolean\('split-pills'\)/.test(controller),
        'controller.js never sets compact.split');
    assert.ok(controller.includes('this._mirrors.map(mirror => mirror.compact)'),
        'the split setting does not reach the mirrors');
    // The pill's shape carries the capsules' width; the notch's does not (the notch keeps them in the island).
    assert.ok(/split: compact\.splitWidth/.test(controller), 'the pill shape never passes splitWidth to the island');
});

test('startup applies Split pills and the canonical pill shape before the first compact morph', () => {
    const start = controller.indexOf('    _buildInitialIsland() {');
    const end = controller.indexOf('    // The bar and all views are ready;', start);
    assert.ok(start >= 0 && end > start, 'the initial island builder exists');
    const initial = controller.slice(start, end);
    const morph = initial.indexOf('this._island.morph(size, this._compact)');
    assert.ok(morph >= 0, 'the initial compact morph exists');
    const setup = initial.slice(0, morph);
    const split = setup.indexOf("this._compact.split = this._settings.get_boolean('split-pills')");
    const shape = setup.indexOf('const size = this._compactShape(this._compact, this._onBar)');
    assert.ok(split >= 0, 'the first compact view never receives the saved Split pills choice');
    assert.ok(shape >= 0, 'the first compact view bypasses the canonical pill shape and capsule width');
    assert.ok(split < shape, 'Split pills must be set before the pill setter refreshes activities');
});

test('the compact view has split/splitWidth and caps activities only for the pill', () => {
    assert.ok(/set split\(enabled\)/.test(compact), 'compact.js has no split setter');
    assert.ok(/get splitWidth\(\)/.test(compact), 'compact.js has no splitWidth');
    // Capsules only with Split pills on and the pill shape; the activities keep their priority order.
    assert.ok(/this\._pill && this\._split/.test(compact), 'the capsules are not gated on the pill shape and the setting');
    assert.ok(compact.includes('capsuleActivities(activities, splitting)'), 'the compact view does not use the tested capsule rule');
    assert.ok(compact.includes("pomodoro.phase !== 'idle'"), 'an idle timer must not become an activity');
    assert.ok(compact.includes("recording && 'recording'") && compact.includes("onCall && shows('calls') && 'call'") &&
        compact.includes("hasTrack && 'music'") && compact.includes("timerActive && shows('timer') && 'timer'"),
    'the activities lost their priority order (recording, call, music, timer)');
    // A second and a third activity's own signs, and the capsules holding them.
    for (const sign of ['_secondRing', '_secondArt', '_secondPhone', '_thirdRing', '_thirdArt'])
        assert.ok(compact.includes(sign), `compact.js has no ${sign}`);
    assert.ok(/_putIn\(capsule, sign\)/.test(compact), 'compact.js has no _putIn');
    assert.ok(/_placeCapsules\(\)/.test(compact), 'compact.js has no _placeCapsules');
    // The island's width grows by the capsules' width (and their gap) only while capsules show.
    assert.ok(/this\.splitWidth \? this\.splitWidth \+ px\(12\) : 0/.test(compact),
        'preferredWidth does not grow by the capsules\' width');
});

test('an active timer on its own takes a capsule only when Split pills is on', () => {
    assert.deepEqual(capsuleActivities(['timer'], true), ['timer']);
    assert.deepEqual(capsuleActivities(['timer'], false), []);
    assert.deepEqual(capsuleActivities([], true), [], 'an idle timer has no activity to capsule');
});

test('capsules keep activity priority and hold at most two', () => {
    assert.deepEqual(capsuleActivities(['music', 'timer'], true), ['timer']);
    assert.deepEqual(capsuleActivities(['call', 'music', 'timer'], true), ['music', 'timer']);
    assert.deepEqual(capsuleActivities(['recording', 'call', 'music', 'timer'], true), ['call', 'music']);
    assert.deepEqual(capsuleActivities(['music'], true), [], 'music alone stays in the main pill');
});

test('the compact view keeps its main pill centred with zero, one or two capsules', () => {
    const monitor = {x: 1280, width: 1280};
    const mainWidth = 206;
    const screenX = runInNewContext(`({${island.match(/    _screenX\(view\) \{[^}]+\}/)[0]}})._screenX`);
    for (const splitOverhang of [0, 36, 72]) {
        const view = {width: mainWidth + splitOverhang, splitOverhang};
        const left = screenX.call({_monitor: monitor}, view);
        assert.equal(left + mainWidth / 2, monitor.x + monitor.width / 2);
    }
});

test('the island draws the capsules and parts them once it rests', () => {
    assert.ok(island.includes('const SPLIT_PART_MS = 320;'), 'island.js has no SPLIT_PART_MS');
    assert.ok(island.includes('const SPLIT_GOO = 10;'), 'island.js has no SPLIT_GOO');
    assert.ok(island.includes('const SPLIT = `'), 'island.js has no SPLIT shader snippet');
    // Only the shape's own shader carries the split outline; the mask and the glow never split.
    assert.ok(island.includes('SHAPE_CODE, outline(SPLIT)'), 'ShapeFill does not carry the split outline');
    assert.ok(island.includes("const OUTLINE = outline('');"), 'the shared outline is not the never-split one');
    assert.ok(/get _splitEnd\(\)/.test(island) && /get _splitGoo\(\)/.test(island) && /_partSplit\(\)/.test(island),
        'island.js has no _splitEnd/_splitGoo/_partSplit');
    // The morph takes the capsules' width, and the shape shader gets it (corner.z) and the goo (pill.z) and the
    // split flag (pill.w).
    assert.ok(island.includes('const split = size.split ?? 0;'), 'morph never reads size.split');
    assert.ok(island.includes('corner: [radius, shoulder, this._splitEnd, px(SPLIT_PILL_GAP)]'),
        'the shape shader never gets the capsules\' width');
    assert.ok(island.includes('pill: [crown, gap, this._splitGoo, this._splitEnd ? 1 : 0]'),
        'the shape shader never gets the goo and the split flag');
    // The glass backdrop is cut to the capsules too.
    assert.ok(island.includes('split: this._splitEnd, separation: px(SPLIT_PILL_GAP), goo: this._splitGoo'),
        'the glass backdrop never gets the split shape');
});

test('the glass and glow shaders carry the split uniforms', () => {
    assert.ok(glass.includes("'split', 'separation', 'goo'"), 'glass.js SHAPE has no split/separation/goo');
    assert.ok(/if \(split > 0\.0\)/.test(glass), 'glass.js has no split branch');
    assert.ok(/drop = 0, split = 0, separation = 0, goo = 0/.test(glass), 'glass.js place() takes no split shape');
    // The glow's pill uniform is a vec4, as the island sets it (crown, gap, 0, 0); the glow never splits.
    assert.ok(glow.includes("['pill', 4]"), 'glow.js RIM_UNIFORMS pill is not a vec4');
    assert.ok(island.includes('pill: [box.crown, box.gap, 0, 0]'), 'the glow is not given a plain pill');
});

test('a capsuled, muted call keeps its mute state on the main body\'s right end', () => {
    // The call's chip carries `_micOff`; when Split pills moves the call into a capsule the whole chip leaves the
    // sides, and with it the mute state. Upstream keeps a mic-off sign on its right end; NotchFolk keeps the same
    // state visible through a dedicated sign on the main body's right end (`_right`), shown only for a capsuled,
    // muted call so the chip's own inline `_micOff` is not duplicated.
    assert.ok(/_splitMicOff = new St\.Icon\(\{gicon: icon\('notchfolk-mic-off-symbolic'\)[^}]*style_class: 'notchfolk-call-muted'/.test(compact),
        'no dedicated mic-off sign for a capsuled call');
    assert.ok(/this\._right\.add_child\(this\._splitMicOff\)/.test(compact),
        'the capsuled call\'s mic-off sign is not on the main body\'s right end');
    assert.ok(!/this\._secondary\.add_child\(this\._splitMicOff\)|this\._tertiary\.add_child\(this\._splitMicOff\)/.test(compact),
        'the mic-off sign must not hide inside a capsule holder');
    // Shown exactly when the call is capsuled and muted; the chip's own inline `_micOff` is unchanged.
    assert.ok(/_splitMicOff\.visible = capsuled\.includes\('call'\) && this\._call\.muted/.test(compact),
        'the mic-off sign is not gated on a capsuled, muted call');
    assert.ok(/this\._micOff\.visible = onCall && this\._call\.muted;/.test(compact),
        'the chip\'s own inline mic-off behavior changed');
    // The island's width accounts for the sign, and it is sized with the other call signs.
    assert.ok(/_musicStatus, this\._splitMicOff\]\.filter\(item => item\.visible\)/.test(compact),
        'preferredWidth does not measure the capsuled call\'s mic-off sign');
    assert.ok(/_callIcon\.icon_size = this\._micOff\.icon_size = this\._splitMicOff\.icon_size = iconSize\(size\.call\)/.test(compact),
        'the mic-off sign is not sized with the call signs through Text Size');

    // The gating truth table: the sign shows only for a capsuled, muted call; a call that stays in the island
    // keeps its mute state in the chip instead.
    const showsSplitMicOff = (capsuled, muted) => capsuled.includes('call') && muted;
    assert.equal(showsSplitMicOff(['call', 'music'], true), true, 'capsuled and muted: the sign must show');
    assert.equal(showsSplitMicOff(['call', 'music'], false), false, 'capsuled but not muted: no sign');
    assert.equal(showsSplitMicOff(['music', 'timer'], true), false, 'call not capsuled: the chip shows the mute state');
    assert.equal(showsSplitMicOff([], true), false, 'split off: the chip shows the mute state');
});
