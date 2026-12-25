// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

export const MAX_ACTIONS = 3;
export const LEAVE_MS = 240;
export const STAGGER_MS = 24;
export const STAGGER_MAX_MS = 144;
export const EMPTY_FADE_MS = 180;
export const SWIPE_START_PX = 10;
export const SWIPE_DISMISS_SHARE = 0.5;
export const SWIPE_DISMISS_PX = 72;
export const SWIPE_FADE = 0.65;
export const SWIPE_CLICK_BLOCK_MS = 50;
export const SWIPE_BACK_MS = 180;

function active(item) {
  return item.removeAtMs === null || item.removeAtMs === undefined;
}

function sameId(item, id) {
  return id !== undefined && id !== null && String(item.id) === String(id);
}

export function reduceNotifications(notifications, action) {
  switch (action?.type) {
    case 'notifications/toggle-dnd':
      return {...notifications, dnd: !notifications.dnd};
    case 'notifications/clear': {
      if (!Number.isFinite(action.nowMs) || notifications.items.length === 0) return notifications;
      if (action.reducedMotion === true) return {...notifications, items: []};
      if (!notifications.items.some(active)) return notifications;
      return {
        ...notifications,
        items: notifications.items.map((item, index) => active(item) ? {
          ...item,
          removeAtMs: action.nowMs + LEAVE_MS + Math.min(index * STAGGER_MS, STAGGER_MAX_MS),
        } : item),
      };
    }
    case 'notifications/dismiss': {
      if (!Number.isFinite(action.nowMs)) return notifications;
      const index = notifications.items.findIndex(item => sameId(item, action.id) && active(item));
      if (index < 0) return notifications;
      if (action.reducedMotion === true) {
        return {...notifications, items: notifications.items.filter((_, itemIndex) => itemIndex !== index)};
      }
      return {
        ...notifications,
        items: notifications.items.map((item, itemIndex) => itemIndex === index
          ? {...item, removeAtMs: action.nowMs + LEAVE_MS}
          : item),
      };
    }
    case 'runtime/tick': {
      if (!Number.isFinite(action.nowMs)) return notifications;
      const items = notifications.items.filter(item => active(item) || item.removeAtMs > action.nowMs);
      return items.length === notifications.items.length ? notifications : {...notifications, items};
    }
    default:
      return notifications;
  }
}

export function swipeDisposition({pointerType, dx, dy, width}) {
  if (Math.hypot(dx, dy) < SWIPE_START_PX || dx <= 0 || dx < Math.abs(dy)) return 'ignore';
  const threshold = pointerType === 'touch' ? SWIPE_DISMISS_PX : Math.max(1, width) * SWIPE_DISMISS_SHARE;
  return dx >= threshold ? 'dismiss' : 'return';
}
