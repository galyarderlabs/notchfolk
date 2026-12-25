// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lineIndexAt, msUntilLineAt, msUntilSecondTurnsAt, positionMsAt} from '../../gnome-extension/src/playbackRules.js';
import {createIslandStore} from '../../docs/island/demo/store.js';
import {availablePages} from '../../docs/island/demo/pages.js';
import {mediaSample, mediaView} from '../../docs/island/demo/media.js';
import {nextClockDelay} from '../../docs/island/demo/clock.js';
import {FIXTURE_NOW_MS, createInitialState} from '../../docs/island/demo/fixtures.js';
import {PAGES, mount} from '../../docs/island/real.js';
import {createDemoContext} from '../../docs/island/demo/runtime.js';
import {MARKUP_ACTIONS, assertControlMarkup} from '../../docs/island/demo/actions.js';
import {resolveAssetReferences} from '../../docs/island/demo/assets.js';
import {assetManifest} from '../asset-manifest.mjs';

const context = {assetUrl: name => `/assets/${name}`, guardControls: true};

function node(dataset = {}) {
  const classes = new Set();
  return {
    dataset, style: {}, attributes: {}, value: 0, disabled: false, innerHTML: '', textContent: '', classes,
    classList: {toggle: (name, force) => force ? classes.add(name) : classes.delete(name)},
    setAttribute(name, value) { this.attributes[name] = String(value); },
    removeAttribute(name) { delete this.attributes[name]; },
    getAttribute(name) { return this.attributes[name] ?? null; },
  };
}

function root(selectors = {}, lists = {}) {
  return {
    innerHTML: 'unchanged',
    querySelector: selector => selectors[selector] ?? null,
    querySelectorAll: selector => lists[selector] ?? [],
  };
}

test('playback position is rate aware, clamped, and explicit about time', () => {
  const sample = {available: true, status: 'Playing', position_us: 10_000_000,
    length_us: 20_000_000, sampled_at_ms: 1000, rate: 2};
  assert.equal(positionMsAt(sample, 3000), 14_000);
  assert.equal(positionMsAt({...sample, position_us: 19_000_000}, 3000), 20_000);
  assert.equal(positionMsAt({...sample, status: 'Paused'}, 3000), 10_000);
});

test('lyric search and deadlines use the same sample', () => {
  const lines = [{time_ms: 0}, {time_ms: 1000}, {time_ms: 5000}];
  assert.equal(lineIndexAt(lines, 1000), 1);
  assert.equal(lineIndexAt(lines, -1), -1);
  const sample = {available: true, status: 'Playing', position_us: 0,
    length_us: 10_000_000, sampled_at_ms: 0, rate: 1};
  assert.equal(msUntilLineAt(sample, lines, 0, 0), 1000);
  assert.equal(msUntilSecondTurnsAt(sample, 0), 1000);
});

test('transport, seek, modes, and paused dismiss are local transitions', () => {
  const store = createIslandStore();
  assert.equal(store.getState().media.status, 'Playing');
  store.dispatch({type: 'media/play-pause', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.status, 'Paused');
  store.dispatch({type: 'media/seek', value: 0.5, nowMs: FIXTURE_NOW_MS});
  assert.equal(mediaView(store.getState(), FIXTURE_NOW_MS).positionMs,
    store.getState().media.tracks[0].lengthMs / 2);
  store.dispatch({type: 'media/mode', mode: 'lyrics', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.mode, 'lyrics');
  store.dispatch({type: 'media/mode', mode: 'lyrics', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.mode, 'player');
  store.dispatch({type: 'media/dismiss', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.dismissed, true);
  assert.equal(availablePages(store.getState()).includes('music'), false);
  assert.equal(store.getState().page, 'home');
  store.dispatch({type: 'media/restore', openPage: true, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.dismissed, false);
  assert.equal(store.getState().media.status, 'Playing');
  assert.equal(store.getState().media.mode, 'lyrics');
  assert.equal(store.getState().page, 'music');
});

test('previous, next, and choose wrap only over fixture tracks', () => {
  const store = createIslandStore();
  store.dispatch({type: 'media/next', nowMs: FIXTURE_NOW_MS + 1000});
  assert.equal(store.getState().media.trackIndex, 1);
  assert.equal(store.getState().media.positionMs, 0);
  assert.equal(store.getState().media.sampledAtMs, FIXTURE_NOW_MS + 1000);
  assert.equal(store.getState().media.status, 'Playing');
  store.dispatch({type: 'media/previous', nowMs: FIXTURE_NOW_MS + 2000});
  assert.equal(store.getState().media.trackIndex, 0);
  store.dispatch({type: 'media/choose', id: 'demo-b-side', nowMs: FIXTURE_NOW_MS + 3000});
  assert.equal(store.getState().media.trackIndex, 1);
  assert.equal(store.getState().media.positionMs, 0);
  const before = store.getState();
  store.dispatch({type: 'media/choose', id: 'missing', nowMs: FIXTURE_NOW_MS + 4000});
  assert.equal(store.getState(), before);
  store.dispatch({type: 'media/next', nowMs: FIXTURE_NOW_MS + 5000});
  assert.equal(store.getState().media.trackIndex, 0);
});

test('volume, output, mute, karaoke, and lyric activation validate fixture input', () => {
  const store = createIslandStore();
  store.dispatch({type: 'media/set-volume', value: 2, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.volume, 1);
  store.dispatch({type: 'media/set-volume', value: -1, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.volume, 0);
  store.dispatch({type: 'media/set-output', id: 'demo-headphones', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.outputId, 'demo-headphones');
  store.dispatch({type: 'media/toggle-mute', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.muted, true);
  store.dispatch({type: 'media/toggle-karaoke', nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.karaoke, true);
  store.dispatch({type: 'media/activate-line', value: 90_000, nowMs: FIXTURE_NOW_MS});
  assert.equal(store.getState().media.positionMs, 90_000);
});

test('invalid media actions return identical state without notifying', () => {
  const store = createIslandStore();
  const before = store.getState();
  let calls = 0;
  store.subscribe(() => { calls += 1; });
  for (const action of [
    {type: 'media/mode', mode: 'invalid'},
    {type: 'media/set-output', id: 'missing'},
    {type: 'media/choose', id: 'missing'},
    {type: 'media/activate-line', value: 123},
    {type: 'media/seek', value: NaN},
    {type: 'media/set-volume', value: NaN},
    {type: 'media/dismiss'},
    {type: 'media/unknown'},
  ]) {
    store.dispatch({...action, nowMs: FIXTURE_NOW_MS + 1000});
    assert.equal(store.getState(), before, action.type);
  }
  assert.equal(calls, 0);
});

test('media sample and view adapt fixture fields and materialize runtime ticks', () => {
  const store = createIslandStore();
  const atMs = FIXTURE_NOW_MS + 2000;
  const sample = mediaSample(store.getState(), atMs);
  assert.equal(sample.available, true);
  assert.equal(sample.status, 'Playing');
  assert.equal(sample.title, 'Modern Girl');
  assert.equal(sample.position_us, 74_000_000);
  assert.equal(sample.length_us, 233_000_000);
  assert.equal(sample.sampled_at_ms, atMs);
  assert.equal(sample.rate, 1);
  const view = mediaView(store.getState(), atMs);
  assert.equal(view.positionMs, 74_000);
  assert.equal(view.lengthMs, 233_000);
  assert.equal(view.lyricIndex, 3);
  assert.equal(view.mode, 'player');
  assert.equal(view.volume, 0.7);
  assert.equal(view.outputId, 'demo-speaker');
  assert.equal(view.playing, true);
  store.dispatch({type: 'runtime/tick', nowMs: atMs});
  assert.equal(store.getState().media.positionMs, 74_000);
  assert.equal(store.getState().media.sampledAtMs, atMs);
  assert.equal(store.getState().nowMs, atMs);
});

test('explicit pause intent is idempotent and freezes the position', () => {
  const store = createIslandStore();
  const pause = {type: 'media/play-pause', playing: true, nowMs: FIXTURE_NOW_MS + 11_000};
  store.dispatch(pause);
  assert.equal(store.getState().media.status, 'Paused');
  const frozen = mediaView(store.getState(), FIXTURE_NOW_MS + 11_000).positionMs;
  // A doubled dispatch of the same rendered button must not toggle back.
  store.dispatch({...pause, nowMs: FIXTURE_NOW_MS + 11_050});
  assert.equal(store.getState().media.status, 'Paused');
  store.dispatch({type: 'runtime/tick', nowMs: FIXTURE_NOW_MS + 14_000});
  assert.equal(mediaView(store.getState(), FIXTURE_NOW_MS + 14_000).positionMs, frozen);
  const play = {type: 'media/play-pause', playing: false, nowMs: FIXTURE_NOW_MS + 14_000};
  store.dispatch(play);
  store.dispatch({...play, nowMs: FIXTURE_NOW_MS + 14_050});
  assert.equal(store.getState().media.status, 'Playing');
  store.dispatch({type: 'runtime/tick', nowMs: FIXTURE_NOW_MS + 16_000});
  assert.equal(mediaView(store.getState(), FIXTURE_NOW_MS + 16_000).positionMs, frozen + 2_000);
});

test('music uses the source 250 ms refresh and lyric deadline', () => {
  const store = createIslandStore({media: {status: 'Playing'}});
  assert.ok(nextClockDelay(store.getState(), 'music', FIXTURE_NOW_MS) <= 250);
  store.dispatch({type: 'media/mode', mode: 'lyrics', nowMs: FIXTURE_NOW_MS});
  assert.ok(nextClockDelay(store.getState(), 'music', FIXTURE_NOW_MS) <= 250);
  store.dispatch({type: 'media/play-pause', nowMs: FIXTURE_NOW_MS});
  assert.equal(nextClockDelay(store.getState(), 'music', FIXTURE_NOW_MS), null);
});

test('lyric deadlines can precede the 250 ms refresh and ended tracks stop', () => {
  const base = createInitialState();
  const track = {...base.media.tracks[0], lyrics: [{time_ms: 0, text: 'one'}, {time_ms: 90_100, text: 'two'}]};
  const store = createIslandStore({media: {
    status: 'Playing', mode: 'lyrics', positionMs: 90_000, sampledAtMs: FIXTURE_NOW_MS, tracks: [track],
  }});
  assert.equal(nextClockDelay(store.getState(), 'music', FIXTURE_NOW_MS), 130);
  const ended = createIslandStore({media: {status: 'Playing', positionMs: 233_000, sampledAtMs: FIXTURE_NOW_MS}});
  assert.equal(nextClockDelay(ended.getState(), 'music', FIXTURE_NOW_MS), null);
});

test('Music, legacy Lyrics, and Audio markup pass guards with local actions only', () => {
  const player = createInitialState();
  const playerView = PAGES.music.page(player, context);
  assert.equal(PAGES.music.layout(player), 'player:false:lyrics');
  assert.match(playerView.html, /data-action="media\/play-pause"/);
  assert.match(playerView.html, /aria-label="Pause"/);
  assert.match(playerView.html, /data-action="media\/choose"/);
  assert.match(playerView.html, /data-media-dismiss[^>]*hidden/);
  assert.match(playerView.html, /data-media-dismiss[^>]*disabled/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(playerView.html, context.assetUrl)));

  const lyrics = createInitialState({media: {mode: 'lyrics'}});
  const lyricsView = PAGES.music.page(lyrics, context);
  assert.match(lyricsView.html, /data-action="media\/activate-line"/);
  assert.match(lyricsView.html, /notchfolk-lyrics-fill\.svg/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(lyricsView.html, context.assetUrl)));
  const legacy = PAGES.lyrics.page(lyrics, context);
  assert.match(legacy.html, /data-action="media\/activate-line"/);

  // A track without timed lyrics falls back to the full-width player,
  // and the layout key flips so switching tracks re-renders.
  const noLyrics = createInitialState({media: {mode: 'lyrics', trackIndex: 1}});
  assert.equal(PAGES.music.layout(noLyrics), 'lyrics:false:no-lyrics');
  const noLyricsView = PAGES.music.page(noLyrics, context);
  assert.match(noLyricsView.html, /notchfolk-lyrics-empty-layout/);
  assert.match(noLyricsView.html, /No timed lyrics in this fixture/);
  assert.match(noLyricsView.html, /notchfolk-player-progress/);
  assert.doesNotMatch(noLyricsView.html, /notchfolk-lyrics-side/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(noLyricsView.html, context.assetUrl)));

  const audio = createInitialState({media: {mode: 'audio'}});
  const audioView = PAGES.music.page(audio, context);
  assert.match(audioView.html, /data-action="media\/set-volume"/);
  assert.match(audioView.html, /data-action="media\/set-output"/);
  assert.match(audioView.html, /data-action="media\/toggle-mute"/);
  assert.doesNotThrow(() => assertControlMarkup(resolveAssetReferences(audioView.html, context.assetUrl)));

  for (const action of ['play-pause', 'previous', 'next', 'seek', 'mode', 'toggle-karaoke',
    'toggle-mute', 'set-volume', 'set-output', 'choose', 'dismiss', 'activate-line']) {
    assert.equal(MARKUP_ACTIONS.has(`media/${action}`), true, action);
  }
  assert.equal(MARKUP_ACTIONS.has('media/restore'), false);
  assert.ok(assetManifest.some(entry => entry.name === 'icons/notchfolk-speaker-off-symbolic.svg'
    && entry.source === 'gnome-extension/icons/notchfolk-speaker-off-symbolic.svg'));
  for (const file of ['../../docs/island/real.js', '../../docs/island/demo/media.js']) {
    assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), 'utf8'), /LRCLIB|fetch\(/);
  }
});

test('legacy Lyrics mount aligns its mode and follows later mode changes', () => {
  const listeners = new Map();
  const el = {
    innerHTML: '', textContent: '',
    querySelectorAll: () => [], querySelector: () => null, contains: () => false,
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) { listeners.get(type)?.delete(listener); },
    replaceChildren() { this.innerHTML = ''; },
  };
  const ctx = createDemoContext({
    initialState: {media: {status: 'Paused'}},
    assetUrl: context.assetUrl,
    guardControls: true,
  });
  const cleanup = mount(el, 'lyrics', ctx);
  assert.equal(ctx.getState().media.mode, 'lyrics');
  assert.match(el.innerHTML, /data-action="media\/activate-line"/);
  ctx.dispatch({type: 'media/mode', mode: 'lyrics', nowMs: FIXTURE_NOW_MS});
  assert.equal(ctx.getState().media.mode, 'player');
  assert.doesNotMatch(el.innerHTML, /data-action="media\/activate-line"/);
  cleanup();
});

test('player updates preserve root markup and resolve dynamic transport assets', () => {
  const play = node();
  const dismiss = node();
  const cover = node();
  const title = node();
  const artist = node();
  const elapsed = node();
  const remaining = node();
  const seek = node();
  const choose = node();
  const el = root({
    '[data-media-play]': play,
    '[data-media-dismiss]': dismiss,
    '[data-media-cover]': cover,
    '[data-media-title]': title,
    '[data-media-artist]': artist,
    '[data-media-elapsed]': elapsed,
    '[data-media-remaining]': remaining,
    '[data-action="media/seek"]': seek,
    '[data-action="media/choose"]': choose,
  });
  const view = PAGES.music.page(createInitialState(), context);
  const next = createInitialState({media: {status: 'Paused', positionMs: 1000, sampledAtMs: FIXTURE_NOW_MS}});
  view.update(el, next, context);
  assert.equal(el.innerHTML, 'unchanged');
  assert.equal(title.textContent, 'Modern Girl');
  assert.equal(artist.textContent, 'Bleachers · 2024');
  assert.equal(cover.src, '/assets/covers/bleachers.png');
  assert.equal(elapsed.textContent, '0:01');
  assert.equal(remaining.textContent, '−3:52');
  assert.equal(seek.value, 1000 / 233_000);
  assert.equal(choose.value, 'modern-girl');
  assert.equal(play.attributes['aria-label'], 'Play');
  assert.match(play.innerHTML, /\/assets\/icons\/notchfolk-play-symbolic\.svg/);
  assert.equal(dismiss.disabled, false);
  assert.equal(dismiss.hidden, false);
  assert.notEqual(dismiss.attributes['aria-disabled'], 'true');
});

test('audio updates preserve controls and update volume, mute, and output state', () => {
  const volume = node();
  const volumeText = node();
  const mute = node();
  const speaker = node({outputId: 'demo-speaker'});
  const headphones = node({outputId: 'demo-headphones'});
  const el = root({
    '[data-action="media/set-volume"]': volume,
    '[data-media-volume-text]': volumeText,
    '[data-media-mute]': mute,
  }, {'[data-output-id]': [speaker, headphones]});
  const view = PAGES.music.page(createInitialState({media: {mode: 'audio'}}), context);
  const next = createInitialState({media: {mode: 'audio', volume: 0.4, muted: true, outputId: 'demo-headphones'}});
  view.update(el, next, context);
  assert.equal(el.innerHTML, 'unchanged');
  assert.equal(volume.value, 0.4);
  assert.equal(volumeText.textContent, 'Muted');
  assert.equal(mute.attributes['aria-label'], 'Unmute');
  assert.match(mute.innerHTML, /notchfolk-speaker-off-symbolic\.svg/);
  assert.equal(speaker.attributes['aria-pressed'], 'false');
  assert.equal(headphones.attributes['aria-pressed'], 'true');
  assert.equal(speaker.classes.has('active'), false);
  assert.equal(headphones.classes.has('active'), true);
});

test('lyric updates change only active line state for the same track', () => {
  const container = node();
  container.innerHTML = 'lyrics';
  const lines = Array.from({length: 6}, (_, index) => node({lyricIndex: String(index)}));
  const el = root({'[data-media-lyrics]': container}, {'[data-lyric-index]': lines});
  const view = PAGES.music.page(createInitialState({media: {mode: 'lyrics'}}), context);
  const next = createInitialState({media: {mode: 'lyrics', positionMs: 95_000, sampledAtMs: FIXTURE_NOW_MS}});
  view.update(el, next, context);
  assert.equal(el.innerHTML, 'unchanged');
  assert.equal(container.innerHTML, 'lyrics');
  assert.equal(lines[3].attributes['aria-pressed'], 'false');
  assert.equal(lines[4].attributes['aria-pressed'], 'true');
  assert.equal(lines[3].classes.has('active'), false);
  assert.equal(lines[4].classes.has('active'), true);
});
