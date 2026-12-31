// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../../gnome-extension/desktop/control-center/controlCenterPanel.js',
    import.meta.url), 'utf8');

test('Control Center restores interactive sizes and keeps older default-sized tiles readable', () => {
    const constants = source.match(/^const (?:CUSTOM_LAYOUT_SIZE_VERSION|BUILTIN_GRID_BASE_ROWS|CUSTOM_COLUMNS|DEFAULT_SPAN_W|DEFAULT_SPAN_H|MAX_CUSTOM_SPAN_H|CUSTOM_LAYOUT_KEY) = .+;$/gm);
    const methods = ['_loadLayout', '_saveLayout'].map(name => {
        const start = source.indexOf(`    ${name}() {`);
        return source.slice(start, source.indexOf('\n    }', start) + 6);
    });
    const layoutMethods = runInNewContext(`${constants.join('\n')}
        Math.clamp = (value, min, max) => Math.min(max, Math.max(min, value));
        ({${methods.join(',')}})`);
    let entries = [JSON.stringify({t: 'Older tile', x: 2, y: 6, w: 3, h: 2, v: 4})];
    const settings = {get_strv: () => entries, set_strv: (_key, value) => entries = value};
    const before = {_settings: settings, _desired: new Set(['Older tile'])};
    const layout = layoutMethods._loadLayout.call(before);
    assert.equal(layout.get('Older tile').w, 2);
    assert.equal(layout.get('Older tile').h, 1);
    layout.set('Older tile', {x: 3, y: 6, w: 1, h: 2});
    layoutMethods._saveLayout.call({...before, _layout: layout});
    const saved = layoutMethods._loadLayout.call(before).get('Older tile');
    assert.equal(saved.x, 3);
    assert.equal(saved.y, 6);
    assert.equal(saved.w, 1);
    assert.equal(saved.h, 2);
});
