// SPDX-License-Identifier: GPL-3.0-or-later

export const GAP = 16;
export const CELL = 160;
export const STEP = CELL + GAP;
export const SPANS = {small: [1, 1], medium: [2, 1], large: [2, 2]};

export function gridFor({width, height}) {
    const columns = Math.max(0, Math.floor((width - GAP) / STEP));
    // Spread the remaining width between columns so the edge margins match.
    const columnStep = columns > 1 ? (width - 2 * GAP - CELL) / (columns - 1) : STEP;
    return {columns, columnStep,
        rows: Math.max(0, Math.floor((height - GAP) / STEP))};
}

export function bounds({size, column, row}, {columnStep = STEP} = {}) {
    const [columns, rows] = SPANS[size];
    return {x: GAP + Math.round(column * columnStep), y: GAP + row * STEP,
        width: CELL + Math.round((column + columns - 1) * columnStep) - Math.round(column * columnStep),
        height: rows * STEP - GAP};
}

export function parseLayout(raw, types) {
    try {
        const data = JSON.parse(raw);
        if (data?.version !== 1 || !Array.isArray(data.cards))
            return {cards: [], unknown: [], writable: false};
        const cards = [];
        const unknown = [];
        const seen = new Set();
        for (const item of data.cards) {
            if (!item || typeof item.id !== 'string' || !item.id || seen.has(item.id))
                continue;
            seen.add(item.id);
            if (!Object.hasOwn(types, item.type)) {
                unknown.push(item);
                continue;
            }
            const {sizes} = types[item.type];
            if (!Object.hasOwn(SPANS, item.size) || (!sizes.includes(item.size) && sizes.length !== 1) ||
                typeof item.monitor !== 'string' ||
                !Number.isSafeInteger(item.column) || item.column < 0 ||
                !Number.isSafeInteger(item.row) || item.row < 0)
                continue;
            const {id, type, monitor, column, row} = item;
            // Map a retired size to the only size still offered for this card.
            const size = sizes.includes(item.size) ? item.size : sizes[0];
            const card = {id, type, size, monitor, column, row};
            if (type === 'photos' && typeof item.photoSource === 'string')
                card.photoSource = item.photoSource;
            cards.push(card);
        }
        return {cards, unknown, writable: true};
    } catch {
        return {cards: [], unknown: [], writable: false};
    }
}

export function fits(card, grid, placed) {
    const [width, height] = SPANS[card.size];
    if (!grid || card.column < 0 || card.row < 0 ||
        card.column + width > grid.columns || card.row + height > grid.rows)
        return false;
    if (grid.obstacle) {
        const frame = bounds(card, grid);
        const dock = grid.obstacle;
        if (frame.x < dock.x + dock.width && frame.x + frame.width > dock.x &&
            frame.y < dock.y + dock.height && frame.y + frame.height > dock.y)
            return false;
    }
    return !placed.some(other => {
        if (card.id === other.id || card.monitor !== other.monitor)
            return false;
        const [otherWidth, otherHeight] = SPANS[other.size];
        return card.column < other.column + otherWidth && other.column < card.column + width &&
            card.row < other.row + otherHeight && other.row < card.row + height;
    });
}

/** Snaps a pointer in monitor-local coordinates. New cards are centered on the drop point. */
export function dropPosition(card, monitor, x, y, offset, placed) {
    const {grid} = monitor;
    const {width, height} = bounds({...card, column: 0, row: 0}, grid);
    const [offsetX, offsetY] = offset ?? [width / 2, height / 2];
    const lastColumn = grid.columns - SPANS[card.size][0];
    const column = Math.min(lastColumn, Math.max(0, Math.round((x - offsetX - GAP) / grid.columnStep)));
    const target = {...card, monitor: monitor.id, column,
        row: Math.round((y - offsetY - GAP) / STEP)};
    return fits(target, grid, placed) ? target : null;
}

export function firstFree(card, grid, placed) {
    if (!grid)
        return null;
    for (let row = 0; row < grid.rows; row++) {
        for (let column = 0; column < grid.columns; column++) {
            const candidate = {...card, row, column};
            if (fits(candidate, grid, placed))
                return candidate;
        }
    }
    return null;
}

export function placeCards(cards, monitors) {
    const placed = [];
    const displaced = [];
    for (const card of cards) {
        // The starter cards follow the primary display until moved to a specific display.
        const monitor = card.monitor === '@primary' ? monitors[0] : monitors.find(item => item.id === card.monitor);
        const position = monitor && card.monitor !== monitor.id ? {...card, monitor: monitor.id} : card;
        if (fits(position, monitor?.grid, placed))
            placed.push(position);
        else
            displaced.push(card);
    }
    const unplaced = [];
    for (const card of displaced) {
        const monitor = monitors.find(item => item.id === card.monitor) ?? monitors[0];
        const position = monitor && firstFree({...card, monitor: monitor.id}, monitor.grid, placed);
        if (position)
            placed.push(position);
        else
            unplaced.push(card);
    }
    return {placed, unplaced};
}
