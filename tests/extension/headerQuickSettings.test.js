// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../gnome-extension/${path}`, import.meta.url), 'utf8');

function method(source, signature) {
    const start = source.indexOf(`    ${signature} {`);
    assert.ok(start >= 0, `${signature} is missing`);
    const end = source.indexOf('\n    }', start);
    assert.ok(end > start, `${signature} has no end`);
    return source.slice(start, end + '\n    }'.length);
}

function threeDotsVisible({standalone = false, controlCenter = false}) {
    const source = read('src/expanded.js');
    const api = runInNewContext(`({${method(source, '_syncQuickSettingsButton()')}})`, {});
    const button = {visible: null};
    const settings = {
        get_boolean: key => key === 'standalone-island' ? standalone
            : key === 'desktop-control-center' ? controlCenter : false,
    };
    const view = {...api, quickSettingsButton: button, _settings: settings};
    view._syncQuickSettingsButton();
    return button.visible;
}

test('the header three-dot Quick Settings button is gone with Control Center enabled', () => {
    assert.equal(threeDotsVisible({standalone: false, controlCenter: true}), false);
    assert.equal(threeDotsVisible({standalone: false, controlCenter: false}), false);
});

test('standalone mode keeps its header Quick Settings button', () => {
    assert.equal(threeDotsVisible({standalone: true, controlCenter: false}), true);
    assert.equal(threeDotsVisible({standalone: true, controlCenter: true}), true);
});

test('the settings gear and neighboring header controls are preserved', () => {
    const expanded = read('src/expanded.js');
    for (const kept of [
        "this._privacyDots = new PrivacyDots();",
        "this._headerBars = new Bars({height: 14});",
        "this._pinButton = iconButton('view-pin-symbolic'",
        "this._micButton = iconButton('notchfolk-sparkle-symbolic'",
        "const settings = iconButton('notchfolk-settings', 'notchfolk-button-flat notchfolk-header-settings',",
        "() => this.emit('settings-requested')",
        'status.add_child(settings);',
    ])
        assert.ok(expanded.includes(kept), `missing preserved header control: ${kept}`);
});

test('Quick Settings and Control Center entry points still work without the header three-dot button', () => {
    const controller = read('src/controller.js');
    assert.ok(controller.includes("this._expanded.connect('quick-settings-requested', () => {"));
    assert.ok(controller.includes('this._extension._desktopIntegrations?.toggleControlCenter()'));
    assert.ok(controller.includes('Main.panel.toggleQuickSettings?.()'));
    assert.ok(read('src/quickSettings.js').includes('this._button = this._expanded.quickSettingsButton;'));

    const controlCenter = read('desktop/control-center/controlCenter.js');
    assert.ok(controlCenter.includes('Main.panel.addToStatusArea(this.role, this.#panel, 0, \'right\');'));
    assert.ok(controlCenter.includes('toggleControlCenter() {'));
});
