// What stands under each building: its course name and its figures.
import { clamp, mix, rgba, whiten } from './motion.js';

const font = (g, weight, size) => { g.font = `${weight} ${size}px Outfit, system-ui`; };

// A name in at most two lines, split where the halves come out closest
function twoLines(name) {
    const words = name.split(' ');
    if (words.length < 2 || name.length < 8) return [name];
    let best = null;
    for (let k = 1; k < words.length; k++) {
        const first = words.slice(0, k).join(' ');
        const second = words.slice(k).join(' ');
        const longest = Math.max(first.length, second.length);
        if (!best || longest < best.longest) best = { lines: [first, second], longest };
    }
    return best.lines;
}

// A long word loses its tail, never its start; null if a line has several words and still doesn't fit
function clipped(g, line, room) {
    if (g.measureText(line).width <= room) return line;
    if (line.includes(' ')) return null;
    let k = line.length - 1;
    while (k > 4 && (g.measureText(`${line.slice(0, k)}.`).width > room || /[aeiou]/.test(line[k - 1]))) k--;
    const cut = `${line.slice(0, k)}.`;
    return g.measureText(cut).width <= room ? cut : null;
}

// The fullest version of the name that fits the room: whole, two lines, then initials. { lines, size }
export function fitName(g, name, initials, room, size) {
    const base = room < 30 ? size - 1.5 : size;
    font(g, 500, base);
    const fits = (lines) => lines.every(line => g.measureText(line).width <= room);
    const options = [];
    if (room >= 24) {
        options.push([name], twoLines(name));
        if (initials) options.push([initials]);
    }
    if (initials) options.push(initials.split(' ').slice(0, 2));
    const found = options.find(fits);
    if (found) return { lines: found, size: base };

    const cut = clipped(g, name, room);
    let lines = initials ? initials.split(' ').slice(0, 2) : [cut || name];
    if (room < 24) lines = lines.map(line => line.replace('.', '').slice(0, 4));
    const widest = Math.max(...lines.map(line => g.measureText(line).width));
    const limit = room < 24 ? room : room + 1;
    return { lines, size: widest > limit ? Math.max(8.5, base * limit / widest) : base };
}

// A figure that shrinks a little before it would touch its neighbour. Returns nothing; draws centred on x.
// quiet: a second figure of the same kind, in plain grey-blue so it doesn't compete
export function drawFigure(g, { text, unit, x, y, size, unitSize, room, tone, quiet }) {
    const weight = quiet ? 500 : 600;
    font(g, weight, size);
    let main = Math.min(size, Math.max(room < 24 ? 8 : 10, size * (room + (room < 24 ? 0 : 3)) / g.measureText(text).width));
    font(g, weight, main);
    let width = g.measureText(text).width;
    let small = unitSize;
    let unitWidth = 0;
    if (unit) {
        font(g, 400, small);
        unitWidth = g.measureText(unit).width;
        if (width + unitWidth > room + 2) {
            const scale = (room + 2) / (width + unitWidth);
            main *= scale;
            small *= scale;
            width *= scale;
            unitWidth *= scale;
        }
    }
    const left = x - (width + unitWidth) / 2;
    g.textAlign = 'left';
    if (unit) {
        font(g, 400, small);
        g.fillStyle = rgba(whiten(tone, 0.6));
        g.fillText(unit, left + width, y);
    }
    font(g, weight, main);
    g.fillStyle = quiet ? '#bccadf' : rgba(whiten(tone, 0.42));
    g.fillText(text, left, y);
}

// A label is { text } or { count, before, after }
// tight: no room for the % sign (a dozen courses on a small phone), so the row's title says it alone
const labelText = (label, tight) => (label.count === undefined
    ? label.text
    : `${label.before || ''}${label.count}${tight ? '' : label.after || ''}`);

// ---- a figure that changes: the true number is there at once, and the old one makes way for it. Up when it
// rises, down when it falls. It never counts through numbers that aren't true. ui/LiveFigure.jsx does the same.
const TURN = 0.24;  // seconds
const QUICK = 0.25; // changes closer together than this only change the number: a held + button stays readable

const worth = (label) => (label.count === undefined ? parseFloat(label.text) : label.before ? -label.count : label.count);
const isSame = (a, b) => a.text === b.text && a.count === b.count && a.before === b.before;

export const newTurn = (label) => ({ label, old: null, way: 1, at: 1, changed: -1 });

export function turn(state, label, clock, dt, still, seconds = TURN) {
    if (!isSame(state.label, label)) {
        if (clock - state.changed > QUICK && !still) Object.assign(state, { old: state.label, way: Math.sign(worth(label) - worth(state.label)) || 1, at: 0 });
        state.label = label;
        state.changed = clock;
    }
    state.at = Math.min(1, state.at + dt / seconds);
}

// Behind the name of a course that something is being tried out in: its figures aren't the real ones. In the page's own colour
// for it (--cp-try). y: the line its first word stands on, step: from one line to the next. Uses the font that is set
export function drawTried(g, { lines, x, y, size, step, room, colour }) {
    const width = Math.min(room + 3, Math.max(...lines.map(text => g.measureText(text).width)) + size);
    const top = y - size - 1.5;
    g.beginPath();
    g.roundRect(x - width / 2, top, width, size + 6 + (lines.length - 1) * step, size * 0.48);
    g.fillStyle = colour;
    g.fill();
}

// How a figure of this size looks at this moment: the new one arriving and, at first, the old one leaving
export function turnOf({ label, old, way, at }, size) {
    if (at >= 1 || !old) return [{ label, dy: 0, alpha: 1 }];
    const travel = way * size * 0.34;
    const eased = 1 - (1 - at) ** 3;
    return [{ label: old, dy: -eased * travel, alpha: clamp(1 - at * 2.4, 0, 1) }, { label, dy: (1 - eased) * travel, alpha: clamp(at * 2.2, 0, 1) }];
}

export function drawTurning(g, state, tight, options) {
    const alpha = g.globalAlpha;
    turnOf(state, options.size).forEach(({ label, dy, alpha: part }) => {
        g.globalAlpha = alpha * part;
        drawFigure(g, { ...options, text: labelText(label, tight), y: options.y + dy });
    });
    g.globalAlpha = alpha;
}

export const nameColour = (hover) => rgba([mix(198, 255, hover), mix(210, 255, hover), mix(230, 255, hover)]);
