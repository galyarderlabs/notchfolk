// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {assertControlMarkup, bindActions} from './demo/actions.js';
import {resolveAssetReferences} from './demo/assets.js';
import {canonicalPage} from './demo/pages.js';
import {callView} from './demo/call.js';
import {addDays, agendaMarks, busyDays, dayKey, durationText, startOfDay, untilText} from '../../gnome-extension/src/calendarRules.js';
import {mediaView} from './demo/media.js';
import {EMPTY_FADE_MS, LEAVE_MS, MAX_ACTIONS, SWIPE_BACK_MS, SWIPE_CLICK_BLOCK_MS, SWIPE_FADE, SWIPE_START_PX, swipeDisposition} from './demo/notifications.js';
import {timerView} from './demo/timer.js';
import {groupCaptions, listOrder, shownText, urgencyClass, urgencyRank} from '../../gnome-extension/src/notificationRules.js';
import {LENGTHS, PRESETS, SWITCHES, canStep, heldNow, leftOf, presetName, presetOf, roundNote, roundOf, timerColor} from '../../gnome-extension/src/timerRules.js';
import {createDemoContext} from './demo/runtime.js';

export {canonicalPage, createDemoContext, resolveAssetReferences};

/* Real island renderer: every page is transcribed from gnome-extension/src/pages/<name>.js
   and styled by the extension's own stylesheet.css (island/real.css). No invented markup. */
const ico = n => `icons/${n}.svg`;
const img = (n, s, cls = '') => `<img class="st-icon ${cls}" src="${ico(n)}" width="${s}" height="${s}" alt="">`;
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

/* ── widgets.js: Ring ───────────────────────────────────────────────────────── */
export function ring({ size = 82, lineWidth = 5, progress = 0, color = '#ff453a', trackOpacity = 0.22, child = '' }) {
  const r = (size - lineWidth) / 2, c = 2 * Math.PI * r;
  return `<div class="st-bin" style="position:relative;width:${size}px;height:${size}px;flex:none">
    <svg width="${size}" height="${size}" style="position:absolute;inset:0;transform:rotate(-90deg)">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,${trackOpacity})" stroke-width="${lineWidth}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${lineWidth}"
        stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, Math.max(0, progress)))}"/>
    </svg>
    <div class="st-bin" style="position:relative;position:absolute;inset:0;display:flex;align-items:center;justify-content:center">${child}</div>
  </div>`;
}

/* ── pages/water.js ─────────────────────────────────────────────────────────── */
function water() {
  const GOAL = 2000, SERVING = 250, HOURS = 12;
  const entries = [
    { at_ms: Date.parse('2026-12-20T07:40:00'), amount_ml: 250 },
    { at_ms: Date.parse('2026-12-20T09:10:00'), amount_ml: 250 },
    { at_ms: Date.parse('2026-12-20T11:30:00'), amount_ml: 500 },
    { at_ms: Date.parse('2026-12-20T13:05:00'), amount_ml: 250 },
    { at_ms: Date.parse('2026-12-20T15:20:00'), amount_ml: 250 }];
  const L = ml => `${(ml / 1000).toFixed(1)} L`;
  const total = entries.reduce((s, e) => s + e.amount_ml, 0);
  const pct = Math.round(total / GOAL * 100);
  const html = `<div class="notchfolk-water st-bin">
    <div class="notchfolk-water-layout st-box">
      <div class="notchfolk-water-summary st-box-v">
        <div class="notchfolk-water-heading st-box">${img('notchfolk-water-blue', 16)}<span class="notchfolk-water-title">Water Reminder</span></div>
        <div class="notchfolk-water-amount st-box">
          <span class="notchfolk-water-total">${(total / 1000).toFixed(1)}</span>
          <span class="notchfolk-water-goal">/ ${L(GOAL)}</span></div>
        <span class="notchfolk-water-status">${total >= GOAL ? `Today · ${pct}% · Goal reached` : `Today · ${pct}% · ${L(GOAL - total)} left`}</span>
        <div class="notchfolk-water-progress-track st-bin"><div class="notchfolk-water-progress-fill" style="width:${Math.min(100, total / GOAL * 100)}%"></div></div>
        <div class="notchfolk-water-actions st-box">
          <button class="notchfolk-water-button notchfolk-water-drink st-button"><span class="notchfolk-water-button-contents st-box">${img('notchfolk-water-fill', 13)}<span class="notchfolk-water-button-label">Drink · ${SERVING} ml</span></span></button>
          <button class="notchfolk-water-button notchfolk-water-settings st-button"><span class="notchfolk-water-button-contents st-box">${img('notchfolk-settings', 13)}<span class="notchfolk-water-button-label">Settings</span></span></button>
        </div>
      </div>
      <canvas class="notchfolk-water-chart st-fill"></canvas>
    </div></div>`;
  return { html, after(root) { paintWaterChart(root.querySelector('.notchfolk-water-chart'), entries); } };
}

function paintWaterChart(cv, entries) {
  const HOURS = 12, dpr = 2, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const cr = cv.getContext('2d'); cr.scale(dpr, dpr);
  const now = new Date('2026-12-20T15:40:00');
  const startHour = Math.max(0, now.getHours() - 6);
  const hourly = Array(HOURS).fill(0);
  for (const e of entries) { const i = new Date(e.at_ms).getHours() - startHour; if (i >= 0 && i < HOURS) hourly[i] += e.amount_ml; }
  const peak = Math.max(0, ...hourly), scale = Math.max(400, Math.ceil(peak / 200) * 200);
  const left = 4, right = 30, padTop = 8, bottom = 22;
  const plotWidth = Math.max(1, W - left - right), plotHeight = Math.max(1, H - padTop - bottom);
  cr.lineWidth = 1; cr.strokeStyle = 'rgba(255,255,255,.1)';
  for (const f of [0, .5, 1]) { const y = padTop + plotHeight * (1 - f); cr.beginPath(); cr.moveTo(left, y); cr.lineTo(left + plotWidth, y); cr.stroke(); }
  cr.font = '9px Inter, sans-serif'; cr.fillStyle = 'rgba(255,255,255,.42)';
  cr.fillText(`${scale}`, left + plotWidth + 5, padTop + 11);
  cr.fillText(`${Math.round(scale / 2)}`, left + plotWidth + 5, padTop + plotHeight / 2 + 11);
  cr.fillText('0 ml', left + plotWidth + 5, padTop + plotHeight + 11);
  const slot = plotWidth / HOURS, barWidth = Math.min(10, slot * .58);
  for (let i = 0; i < HOURS; i++) {
    const barHeight = Math.min(plotHeight, hourly[i] / scale * plotHeight);
    const x = left + slot * i + (slot - barWidth) / 2;
    if (barHeight > 0) { cr.fillStyle = 'rgba(56,173,255,.9)'; cr.beginPath(); cr.roundRect(x, padTop + plotHeight - barHeight, barWidth, barHeight, Math.min(barWidth / 2, barHeight / 2, 5)); cr.fill(); }
    else { cr.fillStyle = 'rgba(56,173,255,.16)'; cr.fillRect(x, padTop + plotHeight - 3, barWidth, 3); }
    const hour = (startHour + i) % 24;
    if (hour % 3 === 0) { cr.fillStyle = 'rgba(255,255,255,.42)'; cr.fillText(String(hour).padStart(2, '0'), left + slot * i, H - 5); }
  }
}

/* ── pages/timer.js ─────────────────────────────────────────────────────────── */
const TIMER_PHASES = {idle: 'Focus', focus: 'Focus', short_break: 'Break', long_break: 'Long break'};
const TIMER_RING_SIZE = 104;

function timerDuration(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

function timerColorCss(phase) {
  return `rgb(${timerColor(phase).map(channel => Math.round(channel * 255)).join(', ')})`;
}

function timerEndTime(view) {
  if (!view.running || !Number.isFinite(view.ends_at_ms)) return null;
  const date = new Date(view.ends_at_ms);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function timerStateAttributes(disabled, extraStyle = '', dimDisabled = true) {
  const state = disabled ? 'disabled aria-disabled="true"' : '';
  return `${state} style="opacity:${disabled && dimDisabled ? '.45' : '1'};${extraStyle}"`;
}

function timerDots(view, color) {
  const {total, done, working} = roundOf(view);
  return Array.from({length: total}, (_, index) => {
    const current = working && index === done;
    const complete = index < done;
    const style = complete ? `background-color:${color}`
      : current ? `border:2px solid ${color};background-color:transparent;width:3px;height:3px` : '';
    return `<span class="notchfolk-timer-dot${current ? ' now' : ''}${complete ? ' done' : ''}" style="display:inline-block;${style}" aria-hidden="true"></span>`;
  }).join('');
}

function timerDotsKey(view) {
  const {total, done, working} = roundOf(view);
  return `${total}:${done}:${working}:${view.phase}`;
}

function timerFront(view, nowMs) {
  const color = timerColorCss(view.phase);
  const onBreak = view.phase === 'short_break' || view.phase === 'long_break';
  const idle = view.phase === 'idle';
  const progress = idle ? 0 : leftOf(view, nowMs);
  const {now, total, done} = roundOf(view);
  const toggleLabel = view.running ? 'Pause' : idle ? 'Start' : 'Resume';
  const toggleIcon = view.running ? 'notchfolk-pause-symbolic' : 'notchfolk-play-symbolic';
  const inside = `<div class="st-box-v" style="align-items:center;gap:3px">
    <span class="notchfolk-timer-time" data-timer-time>${timerDuration(view.remaining_ms)}</span>
    <span class="notchfolk-timer-phase" data-timer-phase>${TIMER_PHASES[view.phase] ?? 'Focus'}</span>
  </div>`;
  return `<div class="notchfolk-timer st-box" style="width:100%;height:100%;align-items:center;gap:16px">
    <div data-timer-ring>${ring({size: TIMER_RING_SIZE, lineWidth: 5, progress, color, trackOpacity: 0.14, child: inside})}</div>
    <div class="notchfolk-timer-front st-box-v" style="flex:1 1 auto;justify-content:center;gap:4px;padding-left:22px">
      <div class="notchfolk-timer-round-row st-box" style="align-items:center;gap:10px">
        <span class="notchfolk-timer-round" data-timer-round>Round ${now} of ${total}</span>
        <span class="notchfolk-timer-dots st-box" data-timer-dots style="gap:5px" aria-label="${done} of ${total} sessions completed">${timerDots(view, color)}</span>
      </div>
      <span class="notchfolk-timer-note" data-timer-note>${esc(roundNote(view, view.config, timerEndTime(view)))}</span>
      <div class="notchfolk-timer-controls st-box" style="gap:8px;margin-top:8px">
        <button type="button" class="notchfolk-start-pill st-button${idle ? ' notchfolk-disabled' : ''}" data-action="timer/reset" data-timer-reset data-focus-key="reset" aria-label="Reset the timer" ${timerStateAttributes(idle)}>
          <span class="notchfolk-start-pill-box st-box" style="gap:7px">${img('notchfolk-reset', 13)}<span class="notchfolk-start-pill-label">Reset</span></span>
        </button>
        <button type="button" class="notchfolk-start-pill notchfolk-timer-go st-button${onBreak ? ' break' : ''}" data-action="timer/toggle" data-timer-toggle data-focus-key="toggle" aria-label="Start or pause" style="background-color:${color};color:${onBreak ? '#07140a' : '#000000'}">
          <span class="notchfolk-start-pill-box st-box" style="gap:7px">${img(toggleIcon, 13)}<span class="notchfolk-start-pill-label" data-timer-toggle-label>${toggleLabel}</span></span>
        </button>
        <button type="button" class="notchfolk-start-pill st-button" data-action="timer/more" data-value="1" data-focus-key="more" aria-label="More timer settings">
          <span class="notchfolk-start-pill-box st-box"><span class="notchfolk-start-pill-label">More</span></span>
        </button>
      </div>
    </div>
  </div>`;
}

function timerPresetButton(preset, index, view) {
  const locked = view.phase !== 'idle';
  const picked = presetOf(view.config) === index;
  return `<button type="button" class="notchfolk-pill notchfolk-pill-small notchfolk-timer-small notchfolk-timer-preset st-button${picked ? ' checked' : ''}${locked ? ' notchfolk-disabled' : ''}" data-action="timer/preset" data-preset="${index}" data-timer-preset="${index}" aria-label="${preset.focus_minutes} minutes of work, ${preset.short_break_minutes} of break" aria-pressed="${picked}" ${timerStateAttributes(locked, '', !picked)}>${presetName(preset)}</button>`;
}

function timerCustomButton(view) {
  const locked = view.phase !== 'idle';
  const picked = presetOf(view.config) === -1;
  return `<button type="button" class="notchfolk-pill notchfolk-pill-small notchfolk-timer-small notchfolk-timer-preset st-button${picked ? ' checked' : ''}${locked ? ' notchfolk-disabled' : ''}" data-action="timer/preset" data-preset="-1" data-timer-custom data-focus-target="focus_minutes" aria-label="Custom timer lengths" aria-pressed="${picked}" ${timerStateAttributes(locked, '', !picked)}>Custom</button>`;
}

function timerLengthRow(length, view) {
  const value = view.config[length.key];
  const held = heldNow(length, view.phase);
  const steps = [-1, 1].map(direction => {
    const disabled = held || !canStep(length, value, direction);
    const name = direction < 0 ? length.less : length.more;
    const icon = direction < 0 ? 'notchfolk-minus-symbolic' : 'notchfolk-plus-symbolic';
    return `<button type="button" class="notchfolk-button notchfolk-button-flat notchfolk-stepper-button st-button${disabled ? ' notchfolk-disabled' : ''}" data-action="timer/step" data-key="${length.key}" data-direction="${direction}" data-timer-step aria-label="${name}" ${timerStateAttributes(disabled)}>${img(icon, 12)}</button>`;
  }).join('');
  return `<div class="notchfolk-stepper st-box${held ? ' notchfolk-stepper-locked' : ''}" data-timer-row="${length.key}">
    <span class="notchfolk-stepper-name">${length.label}</span>
    <input class="notchfolk-stepper-value notchfolk-stepper-entry${held ? ' notchfolk-disabled' : ''}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" value="${value}" data-action="timer/set-length" data-key="${length.key}" data-timer-length="${length.key}" data-focus-key="length:${length.key}" aria-label="${length.field}" ${timerStateAttributes(held)}>
    ${steps}
  </div>`;
}

function timerSwitchRow(one, view) {
  const on = Boolean(view.config[one.key]);
  return `<button type="button" class="notchfolk-stepper notchfolk-timer-row notchfolk-timer-switch st-box${on ? ' on' : ''}" data-action="timer/set-switch" data-key="${one.key}" data-value="${on ? 0 : 1}" data-timer-switch aria-label="${one.label}" aria-pressed="${on}">
    <span class="notchfolk-timer-switch-name" style="flex:1 1 auto;text-align:left">${one.label}</span>
    <span class="notchfolk-switch" data-timer-switch-track style="display:inline-block;width:26px;height:14px;padding:2px;border-radius:9px;background-color:${on ? '#30d158' : 'rgba(255,255,255,.16)'}">
      <span class="notchfolk-switch-knob" data-timer-switch-knob style="display:block;width:14px;height:14px;border-radius:7px;background-color:${on ? '#ffffff' : 'rgba(255,255,255,.55)'};transform:translateX(${on ? 12 : 0}px)"></span>
    </span>
  </button>`;
}

function timerMore(view) {
  const left = [LENGTHS[0], LENGTHS[2]].map(length => timerLengthRow(length, view)).join('') + timerSwitchRow(SWITCHES[0], view);
  const right = [LENGTHS[1], LENGTHS[3]].map(length => timerLengthRow(length, view)).join('') + timerSwitchRow(SWITCHES[1], view);
  return `<div class="notchfolk-timer notchfolk-timer-more st-box-v" style="width:100%;height:100%;justify-content:center">
    <div class="notchfolk-timer-more-side st-box-v" style="width:100%;gap:6px">
      <div class="st-bin" style="position:relative;min-height:28px;display:flex;align-items:center;justify-content:space-between;gap:8px">
        <button type="button" class="notchfolk-pill notchfolk-pill-small notchfolk-timer-small st-button" data-action="timer/more" data-value="0" data-focus-key="back" aria-label="Back to timer">Back</button>
        <span class="notchfolk-timer-more-title">More</span>
        <button type="button" class="notchfolk-pill notchfolk-pill-small notchfolk-timer-small st-button" data-action="timer/more" data-value="0" data-focus-key="more" data-autofocus aria-label="Done with timer settings">Done</button>
      </div>
      <div class="notchfolk-timer-presets st-box" style="gap:6px">
        ${PRESETS.map((preset, index) => timerPresetButton(preset, index, view)).join('')}${timerCustomButton(view)}
      </div>
      <div class="notchfolk-timer-columns st-box" style="gap:8px;align-items:flex-start">
        <div class="notchfolk-steppers st-box-v" style="flex:1 1 0;gap:6px">${left}</div>
        <div class="notchfolk-steppers st-box-v" style="flex:1 1 0;gap:6px">${right}</div>
      </div>
    </div>
  </div>`;
}

function setTimerFragment(node, html, context) {
  if (!node) return;
  const resolved = resolveAssetReferences(html, context.assetUrl);
  if (context.guardControls) assertControlMarkup(resolved);
  node.innerHTML = resolved;
}

function setTimerDisabled(node, disabled, dimDisabled = true) {
  if (!node) return;
  node.disabled = disabled;
  if (disabled) {
    node.setAttribute('disabled', '');
    node.setAttribute('aria-disabled', 'true');
  } else {
    node.removeAttribute('disabled');
    node.removeAttribute('aria-disabled');
  }
  node.style.opacity = disabled && dimDisabled ? '.45' : '1';
  node.classList.toggle('notchfolk-disabled', disabled);
}

function updateTimer(el, state, context, rendered) {
  const view = timerView(state.timer, state.nowMs);
  const color = timerColorCss(view.phase);
  const idle = view.phase === 'idle';
  const onBreak = view.phase === 'short_break' || view.phase === 'long_break';
  const text = (selector, value) => {
    const node = el.querySelector(selector);
    if (node) node.textContent = value;
  };
  text('[data-timer-time]', timerDuration(view.remaining_ms));
  text('[data-timer-phase]', TIMER_PHASES[view.phase] ?? 'Focus');
  const round = roundOf(view);
  text('[data-timer-round]', `Round ${round.now} of ${round.total}`);
  text('[data-timer-note]', roundNote(view, view.config, timerEndTime(view)));
  const arc = el.querySelector('[data-timer-ring]')?.querySelector?.('circle:last-of-type');
  if (arc) {
    const radius = Number(arc.getAttribute('r'));
    const circumference = 2 * Math.PI * radius;
    const progress = idle ? 0 : leftOf(view, state.nowMs);
    arc.setAttribute('stroke', color);
    arc.setAttribute('stroke-dashoffset', String(circumference * (1 - progress)));
  }
  const dotsKey = timerDotsKey(view);
  if (rendered.dotsKey !== dotsKey) {
    const dots = el.querySelector('[data-timer-dots]');
    setTimerFragment(dots, timerDots(view, color), context);
    dots?.setAttribute('aria-label', `${round.done} of ${round.total} sessions completed`);
    rendered.dotsKey = dotsKey;
  }
  setTimerDisabled(el.querySelector('[data-timer-reset]'), idle);
  const toggle = el.querySelector('[data-timer-toggle]');
  if (toggle) {
    toggle.classList.toggle('break', onBreak);
    toggle.style.backgroundColor = color;
    toggle.style.color = onBreak ? '#07140a' : '#000000';
    setTimerFragment(toggle, `<span class="notchfolk-start-pill-box st-box" style="gap:7px">${img(view.running ? 'notchfolk-pause-symbolic' : 'notchfolk-play-symbolic', 13)}<span class="notchfolk-start-pill-label" data-timer-toggle-label>${view.running ? 'Pause' : idle ? 'Start' : 'Resume'}</span></span>`, context);
  }
  text('[data-timer-toggle-label]', view.running ? 'Pause' : idle ? 'Start' : 'Resume');
  for (const length of LENGTHS) {
    const held = heldNow(length, view.phase);
    const field = el.querySelector(`[data-timer-length="${length.key}"]`);
    if (field) {
      if (typeof document === 'undefined' || document.activeElement !== field) field.value = String(view.config[length.key]);
      setTimerDisabled(field, held);
    }
    el.querySelector(`[data-timer-row="${length.key}"]`)?.classList.toggle('notchfolk-stepper-locked', held);
  }
  for (const button of el.querySelectorAll('[data-timer-step]')) {
    const length = LENGTHS.find(item => item.key === button.dataset.key);
    if (!length) continue;
    const direction = Number(button.dataset.direction);
    setTimerDisabled(button, heldNow(length, view.phase) || !canStep(length, view.config[length.key], direction));
  }
  const picked = presetOf(view.config);
  const locked = view.phase !== 'idle';
  for (const button of el.querySelectorAll('[data-timer-preset]')) {
    const selected = Number(button.dataset.preset) === picked;
    setTimerDisabled(button, locked, !selected);
    button.setAttribute('aria-pressed', String(selected));
    button.classList.toggle('checked', selected);
  }
  const custom = el.querySelector('[data-timer-custom]');
  if (custom) {
    const selected = picked === -1;
    setTimerDisabled(custom, locked, !selected);
    custom.setAttribute('aria-pressed', String(selected));
    custom.classList.toggle('checked', selected);
  }
  for (const button of el.querySelectorAll('[data-timer-switch]')) {
    const on = Boolean(view.config[button.dataset.key]);
    button.dataset.value = String(on ? 0 : 1);
    button.setAttribute('aria-pressed', String(on));
    button.classList.toggle('on', on);
    const track = button.querySelector?.('[data-timer-switch-track]');
    const knob = button.querySelector?.('[data-timer-switch-knob]');
    if (track) track.style.backgroundColor = on ? '#30d158' : 'rgba(255,255,255,.16)';
    if (knob) {
      knob.style.backgroundColor = on ? '#ffffff' : 'rgba(255,255,255,.55)';
      knob.style.transform = `translateX(${on ? 12 : 0}px)`;
    }
  }
}

function timer(state, context) {
  const view = timerView(state.timer, state.nowMs);
  const rendered = {dotsKey: timerDotsKey(view)};
  return {
    html: view.more ? timerMore(view) : timerFront(view, state.nowMs),
    update: (el, nextState, nextContext) => updateTimer(el, nextState, nextContext, rendered),
  };
}

/* ── pages/prayer.js ────────────────────────────────────────────────────────── */
function prayer() {
  const P = [['Subuh', '04:31'], ['Dzuhur', '11:52'], ['Asr', '15:12'], ['Maghrib', '18:03'], ['Isya', '19:14']];
  const nextIndex = 2, nextName = P[nextIndex][0], nextTime = P[nextIndex][1];
  const html = `<div class="notchfolk-prayer st-bin">
    <div class="notchfolk-prayer-column st-box-v" style="display:flex;flex-direction:column;align-items:stretch;width:100%">
      <div class="notchfolk-prayer-heading st-box">
        ${img('notchfolk-prayer', 15, 'notchfolk-prayer-heading-icon')}
        <span class="notchfolk-prayer-title" style="flex:1 1 auto">Prayer</span>
        <span class="notchfolk-prayer-date">Jakarta · Selasa, 20 Desember</span>
      </div>
      <div class="notchfolk-prayer-row st-box" style="display:flex;align-items:center;width:100%">
        <div class="notchfolk-prayer-hero st-box-v" style="flex:0 0 auto">
          <div class="notchfolk-prayer-hero-top st-box">
            <span class="notchfolk-prayer-eyebrow">UP NEXT</span>
            <img class="st-icon notchfolk-prayer-time-icon" src="${ico('notchfolk-sun')}" width="11" height="11" alt="">
          </div>
          <span class="notchfolk-prayer-next-name">${nextName}</span>
          <div class="notchfolk-prayer-next-details st-box">
            <span class="notchfolk-prayer-next-time">${nextTime}</span>
            <span class="notchfolk-prayer-next-countdown">in 1h 32m</span>
          </div>
          <div class="notchfolk-prayer-progress-track st-bin"><div class="notchfolk-prayer-progress-fill" style="width:46%"></div></div>
        </div>
        <div class="notchfolk-prayer-timeline st-box-v" style="flex:1 1 0;min-width:0;display:flex;flex-direction:column">
          <canvas class="notchfolk-prayer-arc st-fill"></canvas>
          <div class="notchfolk-prayer-labels st-box">
            ${P.map(([n, t], i) => `<div class="notchfolk-prayer-mark st-box-v" style="flex:1 1 0" data-i="${i === nextIndex ? 'notchfolk-prayer-mark-next' : i < nextIndex ? 'notchfolk-prayer-mark-past' : ''}">
              <span class="notchfolk-prayer-mark-name">${n}</span><span class="notchfolk-prayer-mark-time">${t}</span></div>`).join('')}
          </div>
        </div>
      </div>
      <div class="notchfolk-prayer-footer st-box"><span class="notchfolk-prayer-source">Aladhan · Asia/Jakarta</span></div>
    </div></div>`;
  return { html, after(root) { const page=root.querySelector('.notchfolk-page'), row=root.querySelector('.notchfolk-prayer-row'), tl=root.querySelector('.notchfolk-prayer-timeline');
    const w=page?page.clientWidth:0;
    if(w&&row&&tl){ row.style.width=(w-36)+'px'; tl.style.width=(w-300)+'px'; tl.style.flex='0 0 auto'; }
    const labels=root.querySelector('.notchfolk-prayer-labels'), arc=root.querySelector('.notchfolk-prayer-arc');
    if(labels&&arc&&labels.clientWidth){ arc.style.width=labels.clientWidth+'px'; arc.style.alignSelf='flex-start';
      const dx=(labels.getBoundingClientRect().left-arc.getBoundingClientRect().left); arc.style.marginLeft=Math.round(dx)+'px'; }
    const xs=paintPrayerArc(arc, P.length, nextIndex);
    if(labels&&xs&&xs.length===P.length){ labels.style.position='relative';
      [...labels.children].forEach((m,i)=>{ m.style.position='absolute'; m.style.left=xs[i]+'px'; m.style.top='0';
        m.style.transform='translateX(-50%)'; m.style.flex='0 0 auto'; m.style.alignItems='center'; }); } } };
}

function paintPrayerArc(cv, count, nextIndex) {
  const dpr = 2, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const cr = cv.getContext('2d'); cr.scale(dpr, dpr);
  const padX = W / (2 * count), base = H - 6, apex = 6;
  const cx = W / 2, cy = base;
  const pt = t => { // quadratic bezier from (padX,base) to (W-padX,base) with control (cx, base - 2*(base-apex))
    const x0 = padX, y0 = base, x1 = cx, y1 = base - 2 * (base - apex), x2 = W - padX, y2 = base;
    const mt = 1 - t;
    return [mt * mt * x0 + 2 * mt * t * x1 + t * t * x2, mt * mt * y0 + 2 * mt * t * y1 + t * t * y2];
  };
  cr.lineWidth = 1.5; cr.strokeStyle = 'rgba(255,255,255,.14)';
  cr.beginPath();
  for (let i = 0; i <= 60; i++) { const [x, y] = pt(i / 60); i ? cr.lineTo(x, y) : cr.moveTo(x, y); }
  cr.stroke();
  const done = (nextIndex + 0.5) / count;
  cr.strokeStyle = '#5e5ce6'; cr.lineWidth = 2.5; cr.lineCap = 'round';
  cr.beginPath();
  for (let i = 0; i <= 60 * done; i++) { const [x, y] = pt(i / 60); i ? cr.lineTo(x, y) : cr.moveTo(x, y); }
  cr.stroke();
  const xs = [];
  for (let i = 0; i < count; i++) {
    const [x, y] = pt((i + 0.5) / count);
    xs.push(x);
    cr.beginPath(); cr.arc(x, y, i === nextIndex ? 4 : 2.5, 0, Math.PI * 2);
    cr.fillStyle = i === nextIndex ? '#fff' : i < nextIndex ? 'rgba(94,92,230,.95)' : 'rgba(255,255,255,.35)';
    cr.fill();
  }
  return xs;
}

/* ── pages/vitals.js ────────────────────────────────────────────────────────── */
function vitals() {
  const storage = (name, used, total, pct) => `<div class="notchfolk-vitals-storage st-box">
      <span class="notchfolk-vitals-storage-name">${name}</span>
      <div class="notchfolk-vitals-bar-track st-fill st-bin"><div class="notchfolk-vitals-bar-fill" style="width:${pct}%"></div></div>
      <span class="notchfolk-vitals-storage-value">${pct}% · ${used} / ${total}</span></div>`;
  const html = `<div class="notchfolk-vitals st-bin">
    <div class="notchfolk-vitals-column st-box-v">
      <div class="notchfolk-vitals-pulse st-box">
        <div class="notchfolk-vitals-figure st-box-v"><span class="notchfolk-vitals-figure-value">15%</span><span class="notchfolk-vitals-figure-name">CPU load</span></div>
        <canvas class="notchfolk-vitals-spark st-fill"></canvas>
        <div class="notchfolk-vitals-figure st-box-v"><span class="notchfolk-vitals-figure-value notchfolk-vitals-temp">73°C</span><span class="notchfolk-vitals-figure-note">Warm</span><span class="notchfolk-vitals-figure-name">Temperature</span></div>
      </div>
      <div class="notchfolk-vitals-info-row st-box"><span class="notchfolk-vitals-info-name">Cores</span>
        <div class="notchfolk-vitals-cores st-box">${Array.from({ length: 8 }, (_, i) => `<div class="notchfolk-vitals-core-track"><div class="notchfolk-vitals-core-fill" style="height:${[38, 22, 61, 14, 45, 30, 52, 18][i]}%"></div></div>`).join('')}</div>
        <span class="notchfolk-vitals-info-value" style="margin-left:auto">1.80 GHz</span></div>
      <div class="notchfolk-vitals-info-row st-box"><span class="notchfolk-vitals-info-name">Load</span>
        <span class="notchfolk-vitals-info-value" style="margin-left:auto">2.75 · 1.07 · 0.46</span><span class="notchfolk-vitals-info-proc">323 procs</span></div>
      <div class="notchfolk-vitals-hairline"></div>
      ${storage('Memory', '4.8 GB', '15.2 GB', 32)}
      ${storage('Swap', '0 MB', '15.2 GB', 0)}
      ${storage('Disk', '181.8 GB', '238.2 GB', 76)}
      <div class="notchfolk-vitals-hairline"></div>
      <div class="notchfolk-vitals-footer st-box">
        <span class="notchfolk-vitals-footer-value">↓ 1.2 MB/s</span>
        <span class="notchfolk-vitals-footer-value">↑ 240 KB/s</span>
        <span class="notchfolk-vitals-footer-value">Battery 86%</span>
        <span class="notchfolk-vitals-footer-value">Up 3d 4h</span></div>
    </div></div>`;
  return { html, after(root) { paintSpark(root.querySelector('.notchfolk-vitals-spark')); } };
}

function paintSpark(cv) {
  const dpr = 2, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const cr = cv.getContext('2d'); cr.scale(dpr, dpr);
  const pts = [.32, .28, .4, .35, .5, .44, .62, .5, .46, .58, .52, .66, .6, .55, .7, .62, .58, .72, .66, .6];
  const step = W / (pts.length - 1);
  cr.beginPath();
  pts.forEach((v, i) => { const x = i * step, y = H - 4 - v * (H - 10); i ? cr.lineTo(x, y) : cr.moveTo(x, y); });
  cr.strokeStyle = '#ff9f0a'; cr.lineWidth = 1.6; cr.lineJoin = 'round'; cr.stroke();
  cr.lineTo(W, H); cr.lineTo(0, H); cr.closePath();
  const g = cr.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,159,10,.26)'); g.addColorStop(1, 'rgba(255,159,10,0)');
  cr.fillStyle = g; cr.fill();
}

/* ── pages/apps.js ──────────────────────────────────────────────────────────── */
function apps() {
  const rows = [['Firefox', 96, 100, 'notchfolk-apps'], ['ChatGPT', 7, 7, 'notchfolk-claude'],
    ['Muse', 6, 6, 'notchfolk-apps'], ['Files', 3, 3, 'notchfolk-apps']];
  const hm = m => m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
  const html = `<div class="notchfolk-apps st-box-v">
    <div class="notchfolk-apps-bar st-box">
      <span class="notchfolk-apps-heading" style="flex:1 1 auto">App Usage</span>
      <span class="notchfolk-apps-total">1h 56m today</span>
      <div class="notchfolk-segmented notchfolk-apps-toggle st-box">
        <span class="notchfolk-segment checked">Today</span><span class="notchfolk-segment">7 days</span><span class="notchfolk-segment">30 days</span></div>
    </div>
    <div class="notchfolk-apps-list st-box-v">
      ${rows.map(([name, ms, pct, icon]) => `<div class="notchfolk-apps-row st-box">
        ${img(icon, 16, 'notchfolk-apps-icon')}
        <span class="notchfolk-apps-name">${name}</span>
        <div class="notchfolk-apps-track st-fill st-bin"><div class="notchfolk-apps-fill" style="width:${pct}%"></div></div>
        <span class="notchfolk-apps-time">${hm(ms)}</span></div>`).join('')}
    </div></div>`;
  return { html };
}

/* ── pages/gsconnect.js (the Devices page) ─────────────────────────────────── */
function devices() {
  const html = `<div class="notchfolk-phone-page st-box-v">
    <div class="notchfolk-phone-page-list st-box-v">
      <div class="notchfolk-phone-page-card st-box-v">
        <div class="notchfolk-phone-page-header st-box">
          <div class="notchfolk-phone-page-icon-well">${img('notchfolk-phone', 20)}</div>
          <div class="notchfolk-phone-page-identity st-box-v">
            <span class="notchfolk-phone-page-name">galyarder</span>
            <span class="notchfolk-phone-page-connection">Connected via GSConnect</span>
          </div>
          <div class="notchfolk-phone-page-battery st-box">
            <div class="notchfolk-phone-page-battery-info st-box-v">
              <span class="notchfolk-phone-page-battery-caption">Battery</span>
              <span class="notchfolk-phone-page-charge">Not charging</span>
            </div>
            ${ring({ size: 34, lineWidth: 3, progress: 0.5, color: '#ffffff', trackOpacity: 0.18, child: '<span style="font-size:9px;font-weight:700">50%</span>' })}
          </div>
        </div>
        <div class="notchfolk-phone-page-divider" style="flex:1 1 auto"></div>
        <div class="notchfolk-phone-page-actions st-box" style="flex:1 1 auto">
          <button class="notchfolk-pill st-button"><span class="notchfolk-phone-page-action-content st-box">${img('notchfolk-phone', 13)}<span>Ring phone</span></span></button>
          <button class="notchfolk-pill st-button"><span class="notchfolk-phone-page-action-content st-box">${img('notchfolk-clipboard', 13)}<span>Send clipboard</span></span></button>
        </div>
      </div>
    </div></div>`;
  return { html };
}

/* ── pages/notifications.js ─────────────────────────────────────────────────── */
function notificationReducedMotion() {
  return typeof globalThis.matchMedia === 'function'
    && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function notificationText(value) {
  return shownText(String(value ?? '').replace(/\s+/g, ' ').trim());
}

function notificationAttribute(value) {
  return esc(String(value ?? '')).replace(/"/g, '&quot;');
}

function notificationAgo(createdAtMs, nowMs) {
  const minutes = Math.max(0, Math.floor((nowMs - createdAtMs) / 60_000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h`;
  const date = new Date(createdAtMs);
  return minutes < 6 * 24 * 60
    ? date.toLocaleDateString('en-US', {weekday: 'short', day: 'numeric', month: 'short'})
    : date.toLocaleDateString('en-US', {day: 'numeric', month: 'short'});
}

function notificationRowHtml(item, caption, nowMs) {
  const id = notificationAttribute(item.id);
  const urgency = urgencyClass(item.urgency);
  const leaving = item.removeAtMs !== null && item.removeAtMs !== undefined;
  const critical = urgency === 'critical';
  const low = urgency === 'low';
  const title = notificationText(item.title || item.source);
  const body = notificationText(item.body);
  const actions = (item.actions ?? []).slice(0, MAX_ACTIONS);
  return `<div class="notchfolk-notification-slot" data-notification-id="${id}" data-leaving="${leaving ? '1' : ''}" style="position:relative;touch-action:pan-y">
    <span class="notchfolk-notification-caption" data-notification-caption ${caption ? '' : 'hidden'} style="display:${caption ? 'block' : 'none'};padding:4px 10px 5px;font-size:10px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:rgba(255,255,255,.4)">${esc(caption ?? '')}</span>
    <button type="button" class="notchfolk-notification-row ${urgency}" data-notification-activation disabled aria-disabled="true" aria-label="Available in GNOME" style="width:100%;text-align:left;opacity:.65;pointer-events:none;${critical ? 'background-color:rgba(255,69,58,.16);' : ''}">
      <span class="notchfolk-notification st-box" style="width:100%;align-items:center">
        <span class="notchfolk-notification-glyph st-bin" style="display:inline-flex;align-items:center;justify-content:center;flex:none">${img('notchfolk-bell', 12)}</span>
        <span class="notchfolk-notification-texts st-box-v" style="flex:1 1 auto;min-width:0;align-items:flex-start">
          <span class="notchfolk-notification-line st-box" style="width:100%;gap:6px;align-items:baseline">
            <span class="notchfolk-notification-title" ${low ? 'style="color:rgba(255,255,255,.62);font-weight:500"' : ''}>${esc(title)}</span>
            ${body ? `<span class="notchfolk-notification-body" ${low ? 'style="color:rgba(255,255,255,.42)"' : ''}>${esc(body)}</span>` : ''}
          </span>
        </span>
        <span class="notchfolk-notification-time" data-notification-time style="margin-left:auto;padding:0 26px 0 8px;${critical ? 'color:#ff6961;font-weight:600;' : ''}">${notificationAgo(item.createdAtMs, nowMs)}</span>
      </span>
    </button>
    ${actions.length ? `<div class="notchfolk-notification-actions st-box" style="flex-wrap:wrap;gap:6px;margin:0 8px 6px 30px;padding-top:6px">
      ${actions.map(action => `<button type="button" class="notchfolk-pill notchfolk-pill-small notchfolk-notification-action st-button notchfolk-disabled" data-notification-action disabled aria-disabled="true" style="opacity:.45" aria-label="Available in GNOME">${esc(action.label)}</button>`).join('')}
    </div>` : ''}
    <button type="button" class="notchfolk-button notchfolk-button-flat notchfolk-notification-dismiss st-button${leaving ? ' notchfolk-disabled' : ''}" data-action="notifications/dismiss" data-id="${id}" data-notification-dismiss aria-label="Dismiss" ${leaving ? 'disabled aria-disabled="true" style="opacity:.45;position:absolute;top:8px;right:8px"' : 'style="position:absolute;top:8px;right:8px"'}>${img('notchfolk-close-symbolic', 10)}</button>
  </div>`;
}

function notificationRowsHtml(state) {
  const ordered = listOrder(state.notifications.items);
  const captions = groupCaptions(ordered.map(item => urgencyRank(item.urgency)));
  return ordered.map((item, index) => notificationRowHtml(item, captions[index], state.nowMs)).join('');
}

function setNotificationFragment(node, html, context) {
  if (!node) return;
  const resolved = resolveAssetReferences(html, context.assetUrl);
  if (context.guardControls) assertControlMarkup(resolved);
  node.innerHTML = resolved;
}

function setNotificationDisabled(node, disabled) {
  if (!node) return;
  node.disabled = disabled;
  if (disabled) {
    node.setAttribute('disabled', '');
    node.setAttribute('aria-disabled', 'true');
  } else {
    node.removeAttribute('disabled');
    node.removeAttribute('aria-disabled');
  }
  node.style.opacity = disabled ? '.45' : '1';
  node.classList.toggle('notchfolk-disabled', disabled);
}

function notificationCanAnimate(root, runtime) {
  return !runtime.disposed && runtime.visible && root.isConnected !== false && !notificationReducedMotion()
    && (typeof document === 'undefined' || !document.hidden);
}

function notificationTrackAnimation(runtime, row, animation) {
  runtime.animations.add(animation);
  if (!runtime.rowAnimations.has(row)) runtime.rowAnimations.set(row, new Set());
  runtime.rowAnimations.get(row).add(animation);
  const done = () => {
    runtime.animations.delete(animation);
    runtime.rowAnimations.get(row)?.delete(animation);
  };
  animation.finished?.then(done, done);
  return animation;
}

function notificationCancelRowAnimations(runtime, row) {
  for (const animation of runtime.rowAnimations.get(row) ?? []) {
    animation.cancel();
    runtime.animations.delete(animation);
  }
  runtime.rowAnimations.delete(row);
  for (const [id, owner] of runtime.timeouts) {
    if (owner !== row) continue;
    clearTimeout(id);
    runtime.timeouts.delete(id);
  }
}

function notificationCancelAnimations(runtime) {
  for (const animation of runtime.animations) animation.cancel();
  runtime.animations.clear();
  runtime.rowAnimations.clear();
  for (const id of runtime.timeouts.keys()) clearTimeout(id);
  runtime.timeouts.clear();
}

function notificationAnimateLeaving(root, row, item, nowMs, runtime) {
  notificationCancelRowAnimations(runtime, row);
  if (!notificationCanAnimate(root, runtime)) return;
  if (typeof row.animate !== 'function') return;
  const rect = row.getBoundingClientRect?.() ?? {width: row.width || 1, height: 0};
  const width = Math.max(1, rect.width || row.width || 1);
  const height = Math.max(0, rect.height || 0);
  const exit = row.dataset.swipeOut === '1' ? `translateX(${width}px)` : 'translateX(0px)';
  const animation = row.animate([
    {opacity: row.style.opacity || '1', transform: row.style.transform || 'translateX(0px)', height: `${height}px`},
    {opacity: '0', transform: exit, height: '0px'},
  ], {
    duration: LEAVE_MS,
    delay: Math.max(0, item.removeAtMs - nowMs - LEAVE_MS),
    easing: 'ease-out',
    fill: 'forwards',
  });
  notificationTrackAnimation(runtime, row, animation);
}

function notificationSnapBack(root, row, runtime) {
  notificationCancelRowAnimations(runtime, row);
  const reset = () => {
    row.style.transform = 'translateX(0px)';
    row.style.opacity = '1';
  };
  if (!notificationCanAnimate(root, runtime)) {
    reset();
    return;
  }
  if (typeof row.animate === 'function') {
    const animation = row.animate([
      {transform: row.style.transform || 'translateX(0px)', opacity: row.style.opacity || '1'},
      {transform: 'translateX(0px)', opacity: '1'},
    ], {duration: SWIPE_BACK_MS, easing: 'ease-out', fill: 'forwards'});
    notificationTrackAnimation(runtime, row, animation);
    animation.finished?.then(() => {
      if (!runtime.disposed) reset();
      animation.cancel();
    }, () => {});
    return;
  }
  const id = setTimeout(() => {
    runtime.timeouts.delete(id);
    if (!runtime.disposed) reset();
  }, SWIPE_BACK_MS);
  runtime.timeouts.set(id, row);
}

function notificationEventRow(event) {
  return event.target?.closest?.('[data-notification-id]') ?? null;
}

function notificationReleaseDrag(runtime) {
  const drag = runtime.drag;
  if (!drag) return;
  runtime.drag = null;
  if (drag.captured) drag.row.releasePointerCapture?.(drag.pointerId);
  drag.captured = false;
}

function notificationResetDrag(runtime) {
  const drag = runtime.drag;
  if (!drag) return;
  notificationReleaseDrag(runtime);
  drag.row.style.transform = 'translateX(0px)';
  drag.row.style.opacity = '1';
}

function notificationMoveDrag(event, drag) {
  const dx = event.clientX - drag.startX;
  const x = Math.max(0, Math.min(drag.width, dx));
  drag.x = x;
  drag.row.style.transform = `translateX(${x}px)`;
  drag.row.style.opacity = String(Math.max(0, 1 - SWIPE_FADE * x / drag.width));
}

function bindNotificationPointer(root, context, runtime) {
  const listeners = [];
  const clockNow = () => context.now?.() ?? globalThis.performance?.now?.() ?? Date.now();
  const listen = (type, handler, capture = false) => {
    root.addEventListener(type, handler, capture);
    listeners.push([type, handler, capture]);
  };
  listen('pointerdown', event => {
    if (runtime.disposed || runtime.drag || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const row = notificationEventRow(event);
    if (!row || row.dataset.leaving === '1') return;
    const activation = event.target?.closest?.('[data-notification-activation]');
    const button = event.target?.closest?.('button');
    if (button && button !== activation) return;
    runtime.drag = {
      row, id: String(row.dataset.notificationId), pointerId: event.pointerId,
      pointerType: event.pointerType || 'mouse', startX: event.clientX, startY: event.clientY,
      active: false, moved: false, captured: false, width: 1, x: 0,
    };
  });
  listen('pointermove', event => {
    const drag = runtime.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const over = notificationEventRow(event);
    if (!drag.active && over && over !== drag.row) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.active) {
      if (drag.moved || Math.hypot(dx, dy) < SWIPE_START_PX) return;
      drag.moved = true;
      const rect = drag.row.getBoundingClientRect?.() ?? {width: drag.row.width || 1};
      drag.width = Math.max(1, rect.width || drag.row.width || 1);
      if (swipeDisposition({pointerType: drag.pointerType, dx, dy, width: drag.width}) === 'ignore') return;
      drag.active = true;
      notificationCancelRowAnimations(runtime, drag.row);
      try {
        drag.row.setPointerCapture?.(drag.pointerId);
        drag.captured = typeof drag.row.setPointerCapture === 'function';
      } catch {
        drag.captured = false;
      }
    }
    notificationMoveDrag(event, drag);
    event.preventDefault?.();
  });
  const release = event => {
    const drag = runtime.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.active && event.type !== 'pointercancel') notificationMoveDrag(event, drag);
    const disposition = drag.active && event.type !== 'pointercancel'
      ? swipeDisposition({
        pointerType: drag.pointerType,
        dx: event.clientX - drag.startX,
        dy: event.clientY - drag.startY,
        width: drag.width,
      })
      : 'ignore';
    if (drag.moved) runtime.clickBlocks.set(drag.row, clockNow() + SWIPE_CLICK_BLOCK_MS);
    const {row, id, active} = drag;
    notificationReleaseDrag(runtime);
    if (active && disposition === 'dismiss') {
      row.dataset.swipeOut = '1';
      context.dispatch({type: 'notifications/dismiss', id, reducedMotion: notificationReducedMotion()});
    } else if (active && event.type !== 'pointercancel') {
      notificationSnapBack(root, row, runtime);
    } else {
      row.style.transform = 'translateX(0px)';
      row.style.opacity = '1';
    }
  };
  listen('pointerup', release);
  listen('pointercancel', release);
  listen('lostpointercapture', event => {
    if (runtime.drag?.pointerId === event.pointerId) notificationResetDrag(runtime);
  });
  listen('click', event => {
    const row = notificationEventRow(event);
    if (!row) return;
    const until = runtime.clickBlocks.get(row) ?? 0;
    if (until > clockNow()) {
      event.preventDefault?.();
      event.stopPropagation?.();
    } else if (until) {
      runtime.clickBlocks.delete(row);
    }
  }, true);
  return () => {
    for (const [type, handler, capture] of listeners) root.removeEventListener(type, handler, capture);
  };
}

function notificationCreateRow(list, html) {
  const documentRef = list.ownerDocument ?? (typeof document === 'undefined' ? null : document);
  if (!documentRef) return null;
  const template = documentRef.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}

function updateNotifications(root, state, context, runtime) {
  if (runtime.disposed) return;
  const domain = state.notifications;
  const ordered = listOrder(domain.items);
  const captions = groupCaptions(ordered.map(item => urgencyRank(item.urgency)));
  const ids = new Set(ordered.map(item => String(item.id)));
  if (runtime.drag) {
    const item = ordered.find(each => String(each.id) === runtime.drag.id);
    if (!item || item.removeAtMs !== null && item.removeAtMs !== undefined) notificationResetDrag(runtime);
  }
  const dnd = root.querySelector('[data-notifications-dnd]');
  if (runtime.dnd !== domain.dnd) {
    if (dnd) {
      dnd.setAttribute('aria-pressed', String(domain.dnd));
      dnd.classList.toggle('checked', domain.dnd);
      dnd.style.backgroundColor = domain.dnd ? '#5e5ce6' : '';
      setNotificationFragment(dnd, img(domain.dnd ? 'notchfolk-bell-off' : 'notchfolk-bell', 13), context);
    }
    runtime.dnd = domain.dnd;
  }
  const note = root.querySelector('[data-notifications-dnd-note]');
  if (note) {
    note.hidden = !domain.dnd;
    note.style.display = domain.dnd ? 'flex' : 'none';
  }
  const clearable = domain.items.some(item => item.removeAtMs === null || item.removeAtMs === undefined);
  setNotificationDisabled(root.querySelector('[data-notifications-clear]'), !clearable);
  const list = root.querySelector('[data-notifications-list]');
  if (!list) return;
  for (const [id, row] of [...runtime.rows]) {
    if (ids.has(id)) continue;
    if (runtime.drag?.row === row) notificationResetDrag(runtime);
    notificationCancelRowAnimations(runtime, row);
    row.remove();
    runtime.rows.delete(id);
  }
  ordered.forEach((item, index) => {
    const id = String(item.id);
    let row = runtime.rows.get(id);
    const reference = list.children?.[index] ?? null;
    if (!row) {
      row = notificationCreateRow(list, notificationRowHtml(item, captions[index], state.nowMs));
      if (!row) return;
      runtime.rows.set(id, row);
    }
    if (reference !== row && typeof list.insertBefore === 'function') list.insertBefore(row, reference);
    const caption = row.querySelector('[data-notification-caption]');
    if (caption) {
      caption.textContent = captions[index] ?? '';
      caption.hidden = !captions[index];
      caption.style.display = captions[index] ? 'block' : 'none';
    }
    const time = row.querySelector('[data-notification-time]');
    if (time) time.textContent = notificationAgo(item.createdAtMs, state.nowMs);
    const leaving = item.removeAtMs !== null && item.removeAtMs !== undefined;
    const wasLeaving = row.dataset.leaving === '1';
    row.dataset.leaving = leaving ? '1' : '';
    setNotificationDisabled(row.querySelector('[data-notification-dismiss]'), leaving);
    if (leaving && !wasLeaving) notificationAnimateLeaving(root, row, item, state.nowMs, runtime);
  });
  const empty = root.querySelector('[data-notifications-empty]');
  const isEmpty = ordered.length === 0;
  list.style.display = isEmpty ? 'none' : '';
  if (empty && runtime.empty !== isEmpty) {
    empty.hidden = !isEmpty;
    empty.style.display = isEmpty ? 'flex' : 'none';
    notificationCancelRowAnimations(runtime, empty);
    if (isEmpty && notificationCanAnimate(root, runtime) && typeof empty.animate === 'function') {
      empty.style.opacity = '0';
      const animation = empty.animate([{opacity: '0'}, {opacity: '1'}], {
        duration: EMPTY_FADE_MS, easing: 'ease-out', fill: 'forwards',
      });
      notificationTrackAnimation(runtime, empty, animation);
      animation.finished?.then(() => {
        if (!runtime.disposed) empty.style.opacity = '1';
        animation.cancel();
      }, () => {});
    } else {
      empty.style.opacity = '1';
    }
    runtime.empty = isEmpty;
  }
}

function notifications(state, context) {
  const domain = state.notifications;
  const clearable = domain.items.some(item => item.removeAtMs === null || item.removeAtMs === undefined);
  const runtime = {
    rows: new Map(), animations: new Set(), rowAnimations: new Map(), timeouts: new Map(),
    drag: null, clickBlocks: new WeakMap(), disposed: false, visible: true, observer: null,
    dnd: domain.dnd, empty: domain.items.length === 0,
  };
  const html = `<div class="notchfolk-notifications st-box-v" style="width:100%;height:100%;min-height:0">
    <div class="notchfolk-notifications-bar st-box" data-notifications-header style="align-items:center">
      <span class="notchfolk-notifications-heading" style="flex:1 1 auto">Notifications</span>
      <button type="button" class="notchfolk-button notchfolk-button-round notchfolk-pill-small notchfolk-dnd-toggle st-button${domain.dnd ? ' checked' : ''}" data-action="notifications/toggle-dnd" data-notifications-dnd aria-label="Do Not Disturb" aria-pressed="${domain.dnd}" style="${domain.dnd ? 'background-color:#5e5ce6;' : ''}">${img(domain.dnd ? 'notchfolk-bell-off' : 'notchfolk-bell', 13)}</button>
      <button type="button" class="notchfolk-button notchfolk-pill-small notchfolk-notifications-clear st-button${clearable ? '' : ' notchfolk-disabled'}" data-action="notifications/clear" data-notifications-clear aria-label="Clear notifications" ${clearable ? '' : 'disabled aria-disabled="true"'} style="opacity:${clearable ? '1' : '.45'}">Clear</button>
    </div>
    <div class="notchfolk-notifications-dnd-note st-box" data-notifications-dnd-note ${domain.dnd ? '' : 'hidden'} style="display:${domain.dnd ? 'flex' : 'none'};align-items:center">
      ${img('notchfolk-bell-off', 10)}<span class="notchfolk-notifications-dnd-text">Do Not Disturb: new ones wait here; urgent ones still show</span>
    </div>
    <div style="position:relative;flex:1 1 auto;min-height:0;overflow:auto">
      <div class="notchfolk-notification-list st-box-v" data-notifications-list style="touch-action:pan-y;${domain.items.length ? '' : 'display:none'}">${notificationRowsHtml(state)}</div>
      <div class="notchfolk-empty st-box-v" data-notifications-empty ${domain.items.length ? 'hidden' : ''} style="position:absolute;inset:0;align-items:center;justify-content:center;display:${domain.items.length ? 'none' : 'flex'}">
        ${img('notchfolk-bell', 24, 'notchfolk-empty-icon')}
        <span class="notchfolk-empty-title">No notifications</span>
        <span class="notchfolk-empty-hint">You’re all caught up</span>
      </div>
    </div>
  </div>`;
  return {
    html,
    update: (root, nextState, nextContext) => updateNotifications(root, nextState, nextContext, runtime),
    after(root, nextContext) {
      for (const row of root.querySelectorAll('[data-notification-id]')) {
        runtime.rows.set(String(row.dataset.notificationId), row);
      }
      const removeListeners = bindNotificationPointer(root, nextContext, runtime);
      if (typeof IntersectionObserver !== 'undefined') {
        runtime.observer = new IntersectionObserver(entries => {
          runtime.visible = entries.at(-1)?.isIntersecting ?? false;
          if (!runtime.visible) {
            notificationCancelAnimations(runtime);
            notificationResetDrag(runtime);
          }
        });
        runtime.observer.observe(root);
      }
      updateNotifications(root, nextContext.getState(), nextContext, runtime);
      return () => {
        if (runtime.disposed) return;
        runtime.disposed = true;
        notificationResetDrag(runtime);
        notificationCancelAnimations(runtime);
        runtime.observer?.disconnect();
        removeListeners();
        runtime.rows.clear();
      };
    },
  };
}

/* ── pages/tasks.js (Reminders) ─────────────────────────────────────────────── */
function tasks() {
  const open = [['Ship the shelf scroll fix', 'today'], ['Reply to Zickrian on the PR', 'today'],
    ['Record the island demo', 'tomorrow'], ['Write the changelog entry', 'Fri']];
  const upcoming = [['Design review', 'Mon 10:00'], ['Niyatna kit e2e run', 'Tue 09:30']];
  const row = ([title, when], done = false) => `<div class="notchfolk-reminder st-box ${done ? 'notchfolk-reminder-done' : ''}">
      <div class="notchfolk-reminder-check st-bin">${done ? img('notchfolk-check-symbolic', 10, 'notchfolk-reminder-checkmark') : ''}</div>
      <div class="notchfolk-reminder-content st-box-v">
        <div class="notchfolk-reminder-title-box st-bin">
          <span class="notchfolk-reminder-title ${done ? 'done' : ''}">${esc(title)}</span>
        </div>
        <span class="notchfolk-reminder-scheduled-time">${esc(when)}</span>
      </div>
      <button class="notchfolk-button notchfolk-button-flat st-button" aria-label="Remove">${img('notchfolk-close-symbolic', 11)}</button>
    </div>`;
  const schedRow = ([title, when]) => `<div class="notchfolk-reminder-scheduled-row st-box">
      <span class="notchfolk-reminder-scheduled-marker"></span>
      <span class="notchfolk-reminder-scheduled-text">${esc(title)}</span>
      <span class="notchfolk-reminder-scheduled-time">${esc(when)}</span></div>`;
  const html = `<div class="notchfolk-reminders st-bin">
    <div class="notchfolk-reminders-layout st-box">
      <div class="notchfolk-reminders-summary st-box-v">
        <span class="notchfolk-reminders-title">Reminders</span>
        <span class="notchfolk-reminders-progress">${open.length}</span>
        <span class="notchfolk-reminders-progress-summary">open · 2 done today</span>
        <div class="notchfolk-reminders-actions st-box">
          <button class="notchfolk-reminders-action notchfolk-reminders-add-action st-button"><span class="notchfolk-reminders-action-contents st-box">${img('notchfolk-plus-symbolic', 12)}<span class="notchfolk-reminders-action-label">Add task</span></span></button>
          <button class="notchfolk-reminders-action notchfolk-reminders-edit-action st-button"><span class="notchfolk-reminders-action-contents st-box">${img('notchfolk-text', 12)}<span class="notchfolk-reminders-action-label">Edit</span></span></button>
        </div>
      </div>
      <div class="notchfolk-reminders-content st-box-v">
        <div class="notchfolk-reminders-scroll-content st-box-v">
          <div class="notchfolk-reminder-list st-box-v">${open.map(r => row(r)).join('')}</div>
          <div class="notchfolk-reminders-scheduled st-box-v">
            <div class="notchfolk-reminders-scheduled-heading st-box"><span class="notchfolk-reminders-scheduled-title">Upcoming</span><span class="notchfolk-reminders-scheduled-count">${upcoming.length}</span></div>
            <div class="notchfolk-reminders-scheduled-list st-box-v">${upcoming.map(schedRow).join('')}</div>
          </div>
        </div>
      </div>
    </div></div>`;
  return { html };
}

/* ── pages/calendar.js ──────────────────────────────────────────────────────── */
const CALENDAR_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CALENDAR_OWN_COLOR = 'rgb(255, 159, 10)';
const CALENDAR_DESKTOP_COLOR = 'rgb(10, 132, 255)';

function calendarAttribute(value) {
  return esc(value).replace(/"/g, '&quot;');
}

function calendarDay(value) {
  const [year, month, day] = String(value).split('-').map(Number);
  return new Date(year, month - 1, day);
}

function calendarEventTimes(event) {
  const day = calendarDay(event.date);
  if (event.allDay || !event.start) {
    const start = startOfDay(day);
    return {start, end: event.allDay ? addDays(start, 1) : null};
  }
  const at = value => {
    const [hours, minutes] = String(value).split(':').map(Number);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
  };
  return {start: at(event.start), end: event.end ? at(event.end) : null};
}

function calendarMonth(state) {
  const {calendar, nowMs} = state;
  const month = new Date(calendar.monthMs);
  const today = dayKey(new Date(nowMs));
  const desktop = calendar.events.filter(event => !event.own).map(event => {
    const times = calendarEventTimes(event);
    return {...event, date: times.start, end: times.end};
  });
  const own = calendar.events.filter(event => event.own);
  const busy = busyDays(month, (begin, end) => desktop.filter(event => event.date < end && (event.end ?? event.date) > begin), own);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = (month.getDay() + 6) % 7;
  const rows = Math.ceil((lead + daysInMonth) / 7);
  const weeks = Array.from({length: rows}, (_, row) => `<div class="notchfolk-cal-week st-box">${Array.from({length: 7}, (_, column) => {
    const number = row * 7 + column - lead + 1;
    if (number < 1 || number > daysInMonth) return '<span class="notchfolk-cal-cell"></span>';
    const day = new Date(month.getFullYear(), month.getMonth(), number);
    const key = dayKey(day);
    const selected = key === calendar.selectedDay;
    const isToday = key === today;
    const hasEvents = busy.has(number);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const classes = ['notchfolk-cal-day', 'st-button', isToday ? 'today' : selected ? 'selected' : weekend ? 'weekend' : ''].filter(Boolean).join(' ');
    const label = day.toLocaleDateString('en-US', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
    return `<span class="notchfolk-cal-cell"><button type="button" class="${classes}" data-action="calendar/select-day" data-day="${key}" aria-pressed="${selected}"${isToday ? ' data-today="true"' : ''}${hasEvents ? ' data-busy="true"' : ''} aria-label="${calendarAttribute(label)}" style="position:relative"><span class="notchfolk-cal-day-number">${number}</span>${hasEvents ? `<span class="notchfolk-cal-dot${isToday ? ' on-today' : ''}" aria-hidden="true"></span>` : ''}</button></span>`;
  }).join('')}</div>`).join('');
  const monthName = month.toLocaleDateString('en-US', {month: 'long'}).toUpperCase();
  return `<div class="notchfolk-cal-month st-box-v">
    <div class="notchfolk-cal-month-header st-box">
      <button type="button" class="notchfolk-cal-month-title st-button" data-action="calendar/today" aria-label="Go to today"><span class="notchfolk-cal-month-title-box st-box"><span class="notchfolk-cal-month-name">${monthName}</span><span class="notchfolk-cal-year">${month.getFullYear()}</span></span></button>
      <button type="button" class="notchfolk-button notchfolk-button-flat notchfolk-cal-arrow st-button" data-action="calendar/month" data-direction="-1" aria-label="Previous month">${img('notchfolk-chevron-left-symbolic', 12)}</button>
      <button type="button" class="notchfolk-button notchfolk-button-flat notchfolk-cal-arrow st-button" data-action="calendar/month" data-direction="1" aria-label="Next month">${img('notchfolk-chevron-right-symbolic', 12)}</button>
    </div>
    <div class="notchfolk-cal-weekdays st-box">${CALENDAR_WEEKDAYS.map((day, index) => `<span class="notchfolk-cal-weekday${index > 4 ? ' weekend' : ''}">${day}</span>`).join('')}</div>
    <div class="notchfolk-cal-grid st-box-v${rows > 5 ? ' notchfolk-cal-six-weeks' : ''}">${weeks}</div>
  </div>`;
}

function calendarAgendaEvents(state) {
  return state.calendar.events.filter(event => event.date === state.calendar.selectedDay).map(event => ({
    ...event, ...calendarEventTimes(event), allDay: Boolean(event.allDay),
  })).sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start - b.start);
}

function calendarEventRow(event, mark) {
  const own = Boolean(event.own);
  const color = own ? CALENDAR_OWN_COLOR : CALENDAR_DESKTOP_COLOR;
  const id = calendarAttribute(event.id);
  const title = calendarAttribute(event.title);
  const duration = event.allDay ? 'All day' : durationText(event.start, event.end);
  const relative = mark === 'next' ? untilText(event.start, new Date(event.nowMs)) : mark === 'now' ? 'Now' : '';
  const range = event.allDay ? '' : `${event.startText}–${event.endText ?? ''}`;
  return `<div class="notchfolk-cal-event st-box ${own ? 'own' : 'desktop'}" data-event-id="${id}" data-event-own="${own}">
    <span class="notchfolk-cal-event-dot" style="background:${color}" aria-hidden="true"></span>
    <span class="notchfolk-cal-event-title">${esc(event.title)}</span>
    <span class="notchfolk-cal-event-source">${own ? 'Personal' : 'Desktop'}</span>
    <span class="notchfolk-cal-event-time">${esc(range)}</span>
    <span class="notchfolk-cal-event-meta">${esc([duration, relative].filter(Boolean).join(' · '))}</span>
    ${own ? `<button type="button" class="notchfolk-cal-action st-button" data-action="calendar/start-edit" data-id="${id}" aria-label="Edit ${title}">Edit</button>
    <button type="button" class="notchfolk-button notchfolk-button-flat st-button" data-action="calendar/remove" data-id="${id}" aria-label="Remove ${title}">${img('notchfolk-close-symbolic', 11)}</button>` : ''}
  </div>`;
}

function calendarAgenda(state) {
  const {calendar, nowMs} = state;
  const selected = calendarDay(calendar.selectedDay);
  const today = dayKey(new Date(nowMs));
  const events = calendarAgendaEvents(state);
  const marks = calendar.selectedDay === today ? agendaMarks(events, new Date(nowMs)) : null;
  const dayName = calendar.selectedDay === today
    ? 'Today'
    : selected.toLocaleDateString('en-US', {weekday: 'long'});
  const dateName = selected.toLocaleDateString('en-US', {day: 'numeric', month: 'long'});
  const rows = events.map((event, index) => calendarEventRow({
    ...event, nowMs,
    startText: event.allDay ? '' : `${String(event.start.getHours()).padStart(2, '0')}:${String(event.start.getMinutes()).padStart(2, '0')}`,
    endText: event.end && !event.allDay ? `${String(event.end.getHours()).padStart(2, '0')}:${String(event.end.getMinutes()).padStart(2, '0')}` : '',
  }, marks?.states[index] ?? '')).join('');
  return `<div class="notchfolk-cal-agenda st-box-v" style="flex:1 1 auto;min-width:0">
    <div class="notchfolk-cal-day-header st-box">
      <span class="notchfolk-cal-day-name" style="flex:1 1 auto">${dayName}, ${dateName}</span>
      <button type="button" class="notchfolk-button notchfolk-button-flat notchfolk-cal-world-toggle st-button" data-action="calendar/toggle-world" data-calendar-world aria-pressed="false" aria-label="World Clocks">${img('notchfolk-globe', 13)}</button>
      <button type="button" class="notchfolk-cal-today st-button" data-action="calendar/today">Today</button>
    </div>
    <button type="button" class="notchfolk-entry notchfolk-cal-add st-button" data-action="calendar/start-add" aria-label="Add event" style="text-align:left">${img('notchfolk-plus-symbolic', 12)} Add event</button>
    <div class="notchfolk-cal-events st-box-v">${rows || '<span class="notchfolk-cal-empty">No events</span>'}</div>
  </div>`;
}

function calendarWorldTime(timezone, at) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(at);
}

function calendarWorldIcon(timezone, at) {
  const hour = Number(new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hour: '2-digit', hour12: false,
  }).format(at)) % 24;
  if (hour >= 19 || hour < 6) return 'notchfolk-moon';
  return hour >= 16 ? 'notchfolk-sunset-symbolic' : 'notchfolk-sun-symbolic';
}

function calendarWorld(state) {
  const {calendar, nowMs} = state;
  return `<div class="notchfolk-cal-agenda st-box-v" style="flex:1 1 auto;min-width:0">
    <div class="notchfolk-cal-day-header st-box">
      <span class="notchfolk-cal-day-name" style="flex:1 1 auto">World Clocks</span>
      <button type="button" class="notchfolk-button notchfolk-button-flat notchfolk-cal-world-toggle st-button" data-action="calendar/toggle-world" data-calendar-world aria-pressed="true" aria-label="Hide World Clocks">${img('notchfolk-globe', 13)}</button>
      <button type="button" class="notchfolk-cal-today st-button" data-action="calendar/today">Today</button>
    </div>
    <div class="notchfolk-cal-events notchfolk-cal-world st-box-v">${calendar.cities.map(city => `<div class="notchfolk-cal-world-row st-box" data-world-city="${calendarAttribute(city.timezone)}">
      ${img(calendarWorldIcon(city.timezone, new Date(nowMs)), 16, 'notchfolk-cal-world-icon')}
      <span class="notchfolk-cal-world-city" style="flex:1 1 auto">${esc(city.name)}</span>
      <span class="notchfolk-cal-world-time" data-world-time="${calendarAttribute(city.timezone)}">${calendarWorldTime(city.timezone, new Date(nowMs))}</span>
    </div>`).join('')}</div>
  </div>`;
}

function calendarForm(state) {
  const draft = state.calendar.draft;
  const title = draft.mode === 'edit' ? 'Edit event' : 'Add event';
  const field = (label, name, type, value) => `<label class="notchfolk-cal-field st-box-v">${label}<input class="notchfolk-cal-form-entry" type="${type}" value="${calendarAttribute(value)}" data-action="calendar/change-draft" data-field="${name}" data-focus-key="calendar:${name}" aria-label="${label}" required></label>`;
  return `<div class="notchfolk-cal-agenda st-box-v" style="flex:1 1 auto;min-width:0">
    <div class="notchfolk-cal-day-header st-box"><span class="notchfolk-cal-day-name" style="flex:1 1 auto">${title}</span></div>
    <form class="notchfolk-cal-form st-box-v" data-action="calendar/save" aria-label="${title}">
      ${field('Title', 'title', 'text', draft.title)}
      ${field('Date', 'date', 'date', draft.date)}
      ${field('Start', 'start', 'time', draft.start)}
      ${field('End', 'end', 'time', draft.end)}
      <label class="notchfolk-cal-field st-box-v">Calendar<select class="notchfolk-cal-form-entry" data-action="calendar/change-draft" data-field="calendar" aria-label="Calendar" required>
        ${['Personal', 'Desktop'].map(name => `<option value="${name}"${draft.calendar === name ? ' selected' : ''}>${name}</option>`).join('')}
      </select></label>
      <span class="notchfolk-cal-time-error" data-calendar-error role="alert">${esc(draft.error)}</span>
      <div class="notchfolk-cal-controls st-box" style="gap:6px">
        <button type="button" class="notchfolk-cal-action st-button" data-action="calendar/cancel-form" data-focus-key="calendar:cancel">Cancel</button>
        <button type="submit" data-action="calendar/save" data-event="submit" class="notchfolk-cal-action notchfolk-cal-primary st-button" data-focus-key="calendar:save">Save</button>
      </div>
    </form>
  </div>`;
}

function updateCalendar(el, state) {
  const error = el.querySelector('[data-calendar-error]');
  if (error) error.textContent = state.calendar.draft?.error ?? '';
  if (!state.calendar.showWorldClocks) return;
  const at = new Date(state.nowMs);
  for (const node of el.querySelectorAll('[data-world-time]')) {
    node.textContent = calendarWorldTime(node.dataset.worldTime, at);
  }
}

function calendar(state) {
  const html = `<div class="notchfolk-calendar st-box" style="width:100%;height:100%;gap:24px">
    ${calendarMonth(state)}
    ${state.calendar.draft ? calendarForm(state) : state.calendar.showWorldClocks ? calendarWorld(state) : calendarAgenda(state)}
  </div>`;
  if (!state.calendar.draft && !state.calendar.showWorldClocks) return {html};
  return {html, update: (el, nextState) => updateCalendar(el, nextState)};
}


/* ── pages/media.js (Now playing) ───────────────────────────────────────────── */
function mediaDuration(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const rest = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

function mediaTimes(view) {
  return [
    mediaDuration(Math.floor(view.positionMs / 1000)),
    view.lengthMs > 0 ? `−${mediaDuration(Math.ceil((view.lengthMs - view.positionMs) / 1000))}` : '',
  ];
}

function mediaProgress(view) {
  const [elapsed, remaining] = mediaTimes(view);
  const fraction = view.lengthMs > 0 ? Math.min(1, Math.max(0, view.positionMs / view.lengthMs)) : 0;
  return `<div class="notchfolk-player-progress st-box" style="width:100%">
    <span class="notchfolk-time" data-media-elapsed>${elapsed}</span>
    <input class="notchfolk-slider notchfolk-seek" type="range" min="0" max="1" step="0.001" value="${fraction}" data-action="media/seek" aria-label="Seek" style="width:100%">
    <span class="notchfolk-time notchfolk-time-end" data-media-remaining>${remaining}</span>
  </div>`;
}

function mediaTransport(view) {
  const label = view.playing ? 'Pause' : 'Play';
  const icon = view.playing ? 'notchfolk-pause-symbolic' : 'notchfolk-play-symbolic';
  return `<div class="notchfolk-transport st-box" style="align-self:center">
    <button class="notchfolk-button notchfolk-button-flat st-button" data-action="media/previous" aria-label="Previous">${img('notchfolk-backward-symbolic', 18)}</button>
    <button class="notchfolk-button notchfolk-button-round st-button" data-action="media/play-pause" data-media-play aria-label="${label}">${img(icon, 18)}</button>
    <button class="notchfolk-button notchfolk-button-flat st-button" data-action="media/next" aria-label="Next">${img('notchfolk-forward-symbolic', 18)}</button>
  </div>`;
}

function mediaModeButtons(view, mode) {
  const lyrics = mode === 'lyrics';
  const audio = mode === 'audio';
  return `<button class="notchfolk-button notchfolk-button-flat st-button" data-action="media/mode" data-mode="lyrics" data-mode-button="lyrics" aria-label="${lyrics ? 'Hide lyrics' : 'Show lyrics'}" aria-pressed="${lyrics}">${img(lyrics ? 'notchfolk-lyrics-fill' : 'notchfolk-lyrics', 16)}</button>
    <button class="notchfolk-button notchfolk-button-flat st-button" data-action="media/mode" data-mode="audio" data-mode-button="audio" aria-label="${audio ? 'Back to the player' : 'Volume and output'}" aria-pressed="${audio}">${img(audio ? 'notchfolk-output-fill' : 'notchfolk-output', 16)}</button>`;
}

function mediaKaraoke(view) {
  return `<button class="notchfolk-pill notchfolk-karaoke-toggle${view.karaoke ? ' on' : ''}" data-action="media/toggle-karaoke" data-media-karaoke aria-pressed="${view.karaoke}">Karaoke</button>`;
}

function mediaDismiss(view) {
  return `<button class="notchfolk-button notchfolk-button-flat st-button" data-action="media/dismiss" data-media-dismiss aria-label="Hide until it plays again" ${view.playing ? 'hidden disabled aria-disabled="true" style="opacity:.45"' : 'aria-disabled="false" style="opacity:1"'}>${img('notchfolk-close-symbolic', 14)}</button>`;
}

function mediaChoose(view) {
  return `<label class="notchfolk-demo-track-choice">Track
    <select data-action="media/choose" aria-label="Choose track">
      ${view.tracks.map(track => `<option value="${track.id}" ${track.id === view.track.id ? 'selected' : ''}>${esc(track.title)}</option>`).join('')}
    </select>
  </label>`;
}

function mediaCover(view, size) {
  return `<div class="notchfolk-player-art st-bin" style="width:${size}px;height:${size}px;flex:none">
    <img data-media-cover src="${view.track.cover}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:12px">
    <div class="notchfolk-app-badge">${img('notchfolk-music', 12)}</div>
  </div>`;
}

function mediaLyricLines(view) {
  if (!view.lines.length) return '<span class="notchfolk-lyric-empty">No timed lyrics in this fixture</span>';
  return view.lines.map((line, index) => {
    const active = index === view.lyricIndex;
    return `<button type="button" class="notchfolk-lyric-line${active ? ' active' : ' plain'}" data-action="media/activate-line" data-value="${line.time_ms}" data-lyric-index="${index}" aria-pressed="${active}" ${active ? 'data-active="1"' : ''}>${esc(line.text)}</button>`;
  }).join('');
}

function mediaPlayer(view, mode) {
  return `<div class="notchfolk-media st-bin">
    <div class="notchfolk-player st-box">
      ${mediaCover(view, 104)}
      <div class="notchfolk-player-column st-box-v" style="flex:1 1 auto;min-width:0">
        <div class="notchfolk-player-head st-box" style="width:100%">
          <div class="notchfolk-player-texts st-box-v" style="flex:1 1 auto;min-width:0;align-items:flex-start">
            <span class="notchfolk-track-title" data-media-title>${esc(view.track.title)}</span>
            <span class="notchfolk-track-subtitle" data-media-artist>${esc(view.track.artist)} · ${view.track.year}</span>
          </div>
          <div class="notchfolk-player-modes st-box" style="flex:none">
            ${mediaKaraoke(view)}${mediaModeButtons(view, mode)}${mediaDismiss(view)}
          </div>
        </div>
        ${mediaChoose(view)}${mediaProgress(view)}${mediaTransport(view)}
      </div>
    </div>
  </div>`;
}

function mediaLyrics(view, mode) {
  const bars = [5, 9, 6, 11].map(height => `<div class="notchfolk-bar" style="height:${height}px"></div>`).join('');
  return `<div class="notchfolk-page notchfolk-lyrics-layout st-box" style="width:100%;height:100%">
    <div class="notchfolk-lyrics-side st-box-v">
      <div class="notchfolk-player-top st-box">
        ${mediaCover(view, 64)}
        <div class="notchfolk-player-texts st-box-v" style="flex:1 1 auto;min-width:0">
          <span class="notchfolk-side-title" data-media-title>${esc(view.track.title)}</span>
          <span class="notchfolk-side-artist" data-media-artist>${esc(view.track.artist)} · ${view.track.year}</span>
          <div class="notchfolk-bars notchfolk-side-bars st-box" style="align-items:flex-end">${bars}</div>
        </div>
      </div>
      ${mediaProgress(view)}
      <div class="notchfolk-lyrics-controls st-box" style="width:100%">
        ${mediaKaraoke(view)}${mediaModeButtons(view, mode)}${mediaTransport(view)}${mediaDismiss(view)}
      </div>
    </div>
    <div class="notchfolk-lyrics st-bin" style="flex:1 1 auto;min-width:0">
      <div class="notchfolk-lyrics-column st-box-v" style="width:100%;height:100%;gap:0;justify-content:center">
        <div class="notchfolk-lyrics-scroll st-box-v" data-media-lyrics style="gap:2px">${mediaLyricLines(view)}</div>
      </div>
    </div>
  </div>`;
}

function mediaAudio(view, mode) {
  return `<div class="notchfolk-media notchfolk-audio st-box-v">
    <div class="notchfolk-volume-row st-box">
      <button class="notchfolk-button notchfolk-button-flat st-button" data-action="media/toggle-mute" data-media-mute aria-label="${view.muted ? 'Unmute' : 'Mute'}" aria-pressed="${view.muted}">${img(view.muted ? 'notchfolk-speaker-off-symbolic' : 'notchfolk-speaker-2-symbolic', 18)}</button>
      <input type="range" min="0" max="1" step="0.01" value="${view.volume}" data-action="media/set-volume" aria-label="Volume">
      <span data-media-volume-text>${view.muted ? 'Muted' : `${Math.round(view.volume * 100)}%`}</span>
      ${mediaModeButtons(view, mode)}
    </div>
    <div class="notchfolk-output-list st-box-v">
      ${view.outputs.map(output => {
        const active = output.id === view.outputId;
        return `<button type="button" class="notchfolk-output-button${active ? ' active' : ''}" data-action="media/set-output" data-id="${output.id}" data-output-id="${output.id}" aria-pressed="${active}">${esc(output.name)}</button>`;
      }).join('')}
    </div>
    ${mediaChoose(view)}${mediaProgress(view)}${mediaTransport(view)}
  </div>`;
}

function setMediaFragment(node, html, context) {
  const resolved = resolveAssetReferences(html, context.assetUrl);
  if (context.guardControls) assertControlMarkup(resolved);
  node.innerHTML = resolved;
}

function setMediaDisabled(node, disabled) {
  if (!node) return;
  node.disabled = disabled;
  node.setAttribute('aria-disabled', String(disabled));
  if (disabled) node.setAttribute('disabled', '');
  else node.removeAttribute('disabled');
  node.style.opacity = disabled ? '.45' : '1';
}

function updateMedia(el, state, context, rendered) {
  const view = mediaView(state, state.nowMs);
  if (!view.available || !view.track) return;
  const mode = view.mode;
  const text = (selector, value) => {
    const node = el.querySelector(selector);
    if (node) node.textContent = value;
  };
  text('[data-media-title]', view.track.title);
  text('[data-media-artist]', `${view.track.artist} · ${view.track.year}`);
  const cover = el.querySelector('[data-media-cover]');
  if (cover) cover.src = context.assetUrl(view.track.cover);
  const choose = el.querySelector('[data-action="media/choose"]');
  if (choose) choose.value = view.track.id;
  const [elapsed, remaining] = mediaTimes(view);
  text('[data-media-elapsed]', elapsed);
  text('[data-media-remaining]', remaining);
  const seek = el.querySelector('[data-action="media/seek"]');
  if (seek) seek.value = view.lengthMs > 0 ? Math.min(1, Math.max(0, view.positionMs / view.lengthMs)) : 0;
  const play = el.querySelector('[data-media-play]');
  if (play) {
    play.setAttribute('aria-label', view.playing ? 'Pause' : 'Play');
    setMediaFragment(play, img(view.playing ? 'notchfolk-pause-symbolic' : 'notchfolk-play-symbolic', 18), context);
  }
  const dismiss = el.querySelector('[data-media-dismiss]');
  setMediaDisabled(dismiss, view.playing);
  if (dismiss) dismiss.hidden = view.playing;
  setMediaDisabled(el.querySelector('[data-action="media/previous"]'), view.tracks.length < 2);
  setMediaDisabled(el.querySelector('[data-action="media/next"]'), view.tracks.length < 2);
  for (const node of el.querySelectorAll('[data-mode-button]')) {
    const active = node.dataset.modeButton === mode;
    const lyrics = node.dataset.modeButton === 'lyrics';
    node.setAttribute('aria-pressed', String(active));
    node.setAttribute('aria-label', lyrics
      ? active ? 'Hide lyrics' : 'Show lyrics'
      : active ? 'Back to the player' : 'Volume and output');
    node.classList.toggle('on', active);
    const icon = lyrics
      ? active ? 'notchfolk-lyrics-fill' : 'notchfolk-lyrics'
      : active ? 'notchfolk-output-fill' : 'notchfolk-output';
    setMediaFragment(node, img(icon, 16), context);
  }
  const karaoke = el.querySelector('[data-media-karaoke]');
  if (karaoke) {
    karaoke.setAttribute('aria-pressed', String(view.karaoke));
    karaoke.classList.toggle('on', view.karaoke);
  }
  const volume = el.querySelector('[data-action="media/set-volume"]');
  if (volume) volume.value = view.volume;
  text('[data-media-volume-text]', view.muted ? 'Muted' : `${Math.round(view.volume * 100)}%`);
  const mute = el.querySelector('[data-media-mute]');
  if (mute) {
    mute.setAttribute('aria-label', view.muted ? 'Unmute' : 'Mute');
    mute.setAttribute('aria-pressed', String(view.muted));
    setMediaFragment(mute, img(view.muted ? 'notchfolk-speaker-off-symbolic' : 'notchfolk-speaker-2-symbolic', 18), context);
  }
  for (const node of el.querySelectorAll('[data-output-id]')) {
    const active = node.dataset.outputId === view.outputId;
    node.setAttribute('aria-pressed', String(active));
    node.classList.toggle('active', active);
  }
  if (rendered.trackId !== view.track.id) {
    const container = el.querySelector('[data-media-lyrics]');
    if (container) setMediaFragment(container, mediaLyricLines(view), context);
    rendered.trackId = view.track.id;
  }
  for (const node of el.querySelectorAll('[data-lyric-index]')) {
    const active = Number(node.dataset.lyricIndex) === view.lyricIndex;
    node.setAttribute('aria-pressed', String(active));
    if (active) node.setAttribute('data-active', '1');
    else node.removeAttribute('data-active');
    node.classList.toggle('active', active);
    node.classList.toggle('plain', !active);
  }
}

function mediaPage(state, context) {
  const view = mediaView(state, state.nowMs);
  const mode = view.mode;
  const html = !view.available ? '<div class="notchfolk-media-empty">No local track</div>'
    : mode === 'lyrics' ? mediaLyrics(view, mode)
      : mode === 'audio' ? mediaAudio(view, mode)
        : mediaPlayer(view, mode);
  const rendered = {trackId: view.track?.id ?? null};
  return {
    html,
    update: (el, nextState, nextContext) => updateMedia(el, nextState, nextContext, rendered),
  };
}

function music(state, context) {
  return mediaPage(state, context);
}


/* ── pages/usage.js (AI usage) ──────────────────────────────────────────────── */
function usage() {
  const limits = [['5-hour window', 'resets in 2h 14m', 78, 'high'], ['Weekly', 'resets Mon 09:00', 41, 'ok'],
    ['Opus', 'resets in 3d', 12, 'low']];
  const html = `<div class="notchfolk-usage st-bin">
    <div class="st-box" style="width:100%;height:100%;align-items:stretch">
      <div class="notchfolk-usage-card st-bin" style="flex:1 1 auto;min-width:0">
        <div class="notchfolk-usage-content st-box-v" style="width:100%">
          <div class="notchfolk-usage-head st-box" style="width:100%">
            ${img('notchfolk-claude', 18, 'notchfolk-usage-logo')}
            <span class="notchfolk-usage-name">Claude</span>
            <span class="notchfolk-usage-plan">Max 20×</span>
            <span class="notchfolk-usage-reset" style="margin-left:auto">updated 2m ago</span>
          </div>
          <div class="notchfolk-usage-limits st-box-v" style="width:100%">
            ${limits.map(([name, reset, pct, level]) => `<div class="notchfolk-usage-limit st-box-v" style="width:100%">
              <div class="notchfolk-usage-line st-box" style="width:100%">
                <span class="notchfolk-usage-window" style="flex:1 1 auto">${name}</span>
                <span class="notchfolk-usage-reset">${reset}</span>
                <span class="notchfolk-usage-percent ${level}">${pct}%</span>
              </div>
              <div class="notchfolk-usage-track st-fill"><div class="notchfolk-usage-fill ${level}" style="width:${pct}%"></div></div>
            </div>`).join('')}
          </div>
        </div>
      </div>
      <div class="notchfolk-usage-dots st-box-v" style="flex:none">
        <button class="notchfolk-usage-dot shown st-button" aria-label="Claude"></button>
        <button class="notchfolk-usage-dot st-button" aria-label="Codex"></button>
      </div>
    </div></div>`;
  return { html };
}


/* ── pages/weather.js ───────────────────────────────────────────────────────── */
function weather() {
  const hours = [['13', 28, 'weather-few-clouds-symbolic'], ['14', 29, 'weather-few-clouds-symbolic'], ['15', 29, 'weather-showers-scattered-symbolic'],
    ['16', 28, 'weather-showers-scattered-symbolic'], ['17', 27, 'weather-few-clouds-symbolic'], ['18', 26, 'weather-clear-night-symbolic'],
    ['19', 25, 'weather-clear-night-symbolic'], ['20', 25, 'weather-clear-night-symbolic']];
  const days = [['Today', 30, 24], ['Mon', 31, 24], ['Tue', 29, 23], ['Wed', 28, 23], ['Thu', 27, 22]];
  const stat = (title, value, icon) => `<div class="notchfolk-weather-stat st-box-v">
      <div class="notchfolk-weather-stat-heading st-box">${img(icon, 12, 'notchfolk-weather-stat-icon')}<span class="notchfolk-weather-stat-title">${title}</span></div>
      <span class="notchfolk-weather-stat-value">${value}</span></div>`;
  const html = `<div class="notchfolk-weather st-bin">
    <div class="notchfolk-weather-column st-box-v">
      <div class="notchfolk-weather-row st-box" style="width:100%;align-items:flex-start;gap:24px">
        <div class="notchfolk-weather-overview st-box-v" style="flex:0 0 300px;width:300px;align-items:flex-start">
          <span class="notchfolk-weather-location">Bogor, Jawa Barat</span>
          <div class="notchfolk-weather-hero st-box" style="gap:10px;margin-top:2px">
            <div class="st-bin" style="position:relative;width:64px;height:64px;flex:none">
              <div class="notchfolk-weather-disc" style="position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 50% 45%, rgba(255,214,10,.85), rgba(255,159,10,.35) 60%, rgba(255,159,10,0) 72%)"></div>
              ${img('notchfolk-weather', 26, 'notchfolk-weather-icon')}
            </div>
            <div class="notchfolk-weather-hero-text st-box-v">
              <span class="notchfolk-weather-temperature">27°</span>
              <span class="notchfolk-weather-summary">Partly cloudy</span>
            </div>
          </div>
          <div class="notchfolk-weather-stats st-box" style="gap:18px;margin-top:6px">
            ${stat('Wind', '8 km/h', 'notchfolk-wind')}
            ${stat('Daylight', '12h 26m', 'notchfolk-sun')}
            ${stat('Humidity', '74%', 'notchfolk-drop')}
          </div>
        </div>
        <div class="notchfolk-weather-forecast st-box-v" style="flex:1 1 auto;min-width:0">
          <span class="notchfolk-weather-section-title notchfolk-weather-hours-title">Hourly forecast</span>
          <canvas class="notchfolk-weather-curve" style="height:92px;width:100%;display:block"></canvas>
          <div class="notchfolk-weather-curve-labels st-box">
            ${hours.map(([h, t, ic]) => `<div class="st-box-v" style="flex:1 1 0;align-items:center">
              <span class="notchfolk-weather-hour-time">${h}</span>${img(ic, 14, 'notchfolk-weather-hour-icon')}
              <span class="notchfolk-weather-hour-temp">${t}°</span></div>`).join('')}
          </div>
        </div>
      </div>
      <div class="notchfolk-weather-details" style="display:flex;flex-direction:row;align-items:flex-start;gap:24px;margin-top:10px;width:100%">
        <div class="notchfolk-weather-days-block st-box-v" style="align-items:flex-start;flex:1 1 0;min-width:0">
          <span class="notchfolk-weather-section-title">5-day forecast</span>
          <div class="notchfolk-weather-days st-box-v">
            ${days.map(([n, hi, lo]) => `<div class="notchfolk-weather-day st-box"><span class="notchfolk-weather-day-name" style="flex:1 1 auto">${n}</span><span class="notchfolk-weather-day-low">${lo}°</span><span class="notchfolk-weather-day-high">${hi}°</span></div>`).join('')}
          </div>
        </div>
        <div class="notchfolk-weather-quakes-block st-box-v" style="align-items:flex-start;flex:1 1 0;min-width:0">
          <div class="notchfolk-weather-quake-heading st-box">${img('notchfolk-alert', 12, 'notchfolk-weather-quake-icon')}<span class="notchfolk-weather-quakes-title">Recent earthquakes</span></div>
          <div class="notchfolk-weather-quakes-content st-box-v">
            <div class="notchfolk-weather-quake-text"><span class="notchfolk-weather-quake-where">Cianjur</span> <span class="notchfolk-weather-quake-meta">M 3.2 · 42 km · 2h ago</span></div>
            <div class="notchfolk-weather-quake-text"><span class="notchfolk-weather-quake-where">Sukabumi</span> <span class="notchfolk-weather-quake-meta">M 2.7 · 61 km · 7h ago</span></div>
          </div>
        </div>
      </div>
    </div></div>`;
  return { html, after(root) { paintWeatherCurve(root.querySelector('.notchfolk-weather-curve'), hours.map(h => h[1])); } };
}

function paintWeatherCurve(cv, temps) {
  const dpr = 2, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const cr = cv.getContext('2d'); cr.scale(dpr, dpr);
  const min = Math.min(...temps) - 1, max = Math.max(...temps) + 1;
  const step = W / (temps.length - 1);
  const y = t => 8 + (1 - (t - min) / (max - min)) * (H - 18);
  cr.beginPath();
  temps.forEach((t, i) => i ? cr.lineTo(i * step, y(t)) : cr.moveTo(0, y(t)));
  cr.strokeStyle = 'rgba(255,214,10,.9)'; cr.lineWidth = 2; cr.lineJoin = 'round'; cr.stroke();
  cr.lineTo(W, H); cr.lineTo(0, H); cr.closePath();
  const g = cr.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,214,10,.22)'); g.addColorStop(1, 'rgba(255,214,10,0)');
  cr.fillStyle = g; cr.fill();
  temps.forEach((t, i) => { cr.beginPath(); cr.arc(i * step, y(t), 2.5, 0, Math.PI * 2); cr.fillStyle = '#ffd60a'; cr.fill(); });
}

/* ── registry ───────────────────────────────────────────────────────────────── */
/* ── pages/terminal.js ──────────────────────────────────────────────────────── */
function terminal() {
  return { html: `<div class="notchfolk-page notchfolk-terminal st-bin" style="width:100%;height:100%">
    <div class="notchfolk-empty st-box-v" style="width:100%;height:100%;align-items:center;justify-content:center;gap:5px">
      ${img('notchfolk-terminal', 24, 'notchfolk-empty-icon')}
      <span class="notchfolk-empty-title">Terminal</span>
      <span class="notchfolk-empty-hint">Your shell, here or in an external terminal</span>
      <div class="notchfolk-pill notchfolk-pill-small st-box" style="gap:6px;margin-top:2px">${img('notchfolk-terminal-symbolic', 16)}<span>Open terminal</span></div>
    </div></div>` };
}

/* ── pages/calories.js ──────────────────────────────────────────────────────── */
function calories() {
  const meals = [['Oatmeal & banana', 320], ['Nasi goreng', 540], ['Kopi susu', 140]];
  const total = meals.reduce((a, m) => a + m[1], 0);
  const goal = 2000;
  return { html: `<div class="notchfolk-page notchfolk-calories st-box" style="width:100%;height:100%;gap:0">
    <div class="notchfolk-calorie-layout st-box" style="width:100%;height:100%;gap:16px">
      <div class="notchfolk-calorie-left st-box-v" style="flex:0 0 150px;align-items:center;justify-content:center;gap:2px">
        <div class="st-bin" style="position:relative;width:110px;height:110px;flex:none">
          ${ring({ size: 110, lineWidth: 7, progress: total / goal, color: '#ff9f0a',
            child: `<div class="st-box-v" style="position:absolute;inset:0;align-items:center;justify-content:center;gap:1px">
              ${img('notchfolk-flame', 14, 'notchfolk-calorie-flame-icon')}
              <span class="notchfolk-calorie-ring-val">${total}</span>
              <span class="notchfolk-calorie-ring-unit">kcal</span></div>` })}
        </div>
        <span class="notchfolk-calorie-goal-sub">${Math.round(total / goal * 100)}% of goal</span>
        <span class="notchfolk-calorie-remaining">${goal - total} kcal left</span>
      </div>
      <div class="notchfolk-calorie-divider" style="width:1px;align-self:stretch"></div>
      <div class="notchfolk-calorie-right st-box-v" style="flex:1 1 auto;min-width:0;gap:6px">
        <div class="notchfolk-calorie-header st-box" style="width:100%">
          <span class="notchfolk-calorie-title" style="flex:1 1 auto">Today’s Intake</span>
          <span class="notchfolk-calorie-badge">${meals.length} meals</span>
        </div>
        <div class="notchfolk-calorie-scroll st-box-v" style="flex:1 1 auto;min-height:0;width:100%;gap:2px">
          ${meals.map(([f, k]) => `<div class="notchfolk-calorie-row st-box" style="width:100%">
            <span class="notchfolk-calorie-food" style="flex:1 1 auto">${esc(f)}</span>
            <span class="notchfolk-calorie-kcal">+${k} kcal</span>
            ${img('notchfolk-close-symbolic', 12, 'notchfolk-calorie-remove')}</div>`).join('')}
        </div>
        <div class="notchfolk-calorie-form st-box" style="width:100%;gap:6px">
          <div class="notchfolk-calorie-field notchfolk-calorie-field-food st-box" style="flex:1 1 auto"><span class="notchfolk-calorie-placeholder">Food</span></div>
          <div class="notchfolk-calorie-field notchfolk-calorie-field-kcal st-box"><span class="notchfolk-calorie-placeholder">kcal</span></div>
          <div class="notchfolk-pill notchfolk-pill-small st-box">Add</div>
        </div>
      </div>
    </div></div>` };
}

/* ── pages/camera.js ───────────────────────────────────────────────────────── */
function camera() {
  return { html: `<div class="notchfolk-page notchfolk-camera-page st-box-v" style="width:100%;height:100%;gap:6px;align-items:center">
    <div class="notchfolk-camera-preview st-bin" style="width:100%;flex:1 1 auto;min-height:0">
      <div class="st-box-v" style="position:absolute;inset:0;align-items:center;justify-content:center;gap:6px">
        ${img('notchfolk-camera', 28, 'notchfolk-camera-placeholder-icon')}
        <span class="notchfolk-camera-hint">Camera preview</span>
      </div>
    </div>
    <div class="notchfolk-camera-controls st-box" style="width:100%;align-items:center;gap:14px">
      <div class="notchfolk-camera-thumb st-bin" style="width:36px;height:36px;flex:none">
        ${img('notchfolk-camera', 16, 'notchfolk-shelf-preview')}
      </div>
      <div style="flex:1 1 auto"></div>
      <div class="notchfolk-button notchfolk-camera-shutter st-bin" style="width:52px;height:52px;flex:none">
        <div class="notchfolk-camera-shutter-disc" style="width:42px;height:42px;border-radius:50%"></div>
      </div>
      <div class="notchfolk-camera-record st-bin" style="width:36px;height:36px;flex:none">
        <div class="notchfolk-camera-record-disc" style="width:18px;height:18px;border-radius:50%;background:#ff453a"></div>
      </div>
      <div style="flex:1 1 auto"></div>
      <div class="notchfolk-camera-time st-box" style="width:36px;justify-content:flex-end;gap:4px">
        <div class="notchfolk-camera-dot" style="width:6px;height:6px;border-radius:50%;background:#ff453a"></div>
        <span class="notchfolk-camera-timer">0:00</span>
      </div>
    </div></div>` };
}

/* ── pages/lyrics.js ───────────────────────────────────────────────────────── */
function lyrics(state, context) {
  return mediaPage(state, context);
}

/* ── pages/phone.js ────────────────────────────────────────────────────────── */
function phone() {
  const steps = ['Open Settings on your phone', 'Choose “Link a device”', 'Point the camera at this code'];
  return { html: `<div class="notchfolk-page notchfolk-phone st-box" style="width:100%;height:100%;gap:22px">
    <div class="notchfolk-phone-code st-bin" style="flex:0 0 148px;width:148px;height:148px;align-self:center">
      <canvas style="width:132px;height:132px;display:block"></canvas>
    </div>
    <div class="st-box-v" style="flex:1 1 auto;min-width:0;gap:8px">
      <span class="notchfolk-phone-title">Scan with your phone</span>
      <div class="notchfolk-phone-steps st-box-v" style="gap:6px">
        ${steps.map((t, i) => `<div class="notchfolk-phone-step st-box" style="gap:8px">
          <div class="notchfolk-phone-step-number st-bin"><span class="notchfolk-phone-step-digit">${i + 1}</span></div>
          <span class="notchfolk-phone-step-text" style="flex:1 1 auto">${esc(t)}</span></div>`).join('')}
      </div>
      <div class="notchfolk-phone-rows st-box-v" style="gap:2px;margin-top:4px">
        <div class="notchfolk-phone-row notchfolk-phone-status st-box" style="gap:8px">
          <div class="notchfolk-phone-dot" style="width:6px;height:6px;border-radius:50%;background:#32d74b"></div>
          <span class="notchfolk-phone-status-text" style="flex:1 1 auto">Galih’s Pixel 8 · connected</span></div>
      </div>
      <div class="notchfolk-phone-note st-box" style="gap:6px;align-items:flex-start">
        ${img('notchfolk-wifi-symbolic', 12, 'notchfolk-phone-note-icon')}
        <span class="notchfolk-phone-note-text" style="flex:1 1 auto">Keep both devices on the same network.</span></div>
    </div></div>`,
    after(el) {
      const c = el.querySelector('.notchfolk-phone-code canvas');
      if (!c) return;
      const n = 29, q = 132 / n, dpr = 2;
      c.width = 132 * dpr; c.height = 132 * dpr;
      const g = c.getContext('2d'); g.scale(dpr, dpr);
      g.fillStyle = '#fff'; g.fillRect(0, 0, 132, 132);
      g.fillStyle = '#111';
      let seed = 20261220;
      const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      const finder = (x, y) => {
        g.fillRect(x * q, y * q, 7 * q, 7 * q);
        g.fillStyle = '#fff'; g.fillRect((x + 1) * q, (y + 1) * q, 5 * q, 5 * q);
        g.fillStyle = '#111'; g.fillRect((x + 2) * q, (y + 2) * q, 3 * q, 3 * q);
      };
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const inFinder = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
          if (inFinder) continue;
          if (rnd() > 0.52) g.fillRect(x * q, y * q, q, q);
        }
      finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
    } };
}

/* ── pages/call.js ─────────────────────────────────────────────────────────── */
function setCallFragment(node, html, context) {
  if (!node) return;
  const resolved = resolveAssetReferences(html, context.assetUrl);
  if (context.guardControls) assertControlMarkup(resolved);
  node.innerHTML = resolved;
}

function updateCall(el, state, context, rendered) {
  const view = callView(state.call, state.nowMs);
  if (!view.active) return;
  const duration = el.querySelector('[data-call-duration]');
  if (duration) duration.textContent = timerDuration(view.durationMs);
  if (rendered.muted === view.muted) return;
  const mute = el.querySelector('[data-call-mute]');
  if (mute) {
    mute.setAttribute('aria-label', view.muted ? 'Unmute the microphone' : 'Mute the microphone');
    mute.setAttribute('aria-pressed', String(view.muted));
    mute.classList.toggle('checked', view.muted);
    mute.style.backgroundColor = view.muted ? '#ffffff' : '#2c2c2e';
    mute.style.color = view.muted ? '#000000' : '#ffffff';
    setCallFragment(mute, `<span class="notchfolk-call-control-box st-box" style="gap:7px">${img(view.muted ? 'notchfolk-mic-off-symbolic' : 'notchfolk-mic-symbolic', 13)}<span class="notchfolk-call-control-label">${view.muted ? 'Muted' : 'Mute'}</span></span>`, context);
  }
  rendered.muted = view.muted;
}

function call(state, context) {
  const view = callView(state.call, state.nowMs);
  const rendered = {muted: view.muted};
  if (!view.active) {
    return {
      html: '<div class="notchfolk-call-empty">No active call</div>',
      update: (el, nextState, nextContext) => updateCall(el, nextState, nextContext, rendered),
    };
  }
  const kind = view.video ? 'Video call' : 'Voice call';
  const html = `<div class="notchfolk-page notchfolk-call st-box" style="width:100%;height:100%;gap:22px">
    <div class="notchfolk-call-preview st-bin" data-call-preview role="img" aria-label="Demo call" style="flex:0 0 196px;width:196px;height:128px;align-self:center;position:relative">
      <div class="notchfolk-call-placeholder st-box-v" style="position:absolute;inset:0;align-items:center;justify-content:center;gap:6px">
        ${img('notchfolk-phone-symbolic', 40, 'notchfolk-call-placeholder-icon')}
        <span class="notchfolk-call-hint">Demo call</span>
      </div>
    </div>
    <div class="notchfolk-call-side st-box-v" style="flex:1 1 auto;min-width:0;justify-content:center;gap:10px">
      <div class="notchfolk-call-head st-box" style="gap:8px;align-items:baseline">
        <span class="notchfolk-call-name" style="flex:1 1 auto">${esc(view.name)}</span>
        <span class="notchfolk-call-duration" data-call-duration>${timerDuration(view.durationMs)}</span>
      </div>
      <span class="notchfolk-call-kind">${kind}${view.service ? ` · ${esc(view.service)}` : ''}</span>
      <div class="notchfolk-call-controls st-box" style="gap:14px;margin-top:2px;align-items:center">
        <button type="button" class="notchfolk-call-control st-button" data-action="call/toggle-mute" data-call-mute aria-label="${view.muted ? 'Unmute the microphone' : 'Mute the microphone'}" aria-pressed="${view.muted}" style="width:auto;height:auto;min-height:32px;padding:7px 12px;border-radius:999px;background-color:${view.muted ? '#ffffff' : '#2c2c2e'};color:${view.muted ? '#000000' : '#ffffff'}">
          <span class="notchfolk-call-control-box st-box" style="gap:7px">${img(view.muted ? 'notchfolk-mic-off-symbolic' : 'notchfolk-mic-symbolic', 13)}<span class="notchfolk-call-control-label">${view.muted ? 'Muted' : 'Mute'}</span></span>
        </button>
        <span style="flex:1 1 auto"></span>
        <button type="button" class="notchfolk-call-control notchfolk-call-open notchfolk-disabled st-button" disabled aria-disabled="true" style="opacity:.45;width:auto;height:auto;min-height:32px;padding:7px 12px;border-radius:999px;background-color:#2c2c2e;color:rgba(255,255,255,.4)" aria-label="Open call requires GNOME">
          <span class="notchfolk-call-control-box st-box" style="gap:7px">${img('notchfolk-open-symbolic', 13)}<span class="notchfolk-call-control-label">Open call requires GNOME</span></span>
        </button>
      </div>
    </div>
  </div>`;
  return {html, update: (el, nextState, nextContext) => updateCall(el, nextState, nextContext, rendered)};
}

/* ── pages/router.js ───────────────────────────────────────────────────────── */
function router() {
  const metrics = [['Tokens today', '1.2M'], ['Requests', '184'], ['Spend', '$3.40']];
  const reqs = [['claude-sonnet-4.5', '12K → 3.4K', true, '2m ago'], ['gpt-5.1', '8.1K → 1.9K', true, '9m ago'],
    ['gemini-3-pro', '22K → 6.2K', true, '21m ago'], ['claude-haiku-4', '1.2K → 480', false, '34m ago'],
    ['claude-sonnet-4.5', '6.4K → 2.1K', true, '48m ago']];
  return { html: `<div class="notchfolk-page notchfolk-router st-box-v" style="width:100%;height:100%;gap:8px">
    <div class="notchfolk-router-heading st-box" style="width:100%;gap:8px;align-items:center">
      ${img('notchfolk-router', 16)}
      <span class="notchfolk-router-title" style="flex:1 1 auto">Router</span>
      <div class="notchfolk-router-status-pill st-box" style="gap:6px">
        <div class="notchfolk-router-status-dot" style="width:6px;height:6px;border-radius:50%;background:#32d74b"></div>
        <span class="notchfolk-router-status">Connected</span></div>
      <div class="notchfolk-segmented st-box" style="gap:0">
        <div class="notchfolk-segment st-box active" data-active="1">Today</div>
        <div class="notchfolk-segment st-box">24h</div>
        <div class="notchfolk-segment st-box">7d</div></div>
    </div>
    <div class="notchfolk-router-metrics st-box" style="width:100%;gap:10px">
      ${metrics.map(([l, v]) => `<div class="notchfolk-router-metric st-box-v" style="flex:1 1 0">
        <span class="notchfolk-router-metric-label">${l}</span>
        <span class="notchfolk-router-metric-value">${v}</span></div>`).join('')}
    </div>
    <div class="notchfolk-router-content st-box" style="width:100%;flex:1 1 auto;min-height:0;gap:16px">
      <div class="notchfolk-router-activity st-box-v" style="flex:1 1 0;min-width:0;gap:2px">
        <div class="notchfolk-router-section-heading st-box" style="width:100%">
          <span class="notchfolk-router-section-title">Activity</span>
          <span class="notchfolk-router-activity-meta" style="flex:1 1 auto;text-align:right">184 requests</span></div>
        <canvas class="notchfolk-router-chart" style="width:100%;flex:1 1 auto;min-height:0;display:block"></canvas>
        <div class="notchfolk-router-top-model st-box" style="width:100%;gap:6px">
          <span class="notchfolk-router-top-tag">TOP</span>
          <span class="notchfolk-router-top-name" style="flex:1 1 auto">claude-sonnet-4.5</span></div>
      </div>
      <div class="notchfolk-router-section notchfolk-router-recent st-box-v" style="flex:1 1 0;min-width:0;gap:2px">
        <div class="notchfolk-router-section-heading st-box" style="width:100%">
          <span class="notchfolk-router-section-title">Recent requests</span></div>
        <div class="notchfolk-router-request-list st-box-v" style="width:100%;gap:1px">
          ${reqs.map(([m, flow, ok, at]) => `<div class="notchfolk-router-request st-box${ok ? '' : ' error'}" style="width:100%;gap:6px">
            <span class="notchfolk-router-request-model" style="flex:1 1 auto">${esc(m)}</span>
            <span class="notchfolk-router-request-flow">${flow}</span>
            <div class="notchfolk-router-request-result st-box" style="gap:4px">
              <div class="notchfolk-router-result-dot${ok ? '' : ' error'}" style="width:5px;height:5px;border-radius:50%;background:${ok ? '#32d74b' : '#ff453a'}"></div>
              <span class="notchfolk-router-request-state">${ok ? 'OK' : 'ERR'}</span></div>
            <span class="notchfolk-router-request-time">${at}</span></div>`).join('')}
        </div>
      </div>
    </div></div>`,
    after(el) {
      const c = el.querySelector('.notchfolk-router-chart');
      if (!c) return;
      const par = c.parentElement;
      const used = [...par.children].filter(n => n !== c).reduce((a, n) => a + n.getBoundingClientRect().height, 0);
      const gap = 4 * (par.children.length - 1);
      const w = Math.max(80, Math.round(par.clientWidth));
      const h = Math.max(30, Math.round(par.clientHeight - used - gap));
      c.style.width = w + 'px'; c.style.height = h + 'px';
      const dpr = 2; c.width = w * dpr; c.height = h * dpr;
      const g = c.getContext('2d'); g.scale(dpr, dpr);
      const vals = [3, 5, 4, 8, 6, 11, 9, 14, 10, 16, 12, 18, 15, 9, 7];
      const max = Math.max(...vals);
      const X = i => (i / (vals.length - 1)) * (w - 2) + 1;
      const Y = v => h - 2 - (v / max) * (h - 6);
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(255,159,10,.35)'); grad.addColorStop(1, 'rgba(255,159,10,0)');
      g.beginPath(); g.moveTo(X(0), h);
      vals.forEach((v, i) => g.lineTo(X(i), Y(v)));
      g.lineTo(X(vals.length - 1), h); g.closePath(); g.fillStyle = grad; g.fill();
      g.beginPath(); vals.forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))));
      g.strokeStyle = '#ff9f0a'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
    } };
}

/* ── pages/clips.js ────────────────────────────────────────────────────────── */
const CLIP_ITEMS = [
  { kind: 'text', source: 'Chrome', age: '2m', text: 'the deadline is friday, not thursday — confirmed with rani over call' },
  { kind: 'link', source: 'Firefox', age: '18m', link: 'https://developer.gnome.org/documentation/tutorials/beginners.html' },
  { kind: 'image', source: 'Screenshot', age: '1h', dims: '2880×1800' },
  { kind: 'file', source: 'Nautilus', age: '3h', files: ['niyatna-kit-0.4.2.tar.gz'] },
  { kind: 'text', source: 'Terminal', age: '5h', text: 'ssh -i ~/.ssh/id_gh git@github.com:galyarderlabs/notchfolk.git', code: true },
];
function clipCard(item, pinned, grow) {
  const head = `<div class="notchfolk-clip-header st-box" style="width:100%;gap:6px">
      ${pinned ? img('notchfolk-pin-fill', 11, 'notchfolk-clip-pin') : ''}
      <span class="notchfolk-clip-source">${esc(item.source)}</span>
      <span class="notchfolk-clip-age" style="margin-left:auto">${item.age}</span></div>`;
  let body = '';
  if (item.kind === 'text')
    body = `<div class="notchfolk-clip-body st-box-v" style="flex:1 1 auto;min-height:0"><span class="notchfolk-clip-text${item.code ? ' notchfolk-clip-code' : ''}">${esc(item.text)}</span></div>`;
  else if (item.kind === 'link')
    body = `<div class="notchfolk-clip-body st-box-v" style="flex:1 1 auto;min-height:0;gap:2px">
      <span class="notchfolk-clip-host">${esc(item.link.replace(/^https?:\/\//, '').split('/')[0])}</span>
      <span class="notchfolk-clip-url">${esc(item.link.replace(/^https?:\/\//, ''))}</span></div>`;
  else if (item.kind === 'image')
    body = `<div class="notchfolk-clip-thumb st-bin" style="flex:1 1 auto;min-height:0;position:relative">
      <div style="position:absolute;inset:0;background:linear-gradient(135deg,#2b3a4a,#1a2230)"></div>
      <div class="notchfolk-clip-badge st-box" style="position:absolute;right:4px;bottom:4px"><span class="notchfolk-clip-badge-label">${item.dims}</span></div></div>`;
  else
    body = `<div class="notchfolk-clip-body st-box-v" style="flex:1 1 auto;min-height:0;gap:2px">
      ${img('notchfolk-output', 28, 'notchfolk-clip-file-icon')}
      <span class="notchfolk-clip-file-name">${esc(item.files[0])}</span></div>`;
  return `<div class="notchfolk-clip notchfolk-clip-${item.kind} st-box-v" style="flex:${grow ? '1 1 0' : '0 0 190px'};${grow ? 'min-width:0;' : 'width:190px;'}height:100%">${head}${body}</div>`;
}
function clips() {
  return { html: `<div class="notchfolk-page notchfolk-clips-page st-bin" style="width:100%;height:100%">
    <div class="notchfolk-clips st-box" style="width:100%;height:100%;gap:10px;align-items:stretch">
      ${CLIP_ITEMS.map((c, i) => clipCard(c, i === 0)).join('')}
    </div></div>` };
}

/* ── pages/files.js ────────────────────────────────────────────────────────── */
function files() {
  const tiles = [
    ['niyatna-kit', 'folder', '4 items'], ['forge-anything', 'folder', '12 items'],
    ['notchfolk', 'folder', '9 items'], ['roadmap.md', 'text', '8 KB'],
    ['invoice-0142.pdf', 'pdf', '220 KB'], ['screenshot-2026-12-20.png', 'image', '1.4 MB'],
  ];
  return { html: `<div class="notchfolk-page notchfolk-shelf-files st-bin" style="width:100%;height:100%">
    <div class="notchfolk-shelf-row st-box" style="width:100%;height:100%;gap:14px;align-items:flex-start">
      ${tiles.map(([name, kind, meta]) => `<div class="notchfolk-shelf-tile st-box-v" style="flex:0 0 96px;width:96px;gap:4px;align-items:center">
        <div class="notchfolk-shelf-preview st-bin" style="width:72px;height:72px;flex:none">
          ${img(kind === 'folder' ? 'notchfolk-shelf' : kind === 'image' ? 'notchfolk-camera' : kind === 'pdf' ? 'notchfolk-text' : 'notchfolk-text', 30, 'notchfolk-shelf-tile-icon')}
        </div>
        <div class="notchfolk-shelf-tile-box st-box-v" style="gap:1px;align-items:center">
          <span class="notchfolk-shelf-name">${esc(name)}</span>
          <span class="notchfolk-shelf-meta">${meta}</span></div></div>`).join('')}
    </div></div>` };
}

/* ── pages/shelf.js ────────────────────────────────────────────────────────── */
function shelf() {
  return { html: `<div class="notchfolk-page notchfolk-shelf st-box-v" style="width:100%;height:100%;gap:8px">
    <div class="notchfolk-shelf-bar st-box" style="width:100%;gap:10px;align-items:center">
      <div class="notchfolk-segmented st-box" style="gap:0">
        <div class="notchfolk-segment st-box active" data-active="1">Clipboard</div>
        <div class="notchfolk-segment st-box">Files</div></div>
      <div class="notchfolk-shelf-controls st-box" style="flex:1 1 auto;gap:8px;align-items:center">
        <div class="notchfolk-segmented notchfolk-segmented-icons st-box" style="gap:0">
          <div class="notchfolk-segment st-box active" data-active="1">${img('notchfolk-text', 12)}</div>
          <div class="notchfolk-segment st-box">${img('notchfolk-camera', 12)}</div>
          <div class="notchfolk-segment st-box">${img('notchfolk-output', 12)}</div></div>
        <div class="notchfolk-entry notchfolk-shelf-field st-box" style="flex:1 1 auto;gap:6px">
          ${img('notchfolk-search', 12, 'notchfolk-shelf-field-icon')}<span class="notchfolk-shelf-placeholder">Search</span></div>
      </div>
      <div class="notchfolk-shelf-phone-box st-box" style="gap:6px;align-items:center">
        <span class="notchfolk-shelf-phone-label">Phone</span>
        <div class="notchfolk-pill notchfolk-pill-small notchfolk-shelf-phone st-box">Send</div></div>
    </div>
    <div class="notchfolk-shelf-content st-bin" style="width:100%;flex:1 1 auto;min-height:0;position:relative">
      <div class="notchfolk-clips st-box" style="width:100%;height:100%;gap:10px;align-items:stretch">
        ${CLIP_ITEMS.slice(0, 4).map((c, i) => clipCard(c, i === 0, true)).join('')}
      </div>
    </div></div>` };
}


/* ── assistant conversation (the site's assistant page; the extension has no chat page) ── */
function agents() {
  return { html: `<div class="notchfolk-agents st-box-v" style="width:100%;height:100%;gap:10px">
    <div class="notchfolk-agents-head st-box" style="width:100%;gap:8px">
      <span class="notchfolk-agents-title">Conversation</span>
      <div class="notchfolk-pill notchfolk-pill-small notchfolk-agents-control st-box">New chat</div>
      <div class="notchfolk-pill notchfolk-pill-small notchfolk-agents-control st-box">History</div>
      <span class="notchfolk-agents-time">14:46</span>
    </div>
    <div class="notchfolk-agents-list st-box-v" style="width:100%;flex:1 1 auto;min-height:0;gap:8px">
      <div class="notchfolk-agents-bubble user st-box" style="align-self:flex-end">Hai! Kamu balik lagi setelah empat jam.</div>
      <div class="notchfolk-agents-reply st-box" style="width:100%;gap:8px;align-items:flex-start">
        ${img('notchfolk-apps', 18, 'notchfolk-agents-avatar')}
        <div class="notchfolk-agents-bubble assistant st-box">Yang tadi masang menginstall: film craft belum terpasang, build-nya kepotong di tengah. Sisanya tinggal sedikit karena cache cargo-nya masih ada. Mau lanjut sekarang, atau ada yang lain dulu?</div>
      </div>
    </div>
    <div class="notchfolk-entry notchfolk-agents-field st-box" style="width:100%;gap:8px">
      ${img('notchfolk-mic-symbolic', 12, 'notchfolk-agents-mic')}
      <span class="notchfolk-agents-placeholder">Ask anything…</span>
    </div></div>` };
}

const mediaLayout = state => state.media.mode + ':' + state.media.dismissed;

export const PAGES = {
  water: { w: 962, h: 192, page: water },
  timer: { w: 983, h: 184, page: timer, layout: state => String(state.timer.more) },
  prayer: { w: 1105, h: 229, page: prayer },
  vitals: { w: 1050, h: 247, page: vitals },
  apps: { w: 962, h: 192, page: apps },
  devices: { w: 966, h: 197, page: devices },
  notifications: { w: 983, h: 184, page: notifications, layout: () => 'notifications' },
  tasks: { w: 983, h: 184, page: tasks },
  calendar: {
    w: 983,
    h: 184,
    page: calendar,
    layout: state => [
      state.calendar.draft?.mode ?? 'none',
      state.calendar.showWorldClocks,
      state.calendar.monthMs,
      state.calendar.selectedDay,
    ].join(':'),
  },
  music: { w: 1108, h: 226, page: music, layout: mediaLayout },
  usage: { w: 1280, h: 236, page: usage },
  weather: { w: 1065, h: 335, page: weather },
  terminal: { w: 500, h: 246, page: terminal },
  calories: { w: 900, h: 260, page: calories },
  camera: { w: 500, h: 300, page: camera },
  lyrics: { w: 480, h: 300, page: lyrics, layout: mediaLayout },
  phone: { w: 720, h: 260, page: phone },
  call: { w: 700, h: 240, page: call, layout: state => String(state.call.active) },
  clips: { w: 966, h: 200, page: clips },
  files: { w: 966, h: 200, page: files },
  shelf: { w: 966, h: 200, page: shelf },
  agents: { w: 983, h: 240, page: agents },
  router: { w: 1107, h: 388, page: router },
};

export function mount(el, name, context = createDemoContext({initialState: {page: canonicalPage(name)}})) {
  const page = PAGES[name];
  if (!page) { el.textContent = `no page: ${name}`; return () => {}; }
  if (name === 'lyrics' && context.getState().media.mode !== 'lyrics') {
    context.dispatch({type: 'media/mode', mode: 'lyrics'});
  }
  const select = state => page.select ? page.select(state) : state;
  let disposed = false;
  let disposePage = () => {};
  let view = null;
  let hasRendered = false;
  let selected = select(context.getState());
  let layout = page.layout?.(context.getState()) ?? null;
  const render = () => {
    if (disposed) return;
    const focused = typeof document !== 'undefined' && el.contains?.(document.activeElement)
      ? document.activeElement.dataset.focusKey ?? null
      : null;
    disposePage();
    const state = context.getState();
    view = page.page(state, context);
    const resolved = resolveAssetReferences(view.html, context.assetUrl);
    if (context.guardControls) assertControlMarkup(resolved);
    el.innerHTML = `<div class="notchfolk-page" style="width:${page.w}px;height:${page.h}px">${resolved}</div>`;
    selected = select(state);
    layout = page.layout?.(state) ?? null;
    disposePage = view.after?.(el, context) ?? (() => {});
    if (hasRendered) {
      const target = [...el.querySelectorAll('[data-focus-key]')].find(node => node.dataset.focusKey === focused)
        ?? el.querySelector('[data-autofocus]');
      target?.focus({preventScroll: true});
    }
    hasRendered = true;
  };
  const update = () => {
    if (disposed) return;
    const state = context.getState();
    const nextSelected = select(state);
    const nextLayout = page.layout?.(state) ?? null;
    if (nextLayout !== layout || (nextSelected !== selected && !view?.update)) {
      render();
    } else if (nextSelected !== selected) {
      view.update(el, state, context);
      selected = nextSelected;
      layout = nextLayout;
    }
  };
  const unsubscribe = context.subscribe(update);
  const disconnectClock = context.connectClock(el, canonicalPage(name));
  const disposeActions = bindActions(el, context);
  render();
  return () => {
    if (disposed) return;
    disposed = true;
    unsubscribe();
    disconnectClock();
    disposeActions();
    disposePage();
    disposePage = () => {};
    el.replaceChildren();
  };
}
