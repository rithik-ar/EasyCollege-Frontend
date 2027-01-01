// The hills behind the campus are the semesters so far, as tall as their GPA. Until those are in (they arrive last)
// low, nameless hills stand there, and the real ones rise out of them. On the CGPA page the camera
// looks up at them, and an estimate for this semester stands beside them, dashed. Two lines run through them there: the
// GPA from summit to summit, and the CGPA at the same scale, below it after a good semester and above it after a bad one.
import { turnOf } from './labels.js';
import { clamp, mix, rgba } from './motion.js';

// The low hills right behind the campus: how high they are here
function nearHeight(x, { H, camera, desktop }) {
    const u = (x + camera * 0.32 + 220) * (desktop ? 0.009 : 0.02);
    return H * 0.05 * (0.55 + 0.28 * Math.sin(u) + 0.17 * Math.sin(u * 2.3 + 1.4));
}

function nearHill(g, sky, frame) {
    const { W, ground } = frame;
    g.fillStyle = rgba(sky.near);
    g.beginPath();
    g.moveTo(0, ground);
    for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, ground - nearHeight(x, frame));
    g.lineTo(W, ground);
    g.fill();
}

// In daylight the figures get a dark edge, or they'd be lost against the bright horizon. least: how much of it they have at
// night too, for the ones a line may pass behind
export function edged(g, sky, text, x, y, least = 0) {
    const day = Math.max(sky.light[1], least);
    if (day < 0.05) return;
    const alpha = g.globalAlpha;
    g.globalAlpha = alpha * day * 0.5;
    g.strokeStyle = '#07122a';
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.strokeText(text, x, y);
    g.globalAlpha = alpha;
}

const DISTANT = [6.5, 6.9, 6.6].map(value => ({ value }));
const PLAIN = { best: 9, top: 0.79, slope: 0.21 }; // where there's nothing to compare with
const STEEP = 0.38; // a whole point, as a part of the height
const RUNS = { gpa: '#ffffff', cgpa: '#7db8ff' }; // as in the lists
const isSame = (a, b) => a === b || Boolean(a && b) && a.length === b.length && a.every((sem, i) => sem.value === b[i].value && sem.cgpa === b[i].cgpa && sem.label === b[i].label);
const easeBoth = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);

// Remembers what the hills were, so they move to what they are. semesters: null while they aren't known
export class Range {
    constructor() {
        this.from = null;
        this.to = null;
        this.t = 1;
        this.plan = null;
        this.scale = { ...PLAIN };
        this.sides = [];
        this.leasts = [];
        this.full = 0;
        this.isNew = false;
    }

    set(semesters) {
        if (isSame(this.to, semesters)) return;
        if (!this.to?.length) this.isNew = true;
        const { was, now, part } = this.now();
        // a GPA that changes moves from where it stands; other hills rise as the old ones sink
        this.from = part < 0.5 && was ? was : now;
        this.to = semesters;
        this.t = 0;
    }

    // plan: from planHills. The hills move to its scale, but the first ones rise in it
    aim(plan) {
        this.plan = plan;
        if (this.isNew && this.to?.length) this.scale = { ...plan.scale };
        this.isNew = false;
    }

    step(dt, instant) {
        this.t = instant ? 1 : Math.min(1, this.t + dt / 1.1);
        if (!this.plan) return;
        const ease = (speed) => (instant ? 1 : Math.min(1, dt * speed));
        const { scale, sides, leasts, full } = this.plan;
        Object.keys(scale).forEach(key => { this.scale[key] += (scale[key] - this.scale[key]) * ease(6); });
        if (!sides) return;
        const follow = (from, to, speed) => to.map((value, i) => { const at = from[i] ?? value; return at + (value - at) * ease(speed); });
        this.sides = follow(this.sides, sides, 9);
        this.leasts = follow(this.leasts, leasts, 6);
        this.full += (full - this.full) * ease(9);
    }

    // { was, now, part }: how far one set has given way to the other. was is null when only heights change.
    // scale, sides, leasts, full: planHills, on their way
    now() {
        const part = easeBoth(this.t);
        const { from, to, scale, sides, leasts, full } = this;
        const look = { scale, sides, leasts, full };
        if (part === 1) return { was: null, now: to, part, ...look };
        if (from && to && from.length === to.length) {
            return { ...look, was: null, now: to.map((sem, i) => ({ ...sem, tall: mix(from[i].tall ?? from[i].value ?? 5.4, sem.value ?? 5.4, part), run: sem.cgpa === null ? null : mix(from[i].run ?? from[i].cgpa ?? sem.cgpa, sem.cgpa, part) })), part: 1 };
        }
        return { ...look, was: from || [], now: to, part };
    }
}

// How tall the range stands on a page once the camera is there. The scene moves it from one page's height to the
// next: worked out on the way instead, it would jump where the rule for one page takes over from the other's.
export const hillHeight = ({ H, ground, top, desktop, look, isShot }) =>
    Math.max(60, Math.min(H * (desktop ? 0.46 : 0.34), ground - (isShot ? top + 58 : 120))) * mix(0.5, 1, look);

const tallOf = (sem) => sem.tall ?? sem.value ?? 5.4;
const isKnown = (value) => value !== null && value !== undefined;

// How tall a GPA stands, 0 to 1
const sizeIn = ({ best, top, slope }, value) => clamp(top - (best - value) * slope, 0.1, 1);

const sizesOf = (room, desktop) => {
    const figure = clamp(room * 0.4, 12, desktop ? 24 : 20);
    return { figure, small: desktop ? 15 : 13.5, run: figure * 0.82 };
};

// How the hills will stand on this page: { scale, sides, leasts, full }.
// scale: the best semester stands as tall as it is good, the others as far below it as makes the differences easy to see.
// Under the lines all of them stand high enough for each dot and its figures to clear the campus in front.
// leasts: how high each of them stands at least, also one with nothing counted in it.
// sides: 1 where a GPA is written below its dot, because the CGPA's line passes above it. full: 1 with room to write
// the CGPA at every semester, 0 for only the latest.
// page: { W, H, height, camera, desktop, isShot (the CGPA page), roofAt(from, to) }, all of it once the camera is there
export function planHills(semesters, next, page) {
    const { W, height, desktop, isShot, roofAt } = page;
    const hills = [...(semesters || []), ...(isShot && next ? [next] : [])];
    const values = hills.map(sem => sem.value).filter(isKnown);
    if (!values.length) return { scale: PLAIN };
    const best = Math.max(...values);
    const good = clamp(sizeIn(PLAIN, best), 0.55, 0.95);
    if (!isShot) return { scale: { best, top: good, slope: Math.min(STEEP, (good - 0.24) / Math.max(0.01, best - Math.min(...values))) } };

    const span = (desktop ? 0.62 : 0.94) * W;
    const room = span / hills.length;
    const { figure, run } = sizesOf(room, desktop);
    const full = room >= 44 && height >= 120 ? 1 : 0;
    const sides = hills.map(sem => (full && isKnown(sem.value) && sem.cgpa > sem.value + 0.004 ? 1 : 0));
    const fronts = hills.map((_, i) => {
        const x = W / 2 + ((i + 0.5) / hills.length - 0.5) * span;
        const reach = Math.min(24, room / 2);
        return Math.max(nearHeight(x, page), roofAt(x - reach, x + reach));
    });
    const needs = hills.flatMap((sem, i) => {
        const isWritten = full || i === hills.length - 1;
        return [
            [sem.value, sides[i] ? 35 + figure * 0.7 : isWritten && !full ? 12 + run : 9],
            [sem.cgpa, isWritten && !sides[i] ? 12 + run : 9]
        ].filter(([value]) => isKnown(value)).map(([value, above]) => ({ under: Math.max(0, best - value), least: clamp((fronts[i] + above) / height, 0.24, 0.7) }));
    });
    const top = clamp(Math.max(good, ...needs.map(({ under, least }) => least + under * STEEP)), 0.55, 0.95);
    const slope = Math.min(STEEP, ...needs.filter(({ under }) => under > 0.01).map(({ under, least }) => (top - least) / under));
    return { scale: { best, top, slope: Math.max(0.05, slope) }, sides, leasts: fronts.map(front => clamp((front + 9) / height, 0.1, 0.5)), full };
}

// A smooth line through these points that never swings past them, as [x, y] every few pixels
function through(points) {
    const slope = points.map((p, i) => {
        const [a, b] = [points[i - 1], points[i + 1]];
        if (!a || !b) return 0;
        const [before, after] = [(p.y - a.y) / (p.x - a.x), (b.y - p.y) / (b.x - p.x)];
        return before * after <= 0 ? 0 : 2 * before * after / (before + after);
    });
    const line = [];
    points.slice(1).forEach((to, i) => {
        const from = points[i];
        const wide = to.x - from.x;
        const steps = Math.max(2, Math.round(wide / 4));
        for (let k = i ? 1 : 0; k <= steps; k++) {
            const t = k / steps;
            const [a, b, c, d] = [2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, 3 * t * t - 2 * t ** 3, t ** 3 - t * t];
            line.push([from.x + wide * t, a * from.y + b * wide * slope[i] + c * to.y + d * wide * slope[i + 1]]);
        }
    });
    return line;
}

// upTo: where its tip is. It ends exactly there, between two points of the line: ending on the last whole one made the tip
// stand still and hop, most of all where it slows down
function stroke(g, line, upTo, colour, width, dash = []) {
    g.beginPath();
    g.moveTo(...line[0]);
    for (let i = 1; i < line.length; i++) {
        const [x, y] = line[i];
        if (x < upTo) {
            g.lineTo(x, y);
            continue;
        }
        const [fromX, fromY] = line[i - 1];
        const part = clamp((upTo - fromX) / (x - fromX), 0, 1);
        g.lineTo(mix(fromX, x, part), mix(fromY, y, part));
        break;
    }
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.setLineDash(dash);
    g.stroke();
    g.setLineDash([]);
}

// How the lines draw themselves: a gentle start and a long, soft landing. A dot grows while they reach it, and its figure
// comes out of it a little later, so nothing is suddenly there
export const RUN = 1.7;   // seconds, all of it
const DRAW = 1.3;         // of those, until both lines have arrived
const KNEE = 0.3;         // where speeding up turns into slowing down
const SLOW = 1 / ((1 - KNEE) ** 2 * (1 + KNEE / 2));
const FAST = 1.5 * SLOW * (1 - KNEE) ** 2 / KNEE;
const glide = (t) => (t >= 1 ? 1 : t < KNEE ? FAST * t * t : 1 - SLOW * (1 - t) ** 3);
const whenAt = (part) => (part < FAST * KNEE * KNEE ? Math.sqrt(part / FAST) : 1 - Math.cbrt((1 - part) / SLOW)); // the other way round
const landing = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;

// The two lines. points: [{ x, isNext, show, side, picked, swap, figure (as from newTurn), gpa: y, cgpa: y }], a y is null
// if there is none. clock: seconds since they started
function drawRuns(g, sky, points, { clock, shown, full, size }) {
    const real = points.filter(point => !point.isNext);
    const next = points.find(point => point.isNext);
    const start = points[0].x;
    const end = real.length ? real.at(-1).x : start;
    const span = (next ? mix(end, next.x, next.show) : end) - start;
    const far = start + span * glide(clock / DRAW);
    const seen = points.map(({ x, isNext, show }) => {
        const at = (to) => DRAW * whenAt(span > 0 ? clamp((to - start) / span, 0, 1) : 0);
        const from = at(x - 9);
        const there = isNext ? landing((show - 0.5) * 2) : 1;
        return { dot: landing((clock - from) / Math.max(0.3, at(x) - from)) * there, word: landing((clock - from - 0.12) / 0.4) * there };
    });
    g.lineJoin = 'round';
    ['cgpa', 'gpa'].forEach(kind => {
        const known = real.filter(point => point[kind] !== null).map(point => ({ x: point.x, y: point[kind] }));
        if (!known.length) return;
        g.lineCap = 'round';
        g.globalAlpha = shown;
        if (known.length > 1) {
            const line = through(known);
            stroke(g, line, far, 'rgba(6,14,34,.5)', 6);
            stroke(g, line, far, RUNS[kind], 2.5);
        }
        if (next && next[kind] !== null && far > end) {
            g.globalAlpha = shown * 0.6;
            stroke(g, through([known.at(-1), { x: next.x, y: next[kind] }]), far, RUNS[kind], 2);
        }
        g.lineCap = 'butt';
        points.forEach((point, i) => {
            const { dot } = seen[i];
            if (point[kind] === null || dot < 0.02) return;
            const alpha = shown * Math.min(1, dot * 2);
            const picked = kind === 'gpa' ? point.picked : 0;
            g.globalAlpha = alpha;
            g.beginPath();
            g.arc(point.x, point[kind], (5 + 1.5 * picked) * dot, 0, 7);
            g.fillStyle = '#0a1830';
            g.fill();
            if (kind === 'gpa') {
                // where both meet, one dot in both colours. The semester that's picked is filled
                g.globalAlpha = alpha * (point.cgpa === null ? 0 : clamp(1.5 - Math.abs(point.cgpa - point.gpa) / 3, 0, 1));
                g.fillStyle = RUNS.cgpa;
                g.fill();
                g.globalAlpha = alpha * picked;
                g.fillStyle = RUNS.gpa;
                g.fill();
                g.globalAlpha = alpha;
            }
            g.lineWidth = 2.2 * dot;
            g.strokeStyle = RUNS[kind];
            g.stroke();
        });
    });
    // what the CGPA was: after each semester where there's room, else only the latest
    const latest = points.filter(point => point.cgpa !== null).at(-1);
    points.forEach((point, i) => {
        if (point.cgpa === null) return;
        const isTwice = i === 0 && point.figure.gpa.label.text === point.figure.cgpa.label.text; // the first one's CGPA is its GPA
        const alpha = shown * seen[i].word * point.swap * (isTwice ? 0 : point === latest ? 1 : full);
        if (alpha < 0.01) return;
        const below = Math.max(point.cgpa, point.gpa === null ? 0 : mix(point.gpa, point.cgpa, full)) + 8 + size;
        const rise = 5 * (1 - seen[i].word); // it comes from its dot
        g.font = `600 ${size}px Outfit, system-ui`;
        g.textAlign = 'center';
        g.fillStyle = RUNS.cgpa;
        write(g, sky, point.figure.cgpa, point.x, point.side > 0.5 ? point.cgpa - 12 + rise : below - rise, size, alpha);
    });
    g.globalAlpha = 1;
}

// A figure that turns when it changes. The font and the colour are set
function write(g, sky, state, x, y, size, alpha) {
    turnOf(state, size).forEach(({ label, dy, alpha: part }) => {
        if (part < 0.01) return;
        g.globalAlpha = alpha * part;
        edged(g, sky, label.text, x, y + dy, 1);
        g.fillText(label.text, x, y + dy);
    });
}

// Which line is which, on the street in front of the hills
export function drawKey(g, { x, y, shown, size }) {
    if (shown <= 0.01) return;
    g.globalAlpha = shown;
    g.textAlign = 'left';
    g.font = `500 ${size}px Outfit, system-ui`;
    [['gpa', 'GPA'], ['cgpa', 'CGPA so far']].forEach(([kind, name]) => {
        g.strokeStyle = RUNS[kind];
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(x, y - size * 0.33);
        g.lineTo(x + 18, y - size * 0.33);
        g.stroke();
        g.fillStyle = kind === 'gpa' ? '#f8fafc' : RUNS.cgpa;
        g.fillText(name, x + 25, y);
        x += 25 + g.measureText(name).width + 20;
    });
    g.globalAlpha = 1;
}

// frame: { W, H, ground, height, camera, drift, desktop, lookUp (0..1), run: seconds since the lines started }
// range: Range.now(), semesters as [{ label, value, cgpa }]
// next: { label, cgpa, shown (its height), show (0..1) } for this semester's estimate
// figures: [{ gpa, cgpa }] as from newTurn, for each semester and the estimate
// picked: how much each semester stands out, 0 to 1. Returns where the crests are, for the pointer
export function drawHills(g, sky, frame, range, next, figures, picked = []) {
    const { W, ground, height, drift, desktop, lookUp, run = 0 } = frame;
    const span = desktop ? W * 0.62 : W;
    const semesters = range.now || [];
    const count = semesters.length;
    const extra = next.show;
    const spread = mix(desktop ? 2 : 1.7, desktop ? 1 : 0.94, lookUp);

    // sems: a set of hills. Without any there are the distant ones, which the CGPA page has no use for
    const standing = (sems, own) => {
        const isReal = sems.length > 0;
        const all = isReal ? sems : own > 0.01 ? [] : DISTANT;
        const n = all.length;
        const sizeOf = (value, i) => (isReal || own > 0.01 ? Math.max(range.was ? 0 : range.leasts[i] || 0, sizeIn(range.scale, value)) : sizeIn(PLAIN, value));
        const hills = [...all.map(tallOf), next.shown].map((value, i) => ({
            x: W / 2 + (mix(n ? (i + 0.5) / n : 0.5, (i + 0.5) / (n + 1), own) - 0.5) * span * spread - drift * 0.16 * (1 - lookUp),
            size: sizeOf(value, i) * (i === n ? own : isReal ? 1 : clamp(1 - lookUp * 1.6, 0, 1))
        })).filter((_, i) => i < n || own > 0.01);
        const wide = span * spread * mix(0.36 / Math.max(n, 1), 0.4 / (n + 1), own);
        const firstX = hills.length ? hills[0].x : 0;
        const at = (x) => {
            let sum = 0;
            hills.forEach(peak => {
                const away = (x - peak.x) / wide;
                sum += (peak.size / (1 + Math.pow(Math.abs(away) * 0.74, 1.75))) ** 6;
            });
            const u = (x - firstX) / (W * spread);
            return (sum ** (1 / 6) + 0.011 * Math.sin(u * 61) + 0.008 * Math.sin(u * 97 + 2) + 0.005 * Math.sin(u * 173)) * height;
        };
        return { peaks: hills, width: wide, at, firstX };
    };
    const now = standing(semesters, extra);
    const was = range.was && standing(range.was, 0);
    const { peaks } = now;
    const heightAt = was ? (x) => mix(was.at(x), now.at(x), range.part) : now.at;

    // The points of the skyline belong to the hills and move with them. At fixed places on the screen the crests
    // would flicker as they pass from one to the next
    const stride = W * spread / (desktop ? 600 : 170);
    const ridge = [];
    for (let x = now.firstX - Math.ceil(now.firstX / stride) * stride; x < W + stride; x += stride) ridge.push({ x, y: ground - heightAt(x) });
    const fill = g.createLinearGradient(0, ground - height, 0, ground);
    fill.addColorStop(0, rgba(sky.hillTop));
    fill.addColorStop(0.75, rgba(sky.hillMid));
    fill.addColorStop(1, rgba(sky.hillLow));

    // Each layer follows the ridge itself. Clipping to it instead costs phones a full extra pass.
    const under = (from, to, roofAt) => {
        g.beginPath();
        g.moveTo(ridge[from].x, ground);
        for (let i = from; i <= to; i++) g.lineTo(ridge[i].x, roofAt(ridge[i].y));
    };
    const last = ridge.length - 1;
    under(0, last, y => y);
    g.lineTo(ridge[last].x, ground);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    // the shaded face of each hill
    const shaded = [...(was ? was.peaks.map(peak => ({ ...peak, width: was.width, show: 1 - range.part })) : []), ...peaks.map(peak => ({ ...peak, width: now.width, show: was ? range.part : 1 }))];
    shaded.forEach(({ width, show, ...peak }) => {
        g.globalAlpha = show;
        const crest = ground - heightAt(peak.x);
        const reach = width * 1.09;
        const from = clamp(Math.ceil((peak.x - reach - ridge[0].x) / stride), 0, last);
        const to = clamp(Math.floor((peak.x - ridge[0].x) / stride + 0.001), 0, last);
        if (to <= from) return;
        const shade = g.createLinearGradient(peak.x - reach, 0, peak.x + reach * 0.25, 0);
        shade.addColorStop(0, 'rgba(4,9,24,0)');
        shade.addColorStop(0.72, 'rgba(4,9,24,.5)');
        shade.addColorStop(1, 'rgba(4,9,24,.5)');
        g.fillStyle = shade;
        under(from, to, y => y);
        g.lineTo(peak.x, crest);
        for (let k = 1; k <= 7; k++) {
            const x = peak.x + Math.min(reach, 150) * (0.05 * k * (k % 2 ? 1 : 0.25) - 0.02 * k);
            g.lineTo(x, Math.max(crest + (ground - crest) * k / 7, ground - heightAt(x)));
        }
        g.closePath();
        g.fill();
    });
    g.globalAlpha = 1;
    const mist = g.createLinearGradient(0, ground - height * 0.55, 0, ground);
    mist.addColorStop(0, rgba(sky.haze, 0));
    mist.addColorStop(1, rgba(sky.haze, mix(0.62, 0.85, sky.light[0])));
    g.fillStyle = mist;
    under(0, last, y => Math.max(y, ground - height * 0.55));
    g.lineTo(ridge[last].x, ground);
    g.closePath();
    g.fill();

    // the skyline: solid for what's done, dashed for the estimate
    const cut = extra > 0.05 && peaks.length > count ? (count ? (peaks[count - 1].x + peaks[count].x) / 2 : -9) : W + 9;
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(147,186,255,.42)';
    g.beginPath();
    ridge.forEach(({ x, y }, i) => { if (x <= cut) g[i ? 'lineTo' : 'moveTo'](x, y); });
    g.stroke();
    if (extra > 0.05) {
        g.setLineDash([4, 4]);
        g.lineWidth = 1.6;
        g.strokeStyle = 'rgba(190,212,255,.9)';
        g.beginPath();
        let started = false;
        ridge.forEach(({ x, y }) => {
            if (x <= cut) return;
            g[started ? 'lineTo' : 'moveTo'](x, y);
            started = true;
        });
        g.stroke();
        g.setLineDash([]);
    }

    const named = clamp((lookUp - 0.72) * 4, 0, 1) * (was ? clamp(range.part * 2 - 1, 0, 1) : 1);
    if (named > 0 && peaks.length) {
        const room = span * spread / peaks.length;
        const { figure, small, run: runSize } = sizesOf(room, desktop);
        const { full } = range;
        g.textAlign = 'center';
        g.font = `400 ${small}px Outfit, system-ui`;
        const cramped = g.measureText('Sem 10').width > room - 4;
        const points = peaks.map((peak, i) => {
            const isNext = i === count;
            const source = isNext ? next : semesters[i];
            if (!source || !figures[i]) return null;
            const crest = ground - heightAt(peak.x);
            const cgpa = isNext ? next.run : source.run ?? source.cgpa;
            const stands = Math.max(range.leasts[i] || 0, sizeIn(range.scale, isNext ? next.shown : tallOf(source)));
            const side = range.sides[i] || 0;
            return {
                x: peak.x, crest, label: source.label, isNext, show: isNext ? extra : 1, picked: isNext ? 0 : picked[i] || 0,
                side, swap: Math.abs(side * 2 - 1), // figures fade out on one side of the dot and in on the other
                figure: figures[i],
                gpa: isKnown(source.value) ? crest : null,
                cgpa: isKnown(cgpa) ? crest + (stands - sizeIn(range.scale, cgpa)) * height : null
            };
        }).filter(Boolean);
        if (points.length) drawRuns(g, sky, points, { clock: run, shown: named, full, size: runSize });
        points.forEach(({ x, crest, label, isNext, show, picked: lift, side, swap, cgpa, figure: own }) => {
            // over the summit, and over both lines. Where the CGPA passes above it, below the dot
            const over = Math.min(crest, cgpa === null ? crest : mix(cgpa, crest, full)) - 29;
            const y = side > 0.5 ? crest + 11 + figure * 0.7 : over;
            const alpha = named * show * swap;
            g.fillStyle = isNext ? '#bfdbfe' : '#f8fafc';
            g.font = `600 ${figure * (1 + 0.12 * lift)}px Outfit, system-ui`;
            write(g, sky, own.gpa, x, y, figure, alpha);
            g.globalAlpha = alpha;
            g.font = `400 ${small}px Outfit, system-ui`;
            const day = sky.light[1];
            g.fillStyle = rgba([mix(180, 232, day), mix(194, 240, day), mix(217, 250, day)]);
            const name = cramped ? label.replace('Sem ', '') : label;
            edged(g, sky, name, x, y + 18, 1);
            g.fillText(name, x, y + 18);
        });
        g.globalAlpha = 1;
    }

    nearHill(g, sky, frame);
    return peaks.map(peak => ({ x: peak.x, y: ground - heightAt(peak.x) }));
}
