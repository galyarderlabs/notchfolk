// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

// Router: usage totals, a time-based activity chart, and the latest requests.

import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {VERTICAL, iconSize, px} from '../compat.js';
import {icon, label, soundOnClick} from '../widgets.js';
import {Page} from './page.js';

/** The periods the header offers, in order; Settings' own words. */
const PERIODS = ['today', '24h', '7d'];
/** How each period reads on the header's toggle. */
const PERIOD_LABELS = {today: 'Today', '24h': '24h', '7d': '7d'};
/** The gateway keeps at most ten recent requests; the compact list scrolls through them. */
const RECENT_REQUESTS = 10;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const ACTIVITY_BUCKETS = 36;
/** The recent list needs this much room above the Size setting's base height. */
const EXTRA_HEIGHT = 60;

/** Compact token counts: 1.2M, 845K, 900. */
function tokens(count) {
    if (count >= 1_000_000)
        return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (count >= 1000)
        return `${Math.round(count / 1000)}K`;
    return `${count ?? 0}`;
}

/** The compact age shown in the request table. */
function age(atMs, now) {
    if (!(atMs > 0))
        return '—';
    const seconds = Math.max(0, (now - atMs) / 1000);
    if (seconds < 60)
        return 'now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60)
        return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24)
        return `${hours}h`;
    return `${Math.floor(hours / 24)}d`;
}

/** Hide provider routing IDs when they are appended to an otherwise useful model name. */
function displayModel(model) {
    return model
        .replace(/\s*\(openai-compatible[^)]*\)$/i, '')
        .replace(/-openai-compatible-chat-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, '');
}

export const RouterPage = GObject.registerClass(
class RouterPage extends Page {
    /** `height` is the expanded island's page height. */
    _init(daemon, settings, {height}) {
        super._init(daemon, {
            style_class: 'notchfolk-page notchfolk-router',
            layout_manager: new Clutter.BinLayout(),
            height,
            reactive: true,
        });
        this.name = 'router';
        // The growth fires at build time too, not only when Large toggles. extraHeight lets the expanded view
        // distinguish Standard's 210 from Large's base 210, then grow to 270 instead of recursing or doing nothing.
        this.pageHeight = height + this.extraHeight;
        this._settings = settings;
        this._homeShown = false;
        this._activitySamples = [];
        this._requestAges = [];
        this._tokenRatio = 0;

        const layout = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-router-layout',
            x_expand: true, y_expand: true});

        const heading = new St.BoxLayout({style_class: 'notchfolk-router-heading'});
        heading.add_child(new St.Icon({gicon: icon('notchfolk-router'), icon_size: iconSize(16),
            y_align: Clutter.ActorAlign.CENTER}));
        heading.add_child(label('Router', 'notchfolk-router-title'));
        const status = new St.BoxLayout({style_class: 'notchfolk-router-status-pill',
            y_align: Clutter.ActorAlign.CENTER});
        this._statusDot = new St.Widget({style_class: 'notchfolk-router-status-dot waiting',
            y_align: Clutter.ActorAlign.CENTER});
        this._statusLine = label('Connecting', 'notchfolk-router-status');
        status.add_child(this._statusDot);
        status.add_child(this._statusLine);
        heading.add_child(status);
        // The period toggle in the header, kept in step with Settings.
        this._periodToggle = new St.BoxLayout({style_class: 'notchfolk-router-periods', y_align: Clutter.ActorAlign.CENTER});
        this._periodToggle.x_expand = true;
        this._periodToggle.x_align = Clutter.ActorAlign.END;
        this._periodButtons = {};
        for (const period of PERIODS) {
            const button = new St.Button({style_class: 'notchfolk-router-period', can_focus: true,
                label: PERIOD_LABELS[period], accessible_name: `Router period ${PERIOD_LABELS[period]}`});
            soundOnClick(button, () => this._setPeriod(period));
            this._periodToggle.add_child(button);
            this._periodButtons[period] = button;
        }
        heading.add_child(this._periodToggle);
        layout.add_child(heading);

        const grid = new Clutter.GridLayout({column_homogeneous: true});
        const content = new St.Widget({layout_manager: grid, x_expand: true, y_expand: true});

        const metrics = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-router-card notchfolk-router-metrics',
            x_expand: true, y_expand: true});
        this._metricValues = {};
        for (const [key, title] of Object.entries({
            requests: 'Requests',
            tokens: 'Tokens in / out',
            cost: 'Est. cost',
        })) {
            const metric = new St.BoxLayout({...VERTICAL, y_expand: true,
                style_class: `notchfolk-router-metric notchfolk-router-metric-${key}`});
            metric.add_child(label(title, 'notchfolk-router-muted'));
            const value = label('—', 'notchfolk-router-metric-value');
            this._metricValues[key] = value;
            if (key === 'tokens') {
                const flow = new St.BoxLayout({style_class: 'notchfolk-router-token-values'});
                flow.add_child(value);
                this._outputTokens = label('', 'notchfolk-router-metric-value notchfolk-router-muted');
                flow.add_child(this._outputTokens);
                metric.add_child(flow);
                this._tokenBar = new St.DrawingArea({style_class: 'notchfolk-router-token-bar', x_expand: true});
                this._tokenBar.connect('repaint', area => this._paintTokenBar(area));
                metric.add_child(this._tokenBar);
            } else {
                metric.add_child(value);
            }
            metrics.add_child(metric);
        }
        grid.attach(metrics, 0, 0, 3, 1);

        const center = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-router-center',
            x_expand: true, y_expand: true});
        const activity = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-router-card notchfolk-router-activity',
            y_expand: true});
        const activityHeading = new St.BoxLayout({style_class: 'notchfolk-router-section-heading'});
        activityHeading.add_child(label('Activity', 'notchfolk-router-section-title'));
        this._activityMeta = label('Waiting', 'notchfolk-router-muted', {x_expand: true,
            x_align: Clutter.ActorAlign.END});
        activityHeading.add_child(this._activityMeta);
        activity.add_child(activityHeading);
        this._activityGraph = new St.DrawingArea({style_class: 'notchfolk-router-chart', x_expand: true, y_expand: true,
            accessible_name: 'Token activity from recent requests in the selected period'});
        this._activityGraph.connect('repaint', area => this._paintActivity(area));
        activity.add_child(this._activityGraph);

        const axisGrid = new Clutter.GridLayout({column_homogeneous: true});
        const axis = new St.Widget({layout_manager: axisGrid, x_expand: true});
        this._axisStart = label('', 'notchfolk-router-muted', {x_expand: true, x_align: Clutter.ActorAlign.START});
        this._axisMiddle = label('', 'notchfolk-router-muted', {x_expand: true, x_align: Clutter.ActorAlign.CENTER});
        axisGrid.attach(this._axisStart, 0, 0, 1, 1);
        axisGrid.attach(this._axisMiddle, 1, 0, 1, 1);
        axisGrid.attach(label('Now', 'notchfolk-router-muted', {x_expand: true, x_align: Clutter.ActorAlign.END}),
            2, 0, 1, 1);
        activity.add_child(axis);
        center.add_child(activity);

        const topModel = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-router-card notchfolk-router-top-model'});
        topModel.add_child(label('TOP MODEL', 'notchfolk-router-muted'));
        const modelUsage = new St.BoxLayout({style_class: 'notchfolk-router-section-heading'});
        this._topModel = label('No model activity', 'notchfolk-router-top-name', {x_expand: true});
        this._topModel.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        modelUsage.add_child(this._topModel);
        this._topTokens = label('', 'notchfolk-router-top-name');
        modelUsage.add_child(this._topTokens);
        topModel.add_child(modelUsage);
        center.add_child(topModel);
        grid.attach(center, 3, 0, 5, 1);

        const recent = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-router-card notchfolk-router-recent',
            x_expand: true, y_expand: true});
        const recentHeading = new St.BoxLayout({style_class: 'notchfolk-router-section-heading notchfolk-router-recent-heading'});
        recentHeading.add_child(label('Recent Requests', 'notchfolk-router-section-title', {x_expand: true}));
        this._recentMeta = label('', 'notchfolk-router-count');
        recentHeading.add_child(this._recentMeta);
        recent.add_child(recentHeading);
        const columns = new St.BoxLayout({style_class: 'notchfolk-router-request notchfolk-router-columns'});
        columns.add_child(label('MODEL', 'notchfolk-router-muted', {x_expand: true}));
        columns.add_child(label('IN → OUT', 'notchfolk-router-request-tokens notchfolk-router-muted'));
        columns.add_child(label('AGE', 'notchfolk-router-request-time notchfolk-router-muted'));
        recent.add_child(columns);
        this._recentScroll = new St.ScrollView({
            style_class: 'notchfolk-router-recent-scroll',
            accessible_name: 'Recent Router requests',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.EXTERNAL,
            overlay_scrollbars: true,
            x_expand: true,
            y_expand: true,
        });
        this._recentList = new St.BoxLayout({...VERTICAL, style_class: 'notchfolk-router-request-list', x_expand: true});
        this._recentScroll.set_child(this._recentList);
        recent.add_child(this._recentScroll);
        grid.attach(recent, 8, 0, 5, 1);
        layout.add_child(content);

        this.add_child(layout);
        this._syncPeriodButtons();
        this.watch(['router'], () => this._update());
        this._settingsChanged = [
            settings.connect('changed::router-period', () => this._syncPeriodButtons()),
            settings.connect('changed::router-enabled', () => this._syncAvailability()),
        ];
        this.connect('destroy', () => this._settingsChanged.forEach(id => settings.disconnect(id)));
        this._update();
    }

    /** As notchfolkd last read it. */
    get _router() {
        return this.daemon.state.router;
    }

    /** The page stays available while enabled, so it can explain an offline or unconfigured gateway. */
    get available() {
        return this._settings.get_boolean('router-enabled');
    }

    /** Whether Home shows this page's card; its watch joins the full page's and the notch chip's. */
    set homeShown(shown) {
        shown = Boolean(shown);
        if (shown === this._homeShown)
            return;
        this._homeShown = shown;
        this._syncWatching();
    }

    /** One watch decision for the chip, the full page and Home, so closing one never stops another's polling. */
    _syncWatching() {
        const watching = this._settings.get_boolean('router-enabled') &&
            (this._settings.get_boolean('router-notch') || this.active || this._homeShown);
        this.daemon.attemptQuietly('router', 'SetWatching', watching);
    }

    /** Has notchfolkd poll while the page or its Home card is on screen. */
    onActivate() {
        this._syncWatching();
        this.daemon.attemptQuietly('router', 'Refresh');
        this._refreshTimeline();
    }

    onDeactivate() {
        // The chip and Home keep their own watch; the full page's ends with it.
        this._syncWatching();
    }

    /** Lays the numbers out again from the daemon's last reading, at most once a second. */
    _update() {
        const router = this._router;
        const key = JSON.stringify(router);
        this._syncAvailability();
        if (key === this._key)
            return;
        this._key = key;
        const stats = router?.stats ?? {};
        const connected = router?.status === 'connected';
        this._metricValues.requests.text = connected ? Number(stats.requests ?? 0).toLocaleString() : '—';
        const input = stats.prompt_tokens ?? 0;
        const output = stats.completion_tokens ?? 0;
        this._metricValues.tokens.text = connected ? tokens(input) : '—';
        this._outputTokens.text = connected ? `/ ${tokens(output)}` : '';
        this._tokenRatio = input + output > 0 ? input / (input + output) : 0;
        this._tokenBar.visible = connected;
        this._tokenBar.queue_repaint();
        this._metricValues.cost.text = connected ? `$${Number(stats.cost ?? 0).toFixed(2)}` : '—';
        const statusText = {
            connected: router?.version ? `Connected · ${router?.version}` : 'Connected',
            outdated: 'Update your gateway first',
            unauthorized: 'Authentication failed · check Router settings',
            unreachable: 'Gateway offline · check its URL and make sure it is running',
            'invalid-response': 'Proxy connected, but its usage response is unsupported',
            'needs-local-setup': 'Local token not found · run the gateway on this computer',
            'needs-credentials': 'Add the password or proxy API key in Router settings',
            'needs-configuration': 'Add the Remote base URL in Router settings',
            'keyring-unavailable': 'GNOME Keyring is locked or unavailable',
            'https-required': 'Remote credentials require HTTPS (HTTP works on this computer only)',
        }[router?.status] ?? 'Waiting for the gateway · configure it in Router settings';
        const shortStatus = {
            connected: 'Connected',
            outdated: 'Update needed',
            unauthorized: 'Auth failed',
            unreachable: 'Offline',
            'invalid-response': 'Unsupported',
            'needs-local-setup': 'Setup needed',
            'needs-credentials': 'Credentials needed',
            'needs-configuration': 'URL needed',
            'keyring-unavailable': 'Keyring locked',
            'https-required': 'HTTPS required',
        }[router?.status] ?? 'Waiting';
        this._statusLine.text = shortStatus;
        this._statusLine.accessible_name = statusText;
        this._statusLine.tooltip_text = statusText;
        const statusClass = connected ? 'connected' : ['unauthorized', 'outdated'].includes(router?.status)
            ? 'error' : ['needs-local-setup', 'needs-credentials', 'needs-configuration', 'keyring-unavailable', 'https-required']
                .includes(router?.status) ? 'setup' : 'offline';
        this._statusLine.set_style_class_name(`notchfolk-router-status ${statusClass}`);
        this._statusDot.set_style_class_name(`notchfolk-router-status-dot ${statusClass}${stats.active ? ' busy' : ''}`);
        this._recentMeta.text = connected ? `${Number(stats.requests ?? 0).toLocaleString()} total` : '';
        this._recentMeta.visible = connected;
        const leader = connected ? (stats.by_model ?? [])[0] : null;
        this._topModel.text = leader ? displayModel(leader.model) : 'No model activity';
        this._topModel.tooltip_text = leader?.model ?? null;
        this._topTokens.text = leader ? `${tokens(leader.tokens)} tok` : '';
        this._buildRecent(connected ? stats.recent ?? [] : []);
        this._refreshTimeline();
    }

    _syncAvailability() {
        const available = this.available;
        if (available === this._wasAvailable)
            return;
        this._wasAvailable = available;
        this.emit('availability-changed');
    }

    /** The period Settings picked, on the header's toggle. */
    _syncPeriodButtons() {
        const picked = this._settings.get_string('router-period');
        for (const period of PERIODS)
            this._periodButtons[period].set_checked(period === picked);
    }

    get preferredWidth() {
        return px(920);
    }

    /** The room the dashboard adds above Size's base height. */
    get extraHeight() {
        return EXTRA_HEIGHT;
    }

    /** The header's period toggle changes both the page and the notch chip. */
    _setPeriod(period) {
        this._settings.set_string('router-period', period);
        this._syncPeriodButtons();
        this.daemon.attemptQuietly('router', 'Refresh');
    }

    _refreshTimeline() {
        const router = this._router;
        const now = Date.now();
        const midnight = new Date(now).setHours(0, 0, 0, 0);
        const period = router?.period || this._settings.get_string('router-period');
        const start = {today: midnight, '24h': now - DAY_MS, '7d': now - 7 * DAY_MS}[period] ?? midnight;
        this._axisStart.text = {today: '00:00', '24h': '24h ago', '7d': '7d ago'}[period] ?? '00:00';
        this._axisMiddle.text = {
            today: new Date((midnight + now) / 2).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
            '24h': '12h ago',
            '7d': '3.5d ago',
        }[period] ?? '';

        const samples = Array(ACTIVITY_BUCKETS).fill(0);
        let latest = 0;
        for (const {request, timeLabel} of this._requestAges) {
            timeLabel.text = age(request.at_ms, now);
            if (request.at_ms > 0 && request.at_ms <= now)
                latest = Math.max(latest, request.at_ms);
            if (!(request.at_ms > 0 && request.at_ms >= start && request.at_ms <= now))
                continue;
            const bucket = Math.min(samples.length - 1,
                Math.floor((request.at_ms - start) / Math.max(1, now - start) * samples.length));
            samples[bucket] += (request.prompt_tokens ?? 0) + (request.completion_tokens ?? 0);
        }
        this._activitySamples = samples;
        const active = router?.stats?.active ?? 0;
        const lastAge = age(latest, now);
        if (router?.status !== 'connected')
            this._activityMeta.text = 'Waiting';
        else if (active > 0)
            this._activityMeta.text = `${active} live`;
        else
            this._activityMeta.text = latest && lastAge !== 'now' ? `Idle · ${lastAge} ago` : 'Idle';
        this._activityGraph.queue_repaint();

        if (this.active)
            this.later('router-timeline', 30_000, () => this._refreshTimeline());
    }

    _paintTokenBar(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        const drawBar = () => {
            cr.moveTo(height / 2, height / 2);
            cr.lineTo(Math.max(height / 2, width - height / 2), height / 2);
            cr.stroke();
        };
        cr.setLineWidth(height);
        cr.setLineCap(Cairo.LineCap.ROUND);
        cr.setSourceRGBA(0.84, 0.89, 0.94, 0.36);
        drawBar();
        cr.rectangle(0, 0, width * this._tokenRatio, height);
        cr.clip();
        cr.setSourceRGBA(0.95, 0.97, 1, 0.94);
        drawBar();
        cr.$dispose();
    }

    _paintActivity(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        const top = px(3);
        const bottom = height - px(5);
        if (width <= 0 || bottom <= top || !this._activitySamples.length) {
            cr.$dispose();
            return;
        }

        cr.setLineWidth(px(1));
        cr.setSourceRGBA(0.84, 0.89, 0.94, 0.20);
        cr.moveTo(0, bottom);
        cr.lineTo(width, bottom);
        for (const x of [px(0.5), width / 2, width - px(0.5)]) {
            cr.moveTo(x, bottom);
            cr.lineTo(x, height);
        }
        cr.stroke();

        const values = this._activitySamples;
        const peak = Math.max(0, ...values);
        if (!peak && this._router?.status !== 'connected') {
            cr.$dispose();
            return;
        }
        const step = width / values.length;
        const trace = () => {
            let x = 0;
            let y = bottom;
            cr.moveTo(x, y);
            for (const [index, value] of values.entries()) {
                const nextX = (index + 0.5) * step;
                const nextY = bottom - value / Math.max(1, peak) * (bottom - top);
                const midX = (x + nextX) / 2;
                cr.curveTo(midX, y, midX, nextY, nextX, nextY);
                x = nextX;
                y = nextY;
            }
            cr.lineTo(width, y);
        };

        trace();
        cr.lineTo(width, bottom);
        cr.closePath();
        const fill = new Cairo.LinearGradient(0, top, 0, bottom);
        fill.addColorStopRGBA(0, 0.32, 0.81, 0.59, 0.28);
        fill.addColorStopRGBA(1, 0.32, 0.81, 0.59, 0.015);
        cr.setSource(fill);
        cr.fill();

        trace();
        cr.setLineWidth(px(1.6));
        cr.setSourceRGBA(0.35, 0.82, 0.60, 1);
        cr.stroke();
        cr.$dispose();
    }

    /** Rebuilds the last requests: model, in→out tokens, ok/error, relative time. */
    _buildRecent(recent) {
        this._recentList.destroy_all_children();
        this._requestAges = [];
        if (!recent.length) {
            const message = this._router?.status === 'connected' ? 'No requests in this period'
                : 'Request history unavailable';
            this._recentList.add_child(label(message, 'notchfolk-router-empty notchfolk-router-muted'));
            return;
        }
        for (const request of recent.slice(0, RECENT_REQUESTS)) {
            const row = new St.BoxLayout({style_class: 'notchfolk-router-request', x_expand: true});
            row.add_child(new St.Widget({style_class: `notchfolk-router-result-dot${request.ok ? '' : ' error'}`,
                y_align: Clutter.ActorAlign.CENTER}));
            const name = label(displayModel(request.model), 'notchfolk-router-request-model', {x_expand: true,
                accessible_name: `${request.model}, ${request.ok ? 'succeeded' : 'failed'}`});
            name.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            name.tooltip_text = request.model;
            row.add_child(name);
            const flow = label(`${tokens(request.prompt_tokens)} → ${tokens(request.completion_tokens)}`,
                'notchfolk-router-request-tokens', {accessible_name: `${tokens(request.prompt_tokens)} input tokens, ${tokens(request.completion_tokens)} output tokens`});
            row.add_child(flow);
            const timeLabel = label('', 'notchfolk-router-request-time notchfolk-router-muted');
            row.add_child(timeLabel);
            this._requestAges.push({request, timeLabel});
            this._recentList.add_child(row);
        }
    }
});
