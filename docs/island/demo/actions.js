// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

export const MARKUP_ACTIONS = new Set([
  'island/open', 'island/close', 'island/page',
  'media/play-pause', 'media/previous', 'media/next', 'media/seek', 'media/mode',
  'media/toggle-karaoke', 'media/toggle-mute', 'media/set-volume', 'media/set-output',
  'media/choose', 'media/dismiss', 'media/activate-line',
  'timer/toggle', 'timer/reset', 'timer/more', 'timer/step', 'timer/preset',
  'timer/set-length', 'timer/set-switch',
  'call/toggle-mute',
  'notifications/toggle-dnd', 'notifications/clear', 'notifications/dismiss',
  'calendar/month', 'calendar/today', 'calendar/select-day', 'calendar/toggle-world',
  'calendar/start-add', 'calendar/start-edit', 'calendar/change-draft', 'calendar/save',
  'calendar/cancel-form', 'calendar/remove',
]);

const CONTROL_TAGS = new Set(['button', 'a', 'input', 'select', 'textarea', 'form']);
const EVENT_TYPES = ['click', 'input', 'change', 'submit'];

function parseAttributes(source) {
  const attributes = {};
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of source.matchAll(pattern)) {
    attributes[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return attributes;
}

function textOf(html) {
  return String(html).replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&(?:amp|lt|gt|quot|#39);/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function accessibleName(html, opening, tag, attributes, labels) {
  if (attributes['aria-label']?.trim()) return attributes['aria-label'].trim();
  for (const label of labels) {
    const labelAttributes = parseAttributes(label[1]);
    const explicit = attributes.id && labelAttributes.for === attributes.id;
    const wrapping = label[0].includes(opening[0]);
    if ((explicit || wrapping) && textOf(label[2])) return textOf(label[2]);
  }
  if (tag === 'input') return null;
  const rest = html.slice(opening.index + opening[0].length);
  const close = new RegExp(`</\\s*${tag}\\s*>`, 'i').exec(rest);
  return textOf(rest.slice(0, close?.index ?? 0)) || null;
}

function dimmed(attributes) {
  const opacity = /(?:^|;)\s*opacity\s*:\s*(\d*\.?\d+)/i.exec(attributes.style ?? '');
  const classDimmed = /(?:^|\s)(?:disabled|notchfolk-disabled|nfk-disabled)(?:\s|$)/.test(attributes.class ?? '');
  return classDimmed || Boolean(opacity && Number(opacity[1]) <= 0.65);
}

export function assertControlMarkup(html) {
  const labels = [...html.matchAll(/<\s*label\b([^>]*)>([\s\S]*?)<\/\s*label\s*>/gi)];
  for (const opening of html.matchAll(/<\s*([a-zA-Z][\w:-]*)([^<>]*?)>/g)) {
    const tag = opening[1].toLowerCase();
    const attributes = parseAttributes(opening[2]);
    const classes = (attributes.class ?? '').split(/\s+/);
    const nativeControl = CONTROL_TAGS.has(tag);
    const disabled = Object.hasOwn(attributes, 'disabled') || attributes['aria-disabled'] === 'true';
    if (attributes['data-disposition'] === 'gnome' && !disabled) {
      throw new Error(`Enabled GNOME-only element: ${opening[0]}`);
    }
    if (!nativeControl && (classes.includes('st-button') || attributes['data-action'])) {
      throw new Error(`Fake button element: ${opening[0]}`);
    }
    if (!nativeControl) continue;
    const action = attributes['data-action'];
    if (tag === 'a' && !attributes.href) throw new Error(`Anchor requires href: ${opening[0]}`);
    if (!accessibleName(html, opening, tag, attributes, labels)) {
      throw new Error(`Control needs an accessible name: ${opening[0]}`);
    }
    if (disabled && !dimmed(attributes)) throw new Error(`Disabled control needs dimmed styling: ${opening[0]}`);
    if (tag === 'a') {
      if (action && !MARKUP_ACTIONS.has(action)) throw new Error(`Unwired control: ${opening[0]}`);
    } else if (!disabled && !MARKUP_ACTIONS.has(action)) {
      throw new Error(`Unwired control: ${opening[0]}`);
    }
  }
  return true;
}

export function actionFromElement(element, {nowMs, reducedMotion = false, inputValue} = {}) {
  const {action: type, id, page, mode, key, day, field, focusTarget, preset, direction, value, playing} = element.dataset;
  if (!type) return null;
  const action = {type, nowMs, reducedMotion};
  for (const [name, item] of Object.entries({id, page, mode, key, day, field, focusTarget})) {
    if (item !== undefined) action[name] = item;
  }
  if (playing !== undefined) action.playing = playing === '1';
  if (preset !== undefined) action.preset = Number(preset);
  if (direction !== undefined) action.direction = Number(direction);
  if (inputValue !== undefined) action.value = String(inputValue);
  else if (value !== undefined) action.value = Number(value);
  else if (element.type === 'range' && element.value !== undefined) action.value = Number(element.value);
  return action;
}

function inputType(target) {
  return String(target.getAttribute?.('type') ?? target.type ?? 'text').toLowerCase();
}

function defaultEvent(target) {
  if (target.dataset?.event) return target.dataset.event;
  const tag = target.tagName?.toLowerCase?.() ?? '';
  if (tag === 'form') return 'submit';
  if (tag === 'select') return 'change';
  if (tag === 'textarea') return 'input';
  if (tag === 'input') {
    return ['range', 'checkbox', 'radio', 'file', 'button', 'submit', 'reset'].includes(inputType(target)) ? 'change' : 'input';
  }
  return 'click';
}

function inputValue(target) {
  const tag = target.tagName?.toLowerCase?.() ?? '';
  if (tag === 'textarea' || tag === 'select') return target.value;
  if (tag === 'input' && !['range', 'checkbox', 'radio', 'file', 'button', 'submit', 'reset'].includes(inputType(target))) {
    return target.value;
  }
  return undefined;
}

export function bindActions(el, context) {
  const handler = event => {
    const origin = event.target;
    const target = origin?.closest?.('[data-action]') ?? (origin?.dataset?.action ? origin : null);
    if (!target || el.contains?.(target) === false) return;
    const type = target.dataset?.action;
    if (!MARKUP_ACTIONS.has(type) || defaultEvent(target) !== event.type) return;
    if (target.disabled || target.getAttribute?.('aria-disabled') === 'true') return;
    event.preventDefault?.();
    const reducedMotion = typeof globalThis.matchMedia === 'function'
      && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const action = actionFromElement(target, {reducedMotion, inputValue: inputValue(target)});
    context.dispatch(action);
    if (action?.focusTarget) {
      const focusTarget = [...(el.querySelectorAll?.('[data-focus-key]') ?? [])]
        .find(node => node.dataset.focusKey === action.focusTarget);
      focusTarget?.focus?.({preventScroll: true});
    }
  };
  for (const type of EVENT_TYPES) el.addEventListener(type, handler);
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    for (const type of EVENT_TYPES) el.removeEventListener(type, handler);
  };
}
