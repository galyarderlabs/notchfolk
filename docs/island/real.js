// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import {assertControlMarkup, bindActions} from './demo/actions.js';
import {resolveAssetReferences} from './demo/assets.js';
import {canonicalPage} from './demo/pages.js';
import {mediaView} from './demo/media.js';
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
function timer() {
  const RING = 82, state = { phase: 'focus', running: true, remaining_ms: 40 * 60000 + 42000, duration_ms: 60 * 60000 };
  const onBreak = state.phase === 'short_break' || state.phase === 'long_break';
  const time = `${String(Math.floor(state.remaining_ms / 60000)).padStart(2, '0')}:${String(Math.floor(state.remaining_ms / 1000) % 60).padStart(2, '0')}`;
  const progress = 1 - state.remaining_ms / state.duration_ms;
  const phaseName = { idle: 'Focus', focus: 'Focus', short_break: 'Break', long_break: 'Long break' }[state.phase];
  const stepper = (name, value, key) => `<div class="notchfolk-stepper st-box">
      <span class="notchfolk-stepper-name">${name}</span>
      <span class="notchfolk-stepper-value">${value}</span>
      <button class="notchfolk-button notchfolk-button-flat notchfolk-stepper-button st-button" data-step="${key}:-1" aria-label="Shorter ${name.toLowerCase()}">${img('notchfolk-minus-symbolic', 12)}</button>
      <button class="notchfolk-button notchfolk-button-flat notchfolk-stepper-button st-button" data-step="${key}:1" aria-label="Longer ${name.toLowerCase()}">${img('notchfolk-plus-symbolic', 12)}</button>
    </div>`;
  const html = `<div class="notchfolk-timer st-box">
    ${ring({ size: RING, lineWidth: 5, progress, color: '#ff453a', trackOpacity: 0.22, child: img('notchfolk-timer', 29) })}
    <div class="notchfolk-timer-main st-box-v" style="flex:1 1 auto">
      <span class="notchfolk-timer-time" style="align-self:center">${time}</span>
      <span class="notchfolk-timer-phase" style="align-self:center">${phaseName}</span>
      <div class="notchfolk-steppers st-box" style="align-self:center">${stepper('Work', 60, 'focus_minutes')}${stepper('Break', 15, 'short_break_minutes')}</div>
    </div>
    <div class="notchfolk-timer-controls st-box" style="flex:1 1 auto;justify-content:flex-end">
      <button class="notchfolk-button notchfolk-button-round st-button" data-act="reset" aria-label="Reset the timer">${img('notchfolk-reset', 14)}</button>
      <button class="notchfolk-start-pill notchfolk-phase-focus st-button" data-act="toggle">
        <span class="notchfolk-start-pill-box st-box">${img('notchfolk-pause-symbolic', 13)}<span class="notchfolk-start-pill-label">Pause</span></span>
      </button>
    </div></div>`;
  return { html, after(root) { wireTimer(root); } };
}

function wireTimer(root) {
  const timeEl = root.querySelector('.notchfolk-timer-time');
  const phaseEl = root.querySelector('.notchfolk-timer-phase');
  const pill = root.querySelector('.notchfolk-start-pill');
  const label = root.querySelector('.notchfolk-start-pill-label');
  const pillIcon = pill.querySelector('img');
  const reset = root.querySelector('[data-act="reset"]');
  const ringArc = root.querySelector('.notchfolk-timer svg circle:last-of-type');
  const r = +ringArc.getAttribute('r'), c = 2 * Math.PI * r;
  let phase = 'focus', running = true, remaining = 40 * 60000 + 42000, duration = 60 * 60000, tick = null;
  const paint = () => {
    const onBreak = phase === 'short_break' || phase === 'long_break';
    ringArc.setAttribute('stroke', onBreak ? '#30d158' : '#ff453a');
    ringArc.setAttribute('stroke-dashoffset', String(c * (1 - (phase === 'idle' ? 0 : 1 - remaining / duration))));
    timeEl.textContent = `${String(Math.floor(remaining / 60000)).padStart(2, '0')}:${String(Math.floor(remaining / 1000) % 60).padStart(2, '0')}`;
    phaseEl.textContent = { idle: 'Focus', focus: 'Focus', short_break: 'Break', long_break: 'Long break' }[phase];
    pillIcon.setAttribute('src', ico(running ? 'notchfolk-pause-symbolic' : 'notchfolk-play-symbolic'));
    label.textContent = running ? 'Pause' : phase === 'idle' ? 'Start' : 'Resume';
    reset.style.visibility = phase === 'idle' ? 'hidden' : 'visible';
    pill.classList.toggle('notchfolk-phase-focus', !onBreak);
    pill.classList.toggle('notchfolk-phase-break', onBreak);
  };
  const stop = () => { clearInterval(tick); tick = null; };
  pill.addEventListener('click', () => {
    if (!running) {
      if (phase === 'idle') { phase = 'focus'; remaining = duration; }
      running = true;
      stop();
      tick = setInterval(() => { remaining = Math.max(0, remaining - 1000); if (remaining === 0) { running = false; stop(); phase = phase === 'focus' ? 'short_break' : 'idle'; remaining = phase === 'short_break' ? 5 * 60000 : 25 * 60000; duration = remaining; } paint(); }, 1000);
    } else { running = false; stop(); }
    paint();
  });
  reset.addEventListener('click', () => { stop(); running = false; phase = 'idle'; remaining = duration = 25 * 60000; paint(); });
  root.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
    const [key, d] = b.dataset.step.split(':');
    const el = b.closest('.notchfolk-stepper').querySelector('.notchfolk-stepper-value');
    const max = key === 'focus_minutes' ? 180 : 60;
    el.textContent = String(Math.min(max, Math.max(1, +el.textContent + +d)));
  }));
  if (running) { tick = setInterval(() => { remaining = Math.max(0, remaining - 1000); if (remaining === 0) { running = false; clearInterval(tick); } paint(); }, 1000); }
  paint();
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
function notifications() {
  const rows = [
    ['Calendar', 'Meeting in 5 min', 'Design sync · 10:30', '2m'],
    ['Claude Code', 'Claude Code asks', 'Run the test suite in ~/notchfolk?', '9m'],
    ['Messages', 'Sarah', 'running 10 late, order me a flat white?', '21m'],
  ];
  const html = `<div class="notchfolk-notifications st-box-v">
    <div class="notchfolk-notifications-bar st-box">
      <span class="notchfolk-notifications-heading">Notifications</span>
      <button class="notchfolk-button notchfolk-button-round notchfolk-pill-small st-button" aria-label="Do not disturb">${img('notchfolk-moon', 12)}</button>
      <button class="notchfolk-button notchfolk-pill-small st-button">Clear</button>
    </div>
    <div class="notchfolk-notification-list st-box-v">
      ${rows.map(([src, title, body, ago]) => `<button class="notchfolk-notification-row st-button" style="width:100%;justify-content:flex-start">
        <div class="notchfolk-notification st-box" style="width:100%">
          <div class="notchfolk-notification-glyph">${img('notchfolk-bell', 12)}</div>
          <div class="notchfolk-notification-texts st-box-v" style="flex:1 1 auto;align-items:flex-start">
            <span class="notchfolk-notification-title">${esc(title)}</span>
            <span class="notchfolk-notification-body">${esc(body)}</span>
          </div>
          <div class="notchfolk-notification-corner"><span class="notchfolk-notification-time">${ago}</span></div>
        </div></button>`).join('')}
    </div></div>`;
  return { html };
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
function calendar() {
  const WD = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const first = 5, days = 30, today = 17;
  const cells = [];
  for (let i = 0; i < first; i++) cells.push('');
  for (let d = 1; d <= days; d++) cells.push(d);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const events = [['R&D OAA', '15:00', '#ff453a'], ['Design QBits', '20:00', '#ff9f0a']];
  const html = `<div class="notchfolk-calendar st-box">
    <div class="notchfolk-cal-month st-box-v">
      <div class="notchfolk-cal-month-header st-box">
        <button class="notchfolk-cal-month-title st-button"><span class="notchfolk-cal-month-title-box st-box"><span class="notchfolk-cal-month-name">November</span><span class="notchfolk-cal-year">2026</span></span></button>
        <button class="notchfolk-button notchfolk-button-flat notchfolk-cal-arrow st-button">${img('notchfolk-chevron-left-symbolic', 12)}</button>
        <button class="notchfolk-button notchfolk-button-flat notchfolk-cal-arrow st-button">${img('notchfolk-chevron-right-symbolic', 12)}</button>
      </div>
      <div class="notchfolk-cal-weekdays st-box">${WD.map((d, i) => `<span class="notchfolk-cal-weekday${i > 4 ? ' weekend' : ''}">${d}</span>`).join('')}</div>
      <div class="notchfolk-cal-grid st-box-v">
        ${weeks.map(w => `<div class="notchfolk-cal-week st-box">${w.map(d => `<span class="notchfolk-cal-day${d === today ? ' today' : ''}${d === '' ? ' empty' : ''}">${d}</span>`).join('')}</div>`).join('')}
      </div>
    </div>
    <div class="notchfolk-cal-agenda st-box-v">
      <div class="notchfolk-cal-day-header st-box">
        <span class="notchfolk-cal-day-name">Today, 17 November</span>
        <button class="notchfolk-cal-today st-button">Today</button>
        <button class="notchfolk-cal-today st-button">Done</button>
      </div>
      <div class="notchfolk-cal-add st-box">
        <span class="notchfolk-cal-add-field">+ Add event · e.g. Dinner 20:00</span>
        <div class="notchfolk-cal-field-end st-box">
          <div class="notchfolk-cal-target st-box"><span class="notchfolk-cal-target-dot"></span><span class="notchfolk-cal-target-name">Personal</span>${img('notchfolk-chevron-down-symbolic', 10, 'notchfolk-cal-target-arrow')}</div>
        </div>
      </div>
      <div class="notchfolk-cal-events st-box-v">
        ${events.map(([t, time, c]) => `<div class="notchfolk-cal-event st-box"><span class="notchfolk-cal-event-dot" style="background:${c}"></span><span class="notchfolk-cal-event-title">${esc(t)}</span><span class="notchfolk-cal-event-time">${time}</span><button class="notchfolk-button notchfolk-button-flat st-button">${img('notchfolk-close-symbolic', 11)}</button></div>`).join('')}
      </div>
      <div class="notchfolk-cal-footer">Bogor 10:45</div>
    </div></div>`;
  return { html };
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
function call() {
  const controls = [['notchfolk-mic-symbolic', 'Mute'], ['notchfolk-speaker-2-symbolic', 'Speaker'], ['notchfolk-video-symbolic', 'Camera'], ['notchfolk-phone-symbolic', 'End']];
  return { html: `<div class="notchfolk-page notchfolk-call st-box" style="width:100%;height:100%;gap:20px">
    <div class="notchfolk-call-preview-button st-bin" style="flex:0 0 200px;width:200px;height:150px;align-self:center;position:relative">
      <div class="notchfolk-call-placeholder st-box-v" style="position:absolute;inset:0;align-items:center;justify-content:center;gap:6px">
        ${img('notchfolk-video-symbolic', 26, 'notchfolk-call-placeholder-icon')}
        <span class="notchfolk-call-hint">Video off</span></div>
    </div>
    <div class="notchfolk-call-side st-box-v" style="flex:1 1 auto;min-width:0;justify-content:center;gap:10px">
      <div class="notchfolk-call-head st-box" style="gap:8px;align-items:baseline">
        <span class="notchfolk-call-name">Rani Kusuma</span>
        <div class="notchfolk-call-status st-box" style="gap:6px">
          <span class="notchfolk-call-kind">WhatsApp</span>
          <span class="notchfolk-call-kind">·</span>
          <span class="notchfolk-call-duration">04:12</span></div>
      </div>
      <div class="notchfolk-call-controls st-box" style="gap:14px;margin-top:2px">
        ${controls.map(([ic, cap]) => `<div class="notchfolk-call-control-box st-box-v" style="align-items:center;gap:5px">
          <div class="notchfolk-call-control st-bin" style="width:38px;height:38px">${img(ic, 18)}</div>
          <span class="notchfolk-call-control-label">${cap}</span></div>`).join('')}
      </div>
    </div></div>` };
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
  timer: { w: 983, h: 184, page: timer },
  prayer: { w: 1105, h: 229, page: prayer },
  vitals: { w: 1050, h: 247, page: vitals },
  apps: { w: 962, h: 192, page: apps },
  devices: { w: 966, h: 197, page: devices },
  notifications: { w: 983, h: 184, page: notifications },
  tasks: { w: 983, h: 184, page: tasks },
  calendar: { w: 983, h: 184, page: calendar },
  music: { w: 1108, h: 226, page: music, layout: mediaLayout },
  usage: { w: 1280, h: 236, page: usage },
  weather: { w: 1065, h: 335, page: weather },
  terminal: { w: 500, h: 246, page: terminal },
  calories: { w: 900, h: 260, page: calories },
  camera: { w: 500, h: 300, page: camera },
  lyrics: { w: 480, h: 300, page: lyrics, layout: mediaLayout },
  phone: { w: 720, h: 260, page: phone },
  call: { w: 700, h: 240, page: call },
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
