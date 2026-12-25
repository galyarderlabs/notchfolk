// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {lengthMs, lineIndexAt, positionMsAt} from '../../../gnome-extension/src/playbackRules.js';

const MODES = new Set(['player', 'lyrics', 'audio']);

function trackOf(media) {
  return media.tracks[media.trackIndex] ?? null;
}

function numberValue(action) {
  if (action.value === undefined || action.value === null || action.value === '') return null;
  const value = Number(action.value);
  return Number.isFinite(value) ? value : null;
}

function outputId(action) {
  return action.id ?? action.value;
}

function validAction(media, action) {
  switch (action?.type) {
    case 'runtime/tick':
    case 'media/play-pause':
    case 'media/previous':
    case 'media/next':
    case 'media/toggle-karaoke':
    case 'media/toggle-mute':
    case 'media/restore':
      return true;
    case 'media/seek':
    case 'media/set-volume':
      return numberValue(action) !== null;
    case 'media/mode':
      return MODES.has(action.mode);
    case 'media/set-output':
      return media.outputs.some(output => output.id === outputId(action));
    case 'media/choose':
      return media.tracks.some(track => track.id === outputId(action));
    case 'media/activate-line':
      return numberValue(action) !== null
        && Boolean(trackOf(media)?.lyrics.some(line => line.time_ms === numberValue(action)));
    case 'media/dismiss':
      return media.status !== 'Playing' && !media.dismissed;
    default:
      return false;
  }
}

export function mediaSample(state, nowMs) {
  const media = state.media;
  const track = trackOf(media);
  const sample = {
    available: media.available && !media.dismissed && Boolean(track),
    status: media.status,
    title: track?.title,
    position_us: media.positionMs * 1000,
    length_us: (track?.lengthMs ?? 0) * 1000,
    sampled_at_ms: media.sampledAtMs,
    rate: media.rate,
    lyrics: track?.lyrics ?? [],
  };
  return {
    ...sample,
    position_us: positionMsAt(sample, nowMs) * 1000,
    sampled_at_ms: nowMs,
  };
}

function materialize(media, nowMs) {
  if (media.status !== 'Playing') return media;
  const sample = mediaSample({media}, nowMs);
  const positionMs = sample.position_us / 1000;
  if (positionMs === media.positionMs && sample.sampled_at_ms === media.sampledAtMs) return media;
  return {...media, positionMs, sampledAtMs: sample.sampled_at_ms};
}

export function mediaView(state, nowMs) {
  const media = state.media;
  const track = trackOf(media);
  const sample = mediaSample(state, nowMs);
  const positionMs = sample.position_us / 1000;
  const lines = track?.lyrics ?? [];
  return {
    available: sample.available && Boolean(track?.title),
    track,
    tracks: media.tracks,
    trackIndex: media.trackIndex,
    positionMs,
    lengthMs: lengthMs(sample),
    lines,
    lyricIndex: lineIndexAt(lines, positionMs),
    mode: media.mode,
    status: media.status,
    playing: media.status === 'Playing',
    dismissed: media.dismissed,
    karaoke: media.karaoke,
    volume: media.volume,
    muted: media.muted,
    outputId: media.outputId,
    output: media.outputs.find(output => output.id === media.outputId) ?? null,
    outputs: media.outputs,
    rate: media.rate,
  };
}

export function reduceMedia(media, action) {
  if (!validAction(media, action)) return media;
  const atMs = Number.isFinite(action.nowMs) ? action.nowMs : media.sampledAtMs;
  const current = materialize(media, atMs);
  switch (action.type) {
    case 'runtime/tick':
      return current;
    case 'media/play-pause': {
      // The button carries the state it was rendered with, so the click
      // is an explicit pause/play intent, not a blind toggle: a doubled
      // dispatch (double bind, double click) cannot flip it back.
      const target = typeof action.playing === 'boolean'
        ? (action.playing ? 'Paused' : 'Playing')
        : (current.status === 'Playing' ? 'Paused' : 'Playing');
      if (current.status === target) return current;
      return target === 'Paused'
        ? {...current, status: 'Paused'}
        : {...current, status: 'Playing', dismissed: false, sampledAtMs: atMs};
    }
    case 'media/previous':
    case 'media/next': {
      const count = current.tracks.length;
      if (!count) return current;
      const direction = action.type === 'media/next' ? 1 : -1;
      return {
        ...current,
        trackIndex: (current.trackIndex + direction + count) % count,
        positionMs: 0,
        sampledAtMs: atMs,
      };
    }
    case 'media/seek': {
      const track = trackOf(current);
      if (!track) return current;
      const fraction = Math.min(1, Math.max(0, numberValue(action)));
      return {...current, positionMs: fraction * track.lengthMs, sampledAtMs: atMs};
    }
    case 'media/mode': {
      const mode = action.mode !== 'player' && current.mode === action.mode ? 'player' : action.mode;
      return mode === current.mode ? current : {...current, mode};
    }
    case 'media/toggle-karaoke':
      return {...current, karaoke: !current.karaoke};
    case 'media/toggle-mute':
      return {...current, muted: !current.muted};
    case 'media/set-volume':
      return {...current, volume: Math.min(1, Math.max(0, numberValue(action)))};
    case 'media/set-output':
      return {...current, outputId: outputId(action)};
    case 'media/choose': {
      const trackIndex = current.tracks.findIndex(track => track.id === outputId(action));
      return {...current, trackIndex, positionMs: 0, sampledAtMs: atMs};
    }
    case 'media/dismiss':
      return {...current, dismissed: true};
    case 'media/restore':
      return {
        ...current,
        dismissed: false,
        status: 'Playing',
        sampledAtMs: atMs,
        mode: action.openPage === true ? 'lyrics' : current.mode,
      };
    case 'media/activate-line':
      return {...current, positionMs: numberValue(action), sampledAtMs: atMs};
    default:
      return media;
  }
}
