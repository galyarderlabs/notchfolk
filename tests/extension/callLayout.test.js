// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');
const source = read('src/pages/call.js');
function method(signature) {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `missing method: ${signature}`);
    const end = source.indexOf('\n    }', start);
    assert.notEqual(end, -1, `unclosed method: ${signature}`);
    return source.slice(start, end + 6);
}

test('call update puts the app subtype below the name and keeps the fallback icon', () => {
    const enabled = [];
    const context = {
        icon: value => value,
        swapIcon: (sign, gicon) => { sign.gicon = gicon; },
        setEnabled: (button, value) => enabled.push(value),
    };
    const update = runInNewContext(`({${method('_update() {')}})._update`, context);
    const classes = new Set();
    const page = {
        _available: true,
        _call: {
            active: true, name: 'Weekly sync', video: true, muted: false, window: null,
            app: {get_name: () => 'Chrome'}, gicon: null,
        },
        _appIcon: {}, _name: {}, _kind: {},
        _mute: {
            sign: {}, text: {},
            button: {child: {}, add_style_pseudo_class: name => classes.add(name), remove_style_pseudo_class: name => classes.delete(name)},
        },
        _show: {button: {}}, _previewButton: {}, _preview: {update() {}},
        _previewSource: () => ({}), _tick() {}, emit() {},
    };
    update.call(page);
    assert.equal(page._name.text, 'Weekly sync');
    assert.equal(page._kind.text, 'Video call · Chrome');
    assert.equal(page._gicon, 'notchfolk-phone-symbolic');
    assert.equal(page._mute.sign.gicon, 'notchfolk-mic-symbolic');
    assert.deepEqual(enabled, [true]);
    page._call.app.get_name = () => 'Weekly sync';
    update.call(page);
    assert.equal(page._kind.text, 'Video call');
});

test('call controls are labelled pills and Open call has its green style', () => {
    class Box {
        constructor(params = {}) { Object.assign(this, params); this.children = []; }
        add_child(child) { this.children.push(child); }
    }
    class Button {
        constructor(params) { Object.assign(this, params); }
    }
    const context = {
        St: {BoxLayout: Box, Button, Icon: class { constructor(params) { Object.assign(this, params); } }},
        Clutter: {ActorAlign: {CENTER: 2}},
        iconSize: value => value, icon: value => value,
        label: (text, style_class, params = {}) => ({text, style_class, ...params}),
        soundOnClick() {},
        pressable: button => button,
    };
    const control = runInNewContext(`({${method('_control(iconName, caption, onClick, styleClass = \'\') {')}})._control`, context);
    const result = control.call({}, 'notchfolk-open-symbolic', 'Open call', () => {}, 'notchfolk-call-open');
    assert.equal(result.text.text, 'Open call');
    assert.equal(result.sign.gicon, 'notchfolk-open-symbolic');
    assert.match(result.button.style_class, /notchfolk-call-open/);
    assert.equal(result.button.child.children.length, 2);
    assert.ok(source.includes("this._control('notchfolk-open-symbolic', 'Open call'"));
    assert.ok(source.includes('controls.add_child(this._mute.button)'));
    assert.ok(source.includes('controls.add_child(this._show.button)'));
});

test('leaving the call page restores the placeholder icon without the removed header icon', () => {
    const deactivate = runInNewContext(`({${method('onDeactivate() {')}}).onDeactivate`, {});
    let shown = null;
    const page = {_gicon: 'phone-icon', _preview: {update: value => { shown = value; }}};
    deactivate.call(page);
    assert.equal(shown.gicon, 'phone-icon');
    assert.deepEqual(Object.keys(shown), ['gicon']);
});

test('call styling includes the window frame and green Open call in every look', () => {
    const css = read('stylesheet.css');
    for (const selector of ['.notchfolk-call-frame-bar', '.notchfolk-call-frame-dot', '.notchfolk-call-frame-body',
        '.notchfolk-call-control.notchfolk-call-open', '.notchfolk-call-duration'])
        assert.ok(css.includes(selector), `missing ${selector}`);
    assert.ok(css.includes('.notchfolk-call-duration { font-size: 17px;'));
    assert.ok(css.includes('#notchfolkIsland.notchfolk-translucent .notchfolk-call-control.notchfolk-call-open'));
    assert.equal(css.includes('.notchfolk-call-status {'), false);
});
