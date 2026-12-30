// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// App usage: time in each application today, or over the last seven or 30 days, most used first.
// The extension times focus changes and notchfolkd keeps the days (see appUsage.js and AppUsage1).

import Clutter from 'gi://Clutter';
import GdkPixbuf from 'gi://GdkPixbuf';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {barColor, iconColor} from '../appsRules.js';
import {Choices} from '../choices.js';
import {VERTICAL, iconSize, onUiScale, px} from '../compat.js';
import * as Format from '../format.js';
import * as Theme from '../theme.js';
import {icon, label, pressable, soundOnClick} from '../widgets.js';
import {Page} from './page.js';

const PERIODS = [
    {name: 'today', label: 'Today', days: 1},
    {name: 'week', label: '7d', days: 7},
    {name: 'month', label: '30d', days: 30},
];
const TOP_COUNT = 4;
const OTHERS_COLOR = 'rgba(255, 255, 255, 0.42)';
const percent = share => `${Math.round(share * 100)}%`;

const colors = new Map();
let iconTheme = null;

function colorOf(app) {
    const id = app?.get_id();
    if (!id)
        return null;
    if (!colors.has(id)) {
        let color = null;
        try {
            iconTheme ??= new St.IconTheme();
            const path = iconTheme.lookup_by_gicon(app.get_icon(), 32, 0)?.get_filename();
            const pixbuf = path ? GdkPixbuf.Pixbuf.new_from_file_at_size(path, 32, 32) : null;
            if (pixbuf?.has_alpha && pixbuf.n_channels === 4)
                color = iconColor(pixbuf.get_pixels(), pixbuf.width, pixbuf.height, pixbuf.rowstride);
        } catch {
            color = null;
        }
        colors.set(id, color);
    }
    return colors.get(id);
}

// One track for both the stacked summary and each app's share of the period.
const Bar = GObject.registerClass(class Bar extends St.Widget {
    _init(count = 1) {
        super._init({style_class: count === 1 ? 'notchfolk-apps-track' : 'notchfolk-apps-track notchfolk-apps-stack',
            x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        this._shares = [];
        this._fills = Array.from({length: count}, () => {
            const fill = new St.Widget({style_class: 'notchfolk-apps-fill'});
            this.add_child(fill);
            return fill;
        });
    }

    paint(color, index = 0) {
        const fill = this._fills[index];
        const style = `background-color: ${color};`;
        if (fill.style !== style)
            fill.style = style;
    }

    set shares(shares) {
        if (shares.length === this._shares.length && shares.every((share, i) => share === this._shares[i]))
            return;
        this._shares = shares;
        this.queue_relayout();
    }

    vfunc_allocate(box) {
        this.set_allocation(box);
        const content = this.get_theme_node().get_content_box(box);
        const [width, height] = content.get_size();
        const gap = px(1);
        let share = 0;
        this._fills.forEach((fill, i) => {
            const portion = this._shares[i] ?? 0;
            const start = Math.round(width * share);
            share += portion;
            const end = Math.min(width, Math.round(width * share));
            const space = share < 1 - Number.EPSILON && this._fills.length > 1 ? gap : 0;
            const filled = portion > 0 ? Math.min(width - start, Math.max(gap, end - start - space)) : 0;
            const area = new Clutter.ActorBox();
            area.set_origin(content.x1 + start, content.y1);
            area.set_size(filled, height);
            fill.allocate(area);
        });
    }
});

// The Apps page: the period switch above the total and the ranked breakdown.
export const AppsPage = GObject.registerClass({
    Signals: {
        // New totals from notchfolkd (see `today`).
        'stats-changed': {},
    },
}, class AppsPage extends Page {
    /** `height` is the expanded island's page height; `tracker` sends what is timed so far when opened. */
    _init(daemon, tracker, {height}) {
        super._init(daemon, {
            style_class: 'notchfolk-page notchfolk-apps',
            layout_manager: new Clutter.BoxLayout({orientation: Clutter.Orientation.VERTICAL}),
            height,
        });
        this.name = 'apps';
        this._tracker = tracker;
        this._period = 'today';
        this._key = null;
        this._rows = [];
        this._stats = null;
        this._othersOpen = false;
        this.pageHeight = height + this.extraHeight;

        this.add_child(this._buildBar());
        this.connect('destroy', () => {
            colors.clear();
            iconTheme = null;
        });
        const columns = new Clutter.GridLayout({column_homogeneous: true});
        const body = new St.Widget({layout_manager: columns, y_expand: true});
        onUiScale(body, scale => (columns.column_spacing = 10 * scale));
        columns.attach(this._buildSummary(), 0, 0, 1, 1);
        columns.attach(this._buildList(), 1, 0, 2, 1);
        this.add_child(body);

        this._update();
    }

    get extraHeight() {
        return 40;
    }

    /** The heading and the switch between today, 7 days and 30 days. */
    _buildBar() {
        const bar = new St.BoxLayout({style_class: 'notchfolk-apps-bar'});
        bar.add_child(label('App Usage', 'notchfolk-apps-heading', {x_expand: true}));
        this._toggle = new Choices({style_class: 'notchfolk-segmented notchfolk-apps-toggle', litClass: 'notchfolk-segment-lit',
            rowClass: 'notchfolk-segments'});
        this._buttons = new Map();
        for (const {name, label: text, days} of PERIODS) {
            const button = pressable(new St.Button({style_class: 'notchfolk-segment', label: text,
                accessible_name: days === 1 ? text : `Last ${days} days`, can_focus: true}));
            soundOnClick(button, () => this._show(name));
            this._buttons.set(name, button);
            this._toggle.add(button);
        }
        bar.add_child(this._toggle);
        this._toggle.choose(this._buttons.get(this._period));
        return bar;
    }

    _buildSummary() {
        const card = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-apps-card notchfolk-apps-summary',
            x_expand: true, y_expand: true});
        card.add_child(label('TOTAL TIME', 'notchfolk-apps-kicker'));
        this._total = label('', 'notchfolk-apps-total');
        this._average = label('', 'notchfolk-apps-muted');
        card.add_child(this._total);
        card.add_child(this._average);
        card.add_child(new St.Widget({y_expand: true}));
        this._stack = new Bar(TOP_COUNT + 1);
        card.add_child(this._stack);
        this._legend = new St.BoxLayout({style_class: 'notchfolk-apps-legend'});
        this._topShare = label('', 'notchfolk-apps-muted', {x_expand: true});
        this._otherShare = label('', 'notchfolk-apps-muted');
        this._legend.add_child(this._topShare);
        this._legend.add_child(this._otherShare);
        card.add_child(this._legend);
        return card;
    }

    /** The scrolling rows, with an empty state in their place when nothing is timed yet. */
    _buildList() {
        this._list = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-apps-list'});
        this._scroll = new St.ScrollView({
            style_class: 'notchfolk-apps-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            // Scrolls with the wheel or touchpad; no scrollbar over the rows.
            vscrollbar_policy: St.PolicyType.EXTERNAL,
            x_expand: true,
            y_expand: true,
        });
        this._scroll.set_child(this._list);

        this._empty = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-empty',
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER, x_expand: true});
        this._empty.add_child(new St.Icon({
            gicon: icon('notchfolk-apps'),
            icon_size: iconSize(24),
            style_class: 'notchfolk-empty-icon',
            x_align: Clutter.ActorAlign.CENTER,
        }));
        this._empty.add_child(label('No usage yet', 'notchfolk-empty-title', {x_align: Clutter.ActorAlign.CENTER}));
        this._empty.add_child(label('Time in the app in front shows up here',
            'notchfolk-empty-hint', {x_align: Clutter.ActorAlign.CENTER}));

        const column = new St.Widget({style_class: 'notchfolk-apps-card notchfolk-apps-ranking',
            layout_manager: new Clutter.BinLayout(), x_expand: true, y_expand: true});
        column.add_child(this._scroll);
        column.add_child(this._empty);
        return column;
    }

    /** The apps of the period shown, as notchfolkd last summed them. */
    _apps() {
        return this._stats?.[this._period] ?? [];
    }

    /** Switches the period; the rows and heading follow. */
    _show(period) {
        if (period === this._period)
            return;
        this._period = period;
        this._othersOpen = false;
        this._toggle.choose(this._buttons.get(period));
        this._update();
    }

    /** Rebuilds the rows when what they show changed, and brings the total up to date. */
    _update() {
        const apps = this._apps();
        const total = apps.reduce((sum, app) => sum + Math.max(0, app.ms), 0);
        const {days} = PERIODS.find(({name}) => name === this._period);
        const shareOf = ms => total > 0 ? Math.max(0, ms) / total : 0;
        const top = apps.slice(0, TOP_COUNT);
        const others = apps.slice(TOP_COUNT);
        const otherMs = others.reduce((sum, app) => sum + Math.max(0, app.ms), 0);
        const otherShare = shareOf(otherMs);
        this._total.text = Format.hoursMinutes(total);
        this._average.visible = days > 1 && total > 0;
        this._average.text = `~${Format.hoursMinutes(total / days)} / day`;
        this._legend.visible = total > 0;
        this._topShare.text = `Top ${top.length} · ${percent(1 - otherShare)}`;
        this._otherShare.visible = others.length > 0;
        this._otherShare.text = `Others · ${percent(otherShare)}`;
        const shares = top.map(app => shareOf(app.ms));
        this._stack.shares = others.length ? [...shares, otherShare] : shares;
        this._empty.visible = apps.length === 0;
        this._scroll.visible = apps.length > 0;

        // The same apps in the same order (most minutes): their times and bars change in place.
        const key = JSON.stringify([this._period, apps.map(app => [app.id, app.name])]);
        if (key !== this._key) {
            this._key = key;
            this._list.destroy_all_children();
            this._rows = top.map((app, i) => this._row(app, this._list, i > 0));
            this._otherRow = others.length ? this._buildOthers(others) : null;
            this._paint();
        }
        apps.forEach((app, i) => this._rows[i].update(app.ms, shareOf(app.ms)));
        this._otherRow?.update(otherMs, otherShare);
    }

    _paint() {
        const glass = Theme.translucent();
        this._rows.forEach((row, place) => {
            const color = barColor(row.iconColor, place, glass);
            row.paint(color);
            if (place < TOP_COUNT)
                this._stack.paint(color, place);
        });
        this._stack.paint(OTHERS_COLOR, TOP_COUNT);
        this._otherRow?.paint(OTHERS_COLOR);
    }

    syncTheme() {
        this._paint();
        this._update();
    }

    _buildOthers(apps) {
        const button = pressable(new St.Button({style_class: 'notchfolk-apps-more', can_focus: true,
            toggle_mode: true, checked: this._othersOpen, x_expand: true}));
        const otherRow = this._row(null, button);
        this._list.add_child(button);
        const details = new St.BoxLayout({...VERTICAL, visible: this._othersOpen});
        this._list.add_child(details);
        for (const app of apps)
            this._rows.push(this._row(app, details, true));
        const sync = () => {
            details.visible = this._othersOpen = button.checked;
            button.accessible_name = this._othersOpen ? 'Hide other apps' : 'Show other apps';
            otherRow.mark.gicon = icon(this._othersOpen ? 'notchfolk-chevron-up-symbolic' : 'view-more-horizontal-symbolic');
        };
        soundOnClick(button, sync);
        sync();
        return otherRow;
    }

    /** Adds an app or the aggregate row, with an icon, share of the period, and duration. */
    _row(app, parent, divide = false) {
        const row = new St.BoxLayout({style_class: `notchfolk-apps-row${divide ? ' divided' : ''}`, x_expand: true});
        const shellApp = app ? Shell.AppSystem.get_default().lookup_app(app.id) : null;
        const mark = new St.Icon({
            gicon: shellApp?.get_icon() ?? icon('application-x-executable-symbolic'),
            icon_size: iconSize(19),
            style_class: 'notchfolk-apps-icon',
            y_align: Clutter.ActorAlign.CENTER,
        });
        row.add_child(mark);

        const name = label(shellApp?.get_name() ?? app?.name ?? app?.id ?? 'Others', 'notchfolk-apps-name');
        name.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        row.add_child(name);
        const bar = new Bar();
        row.add_child(bar);
        const time = label('', 'notchfolk-apps-time');
        const share = label('', 'notchfolk-apps-percent');
        row.add_child(time);
        row.add_child(share);
        if (app)
            parent.add_child(row);
        else
            parent.set_child(row);
        return {
            mark,
            iconColor: colorOf(shellApp),
            paint(color) {
                bar.paint(color);
            },
            update(ms, fraction) {
                bar.shares = [fraction];
                time.text = Format.hoursMinutes(ms);
                share.text = percent(fraction);
            },
        };
    }

    /** Today's total (ms) and the app used most, `{id, name, gicon, ms}`, for Home's card; null before notchfolkd answered. */
    today() {
        if (!this._stats)
            return null;
        const apps = this._stats.today ?? [];
        const total = apps.reduce((sum, app) => sum + Math.max(0, app.ms), 0);
        const most = apps.reduce((a, b) => (!a || b.ms > a.ms ? b : a), null);
        const shellApp = most ? Shell.AppSystem.get_default().lookup_app(most.id) : null;
        return {total, top: most && {name: shellApp?.get_name() ?? most.name ?? most.id,
            gicon: shellApp?.get_icon() ?? icon('application-x-executable-symbolic'), ms: most.ms}};
    }

    /** Whether Home shows its card: the totals are asked for as this page asks while open (never both at once). */
    set homeShown(shown) {
        if (shown === Boolean(this._homeShown))
            return;
        this._homeShown = shown;
        if (shown) {
            this._refresh({flush: true});
            this.later('refresh', 60000, () => this._tick());
        } else if (!this.active) {
            this.cancel('refresh');
        }
    }

    get _asking() {
        return this.active || Boolean(this._homeShown);
    }

    /** The page is on screen: send what is timed so far, ask for the totals, then ask once a minute. */
    onActivate() {
        // Opening sends the stretch being timed; the minutes after only ask. The tracker's own timer
        // is the one sender then, so a report never goes twice in a minute because the page is open.
        this._refresh({flush: true});
        this.later('refresh', 60000, () => this._tick());
    }

    /** While shown, asks again once a minute; the tracker sends its own report on its timer. */
    _tick() {
        if (!this._asking)
            return;
        this._refresh();
        this.later('refresh', 60000, () => this._tick());
    }

    /** Nothing is asked or rebuilt while it is closed. */
    onDeactivate() {
        this.cancel('refresh');
    }

    /** The history changed elsewhere (Settings cleared it): ask again while shown. */
    refresh() {
        if (this._asking)
            this._refresh();
    }

    async _refresh({flush = false} = {}) {
        if (flush)
            await this._tracker?.flush();
        if (!this._asking || this._destroyed)
            return;
        const result = await this.daemon.call('appUsage', 'GetStats');
        if (!this._asking || this._destroyed)
            return;
        const stats = result?.[0];
        if (stats) {
            try {
                this._stats = JSON.parse(stats);
            } catch (e) {
                console.warn(`Notchfolk: invalid app usage: ${e.message}`);
            }
        }
        this._update();
        this.emit('stats-changed');
    }
});
