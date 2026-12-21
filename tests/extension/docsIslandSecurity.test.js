// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../../docs/island/island.js', import.meta.url), 'utf8');

test('page captions keep tab text as text instead of interpreting it as HTML', () => {
    const listeners = [];
    const caption = {
        children: [],
        set innerHTML(value) {
            throw new Error(`HTML sink reached: ${value}`);
        },
        replaceChildren(...nodes) {
            this.children = nodes;
        },
        append(...nodes) {
            this.children.push(...nodes);
        },
    };
    const pages = {dataset: {}, querySelector() { return null; }};
    const document = {
        readyState: 'loading',
        addEventListener(type, handler) {
            if (type === 'click') listeners.push(handler);
        },
        getElementById(id) {
            return id === 'nfk-pages-slot' ? pages : null;
        },
        querySelector(selector) {
            return selector === '.page-in' ? caption : null;
        },
        createElement(tag) {
            return {tag, className: '', textContent: ''};
        },
        createTextNode(text) {
            return {textContent: text};
        },
    };
    vm.runInNewContext(source, {window: {}, document, console, setTimeout, clearTimeout, setInterval, clearInterval});

    const payload = '<img src=x onerror=alert(1)>';
    const tab = {textContent: `music ${payload}`};
    listeners[0]({target: {closest() { return tab; }}});

    assert.equal(caption.children.length, 2);
    assert.equal(caption.children[0].className, 'font-semibold text-white');
    assert.equal(caption.children[0].textContent, 'music.');
    assert.equal(caption.children[1].textContent, ` ${payload}`);
});
