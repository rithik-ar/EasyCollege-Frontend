// The campus behind every page of the new look, on one canvas. Pages never draw: they describe what
// should be standing (a "view", built in model/view.js) and the scene moves there from wherever it is.
//
// A view:
//   key        which page this is; a new key makes buildings travel with the camera
//   shot       'street' all buildings · 'close' one of them (focus) · 'hills' the semesters
//   frame      { x, y, w, h, radius } the part of the canvas the scene fills, in CSS pixels
//   top        where the page's words end, and   ground   where its content begins (both in canvas pixels)
//   inset      space kept free on the left (the desktop sign-in form)
//   clear      null, or { right, bottom } of something that lies in the sky top left: no roof behind it
//   side       the page's own margin on a desktop, so the campus lines up with the words
//   desktop, minutes (since midnight), calm (less motion), dimmed (0..1, content lies over the scene)
//   lights     are the windows on · busy   data is on its way: a light wanders from window to window
//   buildings  [{ id, name, initials, show, lift 0..1, ghost 0..1|null, tone, asleep, blank, figure, rows, parts }]
//   labels     null, { key, mode: 'figure' } or { key, mode: 'rows', rows: [{ key, title }] }
//   line       { at: lift, label } or null (the 75% line)
//   focus, part, partName     for 'close'
//   open, part, marked        for 'street' on a desktop: the building that shows its parts where it stands, and the
//                             one the page is about. On 'hills', marked is the semester (hill-0, hill-1, ...)
//   semesters (null while unknown), next      for the hills
import { clamp, mix, noise, rgba, Spring } from './motion.js';
import { drawEdge, drawSky, easeSky, skyAt, sunAlong } from './sky.js';
import { BASE, COLUMN, FLOOR, TONES, drawHouse, heightOf, newWindow, widthOf } from './house.js';
import { drawHills, drawKey, edged, hillHeight, planHills, Range, RUN } from './hills.js';
import { drawTried, drawTurning, fitName, nameColour, newTurn, turn } from './labels.js';
import { Opening } from './opening.js';

const CAMERA = 0.7;        // seconds a move takes; buildings share it so nothing drifts apart
const TOGETHER = 1.3;      // how long after a page change buildings keep to the camera's pace
const PLACEHOLDERS = 9;
const SLOW_FRAME = 0.026;  // below about 38 frames a second the scenery is simplified
const PART_COLUMNS = 5;
const PART_FLOORS = 13;    // floors an open building has for all its marks together
const PART_NAMES = 104;    // px beside an open building for the names of its marks
const AWAKE = 3.2;         // seconds of full frame rate after anything changes; the last window is lit by then
const SETTLES = 0.9;       // of them, until whatever changed has all but arrived
const RESTING = 1 / 31;    // after that only clouds and reflections drift, far under a pixel a frame
const STEP_BACK = 300;     // pixels of pulling down that take the camera a full step back
const OVER = 12;           // px above the place everything is pressed towards, for what stands out of it
const GLOW = 74;           // px the light of the pressed campus reaches up into the sky, and
const SHINE = 26;          // down onto the table
const BEHIND = 90;         // px the walls go on below the table that presses on them: the browser moves it, and can be a frame ahead
const SOFT = 0.44;         // seconds a semester's figure takes to turn

const two = (value, none = '') => (value === null || value === undefined ? none : value.toFixed(2));

const newBuilding = (id, order) => ({
    id, order, windows: [], columns: 5, x: 0, y: 0, w: widthOf(5), h: 158,
    vx: 0, vy: 0, vw: 0, vh: 0, tx: 0, ty: 0, tw: widthOf(5), th: 158,
    alpha: 0, alphaTo: 0, dim: 1, dimTo: 1, tone: [...TONES.safe], toneTo: TONES.safe, street: 0,
    ghost: 0, ghostAlpha: 0, ghostTo: 0, door: 0, hover: 0, open: 0, tried: 0, turns: {}, shown: null, data: null
});

// Critically damped step on a plain property, for the many small values buildings have
function follow(object, key, speed, target, response, dt) {
    const w = 6.283 / response;
    const steps = Math.ceil(dt / 0.004);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
        object[speed] += (w * w * (target - object[key]) - 2 * w * object[speed]) * h;
        object[key] += object[speed] * h;
    }
}

// Rounds the frame by taking its corners off afterwards. A round clip would send everything drawn through a mask, which
// takes iPhones three times as long
function cutCorners(g, { x, y, w, h, radius }) {
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    g.beginPath();
    [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]].forEach(([cx, cy, right, down]) => {
        g.moveTo(cx - right, cy - down);
        g.lineTo(cx + right * radius, cy - down);
        g.lineTo(cx + right * radius, cy);
        g.arcTo(cx, cy, cx, cy + down * radius, radius);
        g.lineTo(cx - right, cy + down * radius);
        g.closePath();
    });
    g.fill();
    g.globalCompositeOperation = 'source-over';
}

export class Scene {
    constructor(canvas) {
        this.canvas = canvas;
        this.g = canvas.getContext('2d');
        this.view = null;
        this.buildings = new Map();
        this.size = { width: 0, height: 0, ratio: 1 };
        this.still = false;       // the system asks for reduced motion
        this.slow = false;        // this device can't keep up
        this.time = 0;
        this.clock = 0;
        this.together = 0;
        this.ready = false;
        this.hover = null;

        this.camera = { x: new Spring(0), zoom: new Spring(0), ground: new Spring(0), anchor: new Spring(0), look: new Spring(0), terrace: new Spring(0), hills: new Spring(120) };
        this.frame = Object.fromEntries(['x', 'y', 'w', 'h', 'radius'].map(key => [key, new Spring(0, 0.46)]));
        this.hidden = false;      // something covers it, so it isn't drawn (cover in SceneHost)
        this.over = new Spring(0, 0.5);
        this.next = { show: new Spring(0), shown: 9, run: null, data: null }; // this semester's estimate: how much of it is there, how high, and what it says
        this.written = [];        // the GPA and CGPA at each semester, turning when they change
        this.range = new Range();
        this.run = 0;             // seconds since the two lines through the hills started to draw themselves
        this.picked = [];
        this.peaks = [];          // where each semester's hill stands, for the pointer
        this.slip = new Spring(0); // how far the middle of the street moved with the last page, wearing off
        this.close = 0;
        this.lit = 'transparent'; // behind the name of a course that's being tried out: the page says which colour (SceneHost)
        this.names = 0;
        this.figures = 0;
        this.labelKey = null;
        this.line = { height: 120, streets: [{ alpha: 0, over: null }, { alpha: 0, over: null }] }; // over: the building its label stands above
        this.sun = { x: 0.4, y: 0.5 };
        this.moon = { show: 1, showTo: 1, y: 100 };
        this.marker = { y: 0, h: 0, id: null };
        this.shadow = 0;
        this.wanderer = null;
        this.wanderIn = 0;
        this.plan = { streets: 1, columns: 5, floors: 8 };
        this.pitch = 80;
        this.margin = 24;
        this.sky = null;
        this.pace = { slow: 0, count: 0 };
        this.awake = AWAKE;
        this.rest = 0;
        this.held = null;         // a finger has the camera
        this.opening = null;      // coming from the current look, until the campus stands, or going back to it (opening.js)
        this.table = null;        // { canvas, top, height, layers }: a canvas in the page that carries the names and rows instead of this one (SceneHost)
        this.press = { part: 0, reach: 0, rise: new Spring(0, 0.55) }; // that table slides up and presses the campus flat: how far, and how many pixels that is in all
    }

    resize(width, height, ratio) {
        this.size = { width, height, ratio };
        this.canvas.width = Math.round(width * ratio);
        this.canvas.height = Math.round(height * ratio);
        this.wake();
        if (this.view) {
            this.ready = false;
            this.aim();
        }
    }

    // Starts as this small picture of the campus and grows into the real one. Once the first view is in
    openFrom(picture) {
        if (this.ready) this.opening = new Opening(this, picture);
    }

    // And back: closes into this small picture and stays there
    closeInto(picture) {
        if (!this.ready) return;
        this.opening = new Opening(this, picture, true);
        this.wake();
    }

    // The page's table has been pushed up this far, out of so many pixels
    pressTo(scrolled, reach) {
        this.press.reach = reach;
        this.press.rise.jump(clamp(scrolled / reach, 0, 1));
        this.press.part = this.press.rise.x;
    }

    // Nothing has happened for a moment: only clouds and lights, which can wait while a list scrolls
    get isQuiet() {
        return !this.held && !this.view?.busy && this.clock > this.awake - AWAKE + SETTLES;
    }

    setHover(id) {
        this.hover = id;
        this.wake(1);
    }

    wake(seconds = AWAKE) {
        this.awake = Math.max(this.awake, this.clock + seconds);
    }

    // ---- a finger on the campus: it holds the camera until it lets go ----

    hold() {
        this.held = { x: this.camera.x.x, zoom: this.camera.zoom.x };
    }

    pull(dx, dy) {
        if (!this.held) return;
        this.camera.x.x = this.held.x - dx / Math.exp(this.held.zoom);
        this.camera.zoom.x = this.held.zoom - clamp(dy / STEP_BACK, 0, 1) * 0.6;
    }

    // speeds in pixels a second: the camera carries on from the finger
    letGo(vx, vy) {
        if (!this.held) return;
        this.camera.x.v = -vx / Math.exp(this.camera.zoom.x);
        this.camera.zoom.v = -Math.max(0, vy) / STEP_BACK * 0.6;
        this.held = null;
        this.wake();
    }

    // ---- taking in a new view ----

    setView(view) {
        const before = this.view;
        this.view = view;
        this.wake();
        if (!before || before.key !== view.key) this.together = this.clock + TOGETHER;
        this.syncBuildings(before);
        this.range.set(view.semesters);
        if (!before) this.range.step(0, true);
        this.aim();
        const litNow = view.lights && !view.busy;
        const litBefore = before && before.lights && !before.busy;
        if (litNow && !litBefore) this.lightUp(before && !before.lights ? 1.3 : 1);
        if (!view.lights && before?.lights) this.lightsOut();
        if (!view.busy) this.wanderer = null;
    }

    syncBuildings(before) {
        const { buildings } = this.view;
        // Nobody's campus. After logging out that is the one that stands there: nothing grows or shrinks, it only goes dark
        const left = buildings.length ? [] : this.cast();
        left.forEach((b, i) => {
            this.buildings.delete(b.id);
            b.id = `empty-${i}`;
        });
        left.forEach(b => this.buildings.set(b.id, b));
        const wanted = buildings.length ? buildings
            : left.length ? left.map(({ id, data }) => ({ id, name: '', show: true, lift: data.lift, tone: data.tone, asleep: data.asleep }))
                : Array.from({ length: PLACEHOLDERS }, (_, i) => ({ id: `empty-${i}`, name: '', show: true, lift: (10 + noise(i * 7 + 3) * 30) / 40, tone: 'safe' }));

        // The dark campus becomes yours: the first real courses take over the empty buildings where they stand
        const empty = [...this.buildings.values()].filter(b => String(b.id).startsWith('empty-'));
        if (empty.length && buildings.length) {
            const fresh = wanted.filter(item => !this.buildings.has(item.id));
            empty.forEach((b, i) => {
                this.buildings.delete(b.id);
                if (fresh[i]) this.buildings.set(fresh[i].id, Object.assign(b, { id: fresh[i].id }));
            });
        }
        const ids = new Set(wanted.map(item => item.id));
        [...this.buildings.values()].forEach(b => {
            if (ids.has(b.id)) return;
            b.gone = true;
            b.alphaTo = 0;
            if (!before) this.buildings.delete(b.id);
        });
        wanted.forEach((item, order) => {
            if (!this.buildings.has(item.id)) this.buildings.set(item.id, newBuilding(item.id, order));
            const b = this.buildings.get(item.id);
            b.gone = false;
            b.order = order;
            b.data = item;
        });
    }

    standing() {
        return [...this.buildings.values()].filter(b => !b.gone).sort((a, b) => a.order - b.order);
    }

    cast() {
        return this.standing().filter(b => b.data.show);
    }

    // sizes that depend on how much room the page gives the scene
    get roomy() {
        return this.view.desktop && !this.view.frame.radius;
    }

    sizes() {
        const { labels, frame } = this.view;
        const desktop = this.roomy;
        const narrow = frame.w < 350;
        const short = frame.h < 680;
        const name = desktop ? 16 : narrow ? 11 : 12.5;
        const figure = desktop ? 20 : narrow ? 13.5 : 15;
        const rowTitle = short ? 11.5 : 12.5;
        const rowFigure = short ? 14.5 : 16;
        const drop = short ? 1.5 : 3; // air between a label and its own figures, still less than to the ones above
        const rowHeight = rowTitle + rowFigure + (short ? 7 : 11);
        const pairGap = short ? 8 : 12; // between two pairs of rows
        const lead = short ? 8 : 9;     // from the line above a pair to its label: nearly what's left below the pair
        let space = 14;
        if (labels?.mode === 'figure') space = desktop ? 72 : name * 2.2 + (short ? 28 : 35);
        if (labels?.mode === 'rows') space = 10 + name * 2.2 + labels.rows.length * rowHeight + labels.rows.filter(row => row.starts).length * pairGap - 2;
        return { name, figure, rowTitle, rowFigure, rowHeight, drop, pairGap, lead, space, gapAbove: labels ? (desktop ? 14 : 10) : 14 };
    }

    // ---- deciding where everything goes ----

    aim() {
        const { view, camera } = this;
        const { desktop, shot, inset = 0 } = view;
        const W = view.frame.w;
        const H = view.frame.h;
        if (!W || !H) return;
        const top = view.top - view.frame.y;
        const ground = view.ground - view.frame.y;
        const carded = view.frame.radius > 0;
        const roomy = this.roomy;
        Object.keys(this.frame).forEach(key => { this.frame[key].to = view.frame[key] || 0; });
        this.margin = desktop && !carded ? view.side : W < 350 ? 20 : 24;

        const standing = this.standing();
        const cast = this.cast();
        const sizes = this.sizes();

        this.over.to = view.dimmed || 0;
        this.over.response = view.dimmed ? 0.5 : 0.34;

        if (shot === 'street' && cast.length) this.plan = this.planStreets(cast.length, W - inset, ground - top - sizes.gapAbove - (roomy ? 26 : 6), sizes);
        if (shot === 'street' && view.clear) this.plan.floors = this.floorsUnder(view.clear, cast, ground - sizes.space);
        const { columns, floors } = shot === 'close' ? { columns: PART_COLUMNS, floors: 8 } : this.plan;
        this.floors = floors;
        standing.forEach(b => this.shape(b, columns, floors));
        standing.forEach(b => { b.dimTo = b.data.asleep ? 0.2 : 1; b.alphaTo = 0; });

        let zoom = 0.5;
        let terrace = 0;
        let skyRoom = Infinity;
        camera.anchor.to = W / 2;

        if (shot === 'close') {
            // the same street, walked up to one building; its neighbours stay, dimmed
            const focus = this.buildings.get(view.focus) || cast[0];
            const at = cast.indexOf(focus);
            const reach = desktop && !carded ? 5 : 2;
            camera.ground.to = ground - (desktop && !carded ? 36 : 24);
            const tallest = carded ? Math.max(focus?.th || 0, focus?.ghostTo ? focus.ghost : 0, heightOf(0.7, floors)) : Math.max(...cast.map(b => b.th)); // of all of them, so walking along never zooms
            zoom = clamp((camera.ground.to - top - (desktop ? 26 : 14)) / (tallest + 16), 0.2, W * (carded ? 0.42 : desktop ? 0.13 : 0.32) / focus.tw);
            this.lineUp(cast, 14, 0);
            cast.forEach((b, i) => {
                b.dimTo = b === focus ? 1 : 0.3;
                b.alphaTo = Math.abs(i - at) <= reach ? 1 : 0;
                b.tx += Math.sign(i - at) * (carded ? 34 : desktop ? 120 : 86) / zoom;
            });
            camera.x.to = focus.tx + focus.tw / 2;
            camera.look.to = 0.15;
        } else if (shot === 'hills') {
            camera.ground.to = ground - 30;
            if (cast.length) {
                const width = this.lineUp(cast, 16, 0);
                const tallest = Math.max(...cast.map(b => b.th));
                zoom = Math.min(W * (desktop ? 0.5 : 0.8) / width, (camera.ground.to - top) * 0.2 / tallest, 0.9); // low, the hills are what it's about
                camera.x.to = width / 2;
            }
            camera.look.to = 1;
        } else {
            camera.ground.to = ground - sizes.space;
            // with rows, on a whole pixel that stays one at 2.5 canvas pixels each: from there on the page may carry it (openTable)
            if (view.labels?.mode === 'rows') camera.ground.to = Math.floor(camera.ground.to / 2) * 2;
            camera.look.to = view.look ?? 0.3;
            camera.anchor.to = inset + (W - inset) / 2;
            if (cast.length) {
                const { streets } = this.plan;
                const perStreet = Math.ceil(cast.length / streets);
                const wide = widthOf(columns);
                const opened = streets === 1 ? cast.find(b => b.id === view.open) : null;
                const side = opened ? PART_NAMES : 0; // room for the names of its parts, beside it
                const across = W - inset - 2 * this.margin - side;
                const full = Math.max(heightOf(1, floors), opened ? opened.th : 0);
                const share = across / perStreet;
                const high = camera.ground.to - top - (roomy ? 26 : 6) - sizes.gapAbove - (streets - 1) * (sizes.space + sizes.gapAbove);
                zoom = Math.min((share - (share > 60 ? 14 : share < 30 ? 3.5 : 5)) / wide, high / ((full + 20) * streets), (roomy ? 156 : 106) / wide);
                zoom = Math.max(0.05, zoom);
                const gap = perStreet > 1 ? clamp((across / zoom - (roomy ? 0 : 8) - perStreet * wide) / (perStreet - 1), 3 / zoom, (roomy ? 80 : 34) / zoom) : 0;
                const length = perStreet * wide + (perStreet - 1) * gap;
                // the last street stands in front; a longer list puts earlier courses on a street behind
                const behind = streets > 1 ? cast.length - perStreet : 0;
                const rows = streets > 1 ? [cast.slice(behind), cast.slice(0, behind)] : [cast];
                let up = 0;
                rows.forEach((row, k) => {
                    const own = row.length * wide + (row.length - 1) * gap;
                    this.lineUp(row, gap, (length - own) / 2);
                    row.forEach(b => { b.ty = -up; b.street = k; });
                    if (k) terrace = up;
                    up += full + 20 + (sizes.space + sizes.gapAbove) / zoom;
                });
                if (opened) {
                    // it stands in the middle of its own place, and the ones after it make room for the names
                    const spare = Math.max(0, wide - opened.tw);
                    const after = spare + side / zoom;
                    const at = cast.indexOf(opened);
                    cast.forEach((b, i) => {
                        if (i > at) b.tx += after;
                        if (b !== opened) b.dimTo = 0.7;
                    });
                    opened.tx += spare / 2;
                    camera.x.to = (length + side / zoom + Math.max(0, opened.tw - wide)) / 2;
                } else camera.x.to = length / 2 + (roomy ? 0 : 2);
                this.pitch = (wide + gap) * zoom;
                skyRoom = camera.ground.to - (up * zoom - sizes.space - sizes.gapAbove);
            }
        }

        camera.terrace.to = terrace;
        camera.zoom.to = Math.log(Math.max(0.05, zoom));
        // The hills shift a little when a finger pulls the camera off the middle. Another page has another middle, but
        // that is no pull: without this they would hop aside and drift back
        this.slip.x += camera.x.to - (this.centre ?? camera.x.to);
        this.centre = camera.x.to;
        camera.hills.to = hillHeight({ H, ground: camera.ground.to, top, desktop, look: camera.look.to, isShot: shot === 'hills' });
        this.next.show.to = shot === 'hills' && view.next ? 1 : 0;
        const left = (b) => (b.tx - camera.x.to) * zoom + camera.anchor.to;
        this.range.aim(planHills(view.semesters, view.next, {
            W, H, height: camera.hills.to, camera: camera.x.to, desktop, isShot: shot === 'hills',
            roofAt: (from, to) => Math.max(0, ...cast.filter(b => left(b) < to && left(b) + b.tw * zoom > from).map(b => (b.th + 14) * zoom))
        }));

        const free = (skyRoom === Infinity ? camera.ground.to - (shot === 'hills' ? 0 : 60) : skyRoom) - top;
        this.moon.showTo = shot === 'close' || view.dimmed || (!desktop && shot === 'hills') ? 0 : free > (desktop ? 90 : 54) ? 1 : 0;
        if (this.moon.showTo) this.moon.y = desktop ? top + Math.min(70, free * 0.4) : top + clamp(free * 0.42, 24, 60);

        if (!this.ready) this.settle();
    }

    // Everything in place at once: the first picture, or after the window changed size
    settle() {
        this.ready = true;
        [...Object.values(this.camera), ...Object.values(this.frame), this.next.show, this.over, this.slip].forEach(spring => spring.jump());
        this.buildings.forEach(b => {
            Object.assign(b, { x: b.tx, y: b.ty, w: b.tw, h: b.th, vx: 0, vy: 0, vw: 0, vh: 0, alpha: b.alphaTo });
        });
    }

    // Streets and window columns are found, not fixed: as many as draw the largest windows in this room
    planStreets(count, width, height, sizes) {
        const desktop = this.roomy;
        const across = width - 2 * this.margin;
        // a second street only helps if both have the height for real buildings
        const tall = !desktop || (height - 2 * sizes.space - sizes.gapAbove) / 2 >= 80;
        const streets = count > 1 && tall && across / count < (desktop ? 66 : 20) ? 2 : 1;
        const pitch = Math.min(across / Math.ceil(count / streets), desktop ? 170 : 120);
        const wide = pitch - (pitch > 60 ? 14 : pitch < 30 ? 3.5 : 5);
        const each = (height - streets * sizes.space - (streets - 1) * sizes.gapAbove) / streets;
        const columns = clamp(Math.round((wide / (desktop ? 1 : 0.6) - COLUMN) / COLUMN), 2, 8);
        const zoom = wide / widthOf(columns);
        const floors = clamp(Math.floor((each / zoom - BASE - 20) / FLOOR), 3, desktop && !this.view.open ? 9 : 15);
        return { streets, columns, floors };
    }

    // Fewer floors for everyone, if one of the first buildings would stand behind what lies in the sky there. Their width stays
    floorsUnder({ right, bottom }, cast, ground) {
        const { streets, columns, floors } = this.plan;
        if (streets > 1) return floors;
        const pitch = (this.view.frame.w - 2 * this.margin) / cast.length;
        const zoom = (pitch - (pitch < 30 ? 3.5 : 5)) / widthOf(columns);
        const first = cast.filter((_, i) => this.margin + i * pitch < right);
        const fits = (count) => first.every(b => (heightOf(b.data.lift ?? 0.55, count) + 12) * zoom <= ground - bottom);
        let count = floors;
        while (count > 3 && !fits(count)) count--;
        return count;
    }

    lineUp(row, gap, from) {
        let x = from;
        row.forEach(b => {
            b.tx = x;
            b.ty = 0;
            b.street = 0;
            b.alphaTo = 1;
            x += b.tw + gap;
        });
        return x - gap;
    }

    // A building's height and which of its windows exist and are lit
    shape(b, usual, floors) {
        const { data } = b;
        const slots = [];
        const isOpen = this.view.open === b.id && Boolean(data.parts);
        const columns = isOpen ? Math.max(PART_COLUMNS, usual) : usual;
        b.columns = columns;
        b.tw = widthOf(columns);
        b.toneTo = TONES[data.tone] || TONES.safe;
        b.bands = null;
        if (isOpen) {
            // in the street: whole floors for every mark, more of them for what counts more, the last one at the bottom
            const all = data.parts.reduce((sum, part) => sum + part.windows, 0);
            b.bands = data.parts.map(part => Math.max(1, Math.round(part.windows / all * PART_FLOORS)));
            for (let j = data.parts.length - 1; j >= 0; j--) {
                const part = data.parts[j];
                const windows = b.bands[j] * columns;
                for (let k = 0; k < windows; k++) slots.push({ lit: clamp(part.lit * windows - k, 0, 1), dash: part.dashed, part: j });
            }
            b.th = slots.length / columns * FLOOR + BASE;
            b.ghostTo = 0;
        } else if (this.view.shot === 'close' && data.parts) {
            // one band of floors per mark, the last one at the bottom
            for (let j = data.parts.length - 1; j >= 0; j--) {
                const part = data.parts[j];
                for (let k = 0; k < part.windows; k++) slots.push({ lit: clamp(part.lit * part.windows - k, 0, 1), dash: part.dashed, part: j });
                while (slots.length % columns) slots.push(null);
            }
            b.th = Math.max(1, slots.length / columns) * FLOOR + BASE;
            b.ghostTo = 0;
        } else {
            b.th = heightOf(data.lift ?? 0.55, floors);
            for (let k = 0; k < columns * floors; k++) {
                const inside = 46 + Math.floor(k / columns) * FLOOR + 14 <= b.th;
                slots.push(inside ? { lit: data.blank || noise(k * 5 + b.order * 31) < 0.12 ? 0 : 1 } : null);
            }
            b.ghostTo = data.ghost === null || data.ghost === undefined || this.view.shot === 'hills' ? 0 : 1; // there it's about the semesters
            if (b.ghostTo) b.ghost = heightOf(data.ghost, floors);
        }
        const count = Math.max(slots.length, b.windows.length);
        for (let k = 0; k < count; k++) {
            if (!b.windows[k]) b.windows[k] = newWindow(k + b.order * 50);
            const win = b.windows[k];
            const slot = slots[k];
            if (!slot) {
                win.on = 0;
                continue;
            }
            win.tx = 10 + (k % columns) * COLUMN;
            win.ty = -46 - Math.floor(k / columns) * FLOOR;
            if (win.alpha < 0.02) {
                win.x = win.tx;
                win.y = win.ty;
            }
            win.on = 1;
            win.lit = slot.lit > 0 ? 1 : 0;
            if (slot.lit > 0) win.halfTo = (1 - slot.lit) * 2;
            win.dashTo = slot.dash ? 1 : 0;
            win.part = slot.part;
        }
    }

    // Lights come on from the middle outwards
    lightUp(slow = 1) {
        const from = this.camera.x.to;
        this.buildings.forEach(b => b.windows.forEach((win, k) => {
            const away = b.alphaTo ? Math.min(420, Math.abs(b.tx + win.tx - from)) : 0;
            win.at = this.clock + 0.12 + away * 0.0034 * slow + noise(k * 3 + b.order * 17) * 0.55;
        }));
    }

    // and go off along the street, one end to the other
    lightsOut() {
        const across = Math.max(1, this.camera.x.to * 2);
        this.buildings.forEach(b => b.windows.forEach((win, k) => {
            win.off = this.clock + 0.2 + (1 - (b.tx + win.tx) / across) * 0.7 + noise(k + b.order) * 0.16;
        }));
    }

    // ---- every frame ----

    tick(dt) {
        if (!this.view || !this.ready || !this.size.width) return;
        if (this.hidden && this.sky) {
            this.time += dt;
            this.clock += dt;
            return;
        }
        // Standing still, a full-screen repaint every frame would cost scrolling its smoothness
        const resting = this.clock > this.awake && !this.held && !this.view.busy;
        if (resting) {
            if (this.calm) return;
            this.rest += dt;
            if (this.rest < RESTING) return;
            dt = this.rest;
        } else {
            this.watchPace(dt);
        }
        this.rest = 0;
        this.clock += dt;
        this.time += dt;
        this.move(dt);
        this.draw();
    }

    // A device that can't keep up gets a simpler scene, never a stuttering one
    watchPace(dt) {
        if (this.slow || this.clock < 2) return;
        this.pace.count += 1;
        if (dt > SLOW_FRAME) this.pace.slow += 1;
        if (this.pace.count >= 120) {
            if (this.pace.slow > 60) this.slow = true;
            this.pace = { slow: 0, count: 0 };
        }
    }

    get calm() {
        return this.slow || this.still || Boolean(this.view.calm);
    }

    move(dt) {
        const { view, still } = this;
        const ease = (speed) => (still ? 1 : Math.min(1, dt * speed));
        const { opening } = this;
        const springs = [...(opening ? [] : [...Object.values(this.camera), ...Object.values(this.frame)]), this.next.show, this.over, this.slip];
        opening?.step(dt);
        springs.forEach(spring => {
            if (this.held && (spring === this.camera.x || spring === this.camera.zoom)) return;
            spring.step(dt, still);
        });
        this.shadow += ((view.labels ? 1 : 0) - this.shadow) * ease(11);
        const { press } = this;
        if (!this.table?.layers && press.part) {
            // let go: it stands up again
            press.rise.to = 0;
            press.rise.step(dt, still);
            if (press.rise.x < 0.002) press.rise.jump(0);
            press.part = press.rise.x;
            this.wake(0.1);
        }

        const target = skyAt(view.minutes);
        if (!this.sky) this.sky = target;
        else easeSky(this.sky, target, ease(3));
        this.sun.x += (sunAlong(view.minutes, view.desktop) - this.sun.x) * ease(3);
        const lift = view.shot === 'hills' ? ((view.semesters?.length || 0) > 3 ? 0.2 : 0.55) : 1;
        this.sun.y += (lift * this.sky.light[2] - this.sun.y) * ease(3);
        this.moon.show += (this.moon.showTo - this.moon.show) * ease(6);

        this.range.step(dt, still);
        // it's drawn once they stand, and starts over the next time
        if (view.shot !== 'hills') this.run = this.camera.look.x > 0.75 ? this.run : 0;
        else if (this.camera.look.x > 0.85 && this.range.t > 0.7) this.run = still ? RUN : Math.min(RUN, this.run + dt);
        // how much each semester stands out: the picked one, and the one under the pointer
        for (let i = 0; i < (view.semesters?.length || 0); i++) {
            const id = `hill-${i}`;
            const to = view.marked === id ? 1 : this.hover === id ? 0.6 : 0;
            this.picked[i] = (this.picked[i] || 0) + (to - (this.picked[i] || 0)) * ease(10);
        }
        if (view.busy) this.wander(dt);
        this.close += ((view.shot === 'close' && view.part !== undefined ? 1 : 0) - this.close) * ease(9);
        const pace = this.clock < this.together ? CAMERA : 0.42;
        this.buildings.forEach(b => {
            this.moveBuilding(b, dt, ease, pace);
            if (b.gone && b.alpha < 0.01) this.buildings.delete(b.id);
        });
        this.moveLabels(dt, ease);

        const line = view.line && view.lights && !view.busy && (!opening || (opening.isNearly && !opening.isBack));
        if (view.line) this.line.height += (heightOf(view.line.at, this.floors) - this.line.height) * ease(8);
        this.line.streets.forEach((own, street) => {
            const over = line ? this.openSky(street) : own.over;
            if (own.alpha === 0) own.over = over;
            // somewhere else now: it goes, and comes back there
            own.alpha = clamp(own.alpha + (line && over && own.over === over ? dt * 3 : -dt * 7), 0, 1);
        });
        const { next } = this;
        if (view.next) next.data = view.next; // it still says so while it leaves
        if (next.data && next.data.value !== null) next.shown += (next.data.value - next.shown) * ease(8);
        if (next.data) next.run = next.data.cgpa === null ? null : next.run === null ? next.data.cgpa : next.run + (next.data.cgpa - next.run) * ease(8);
        const said = [...(view.semesters || []).map(sem => ({ gpa: two(sem.value, '–'), cgpa: two(sem.cgpa) })), ...(next.data ? [{ gpa: two(next.data.value, '?'), cgpa: two(next.data.cgpa) }] : [])];
        this.written = said.map(({ gpa, cgpa }, i) => {
            const own = this.written[i] || { gpa: newTurn({ text: gpa }), cgpa: newTurn({ text: cgpa }) };
            turn(own.gpa, { text: gpa }, this.clock, dt, still, SOFT);
            turn(own.cgpa, { text: cgpa }, this.clock, dt, still, SOFT);
            return own;
        });
    }

    moveBuilding(b, dt, ease, pace) {
        const { view, still, opening } = this;
        const isOpening = Boolean(opening?.places.has(b));
        if (isOpening) {
            // opening.js has already put it in its place
        } else if (b.alpha < 0.03 || still) {
            Object.assign(b, { x: b.tx, y: b.ty, w: b.tw, h: b.th, vx: 0, vy: 0, vw: 0, vh: 0 });
        } else {
            follow(b, 'x', 'vx', b.tx, CAMERA, dt);
            follow(b, 'y', 'vy', b.ty, CAMERA, dt);
            follow(b, 'w', 'vw', b.tw, pace, dt);
            follow(b, 'h', 'vh', b.th, pace, dt);
        }
        if (!isOpening) b.alpha += (b.alphaTo - b.alpha) * ease(b.alphaTo ? 8 : 11);
        // everything is lit on the way in; which courses are on today shows once they stand
        if (!isOpening || opening.part > 0.8) b.dim += (b.dimTo - b.dim) * ease(6);
        b.ghostAlpha += (b.ghostTo - b.ghostAlpha) * ease(9);
        b.tried += ((b.data?.tried ? 1 : 0) - b.tried) * ease(12);
        b.hover += ((this.hover === b.id || view.marked === b.id ? 1 : 0) - b.hover) * ease(12);
        b.open += ((view.open === b.id ? 1 : 0) - b.open) * ease(view.open === b.id ? 6 : 14);
        for (let i = 0; i < 3; i++) b.tone[i] += (b.toneTo[i] - b.tone[i]) * ease(5);

        let brightest = 0;
        b.windows.forEach(win => {
            // a window that has to move goes dark, and comes back in its new place: they never slide
            const moving = Math.abs(win.tx - win.x) + Math.abs(win.ty - win.y) > 1;
            win.alpha += ((moving ? 0 : win.on) - win.alpha) * ease(moving ? 24 : win.on ? 10 : 16);
            if ((moving && win.alpha < 0.08) || still) {
                win.x = win.tx;
                win.y = win.ty;
            }
            win.half += (win.halfTo - win.half) * ease(12);
            win.dash += (win.dashTo - win.dash) * ease(9);
            const wandering = win === this.wanderer;
            const lit = view.lights ? this.clock > win.at : this.clock < (win.off || 0);
            const to = wandering ? 1 : win.lit && lit ? (view.busy ? 0.16 : 1) : 0;
            win.light += (to - win.light) * ease(wandering ? 12 : to < win.light ? 6 : 9);
            brightest = Math.max(brightest, win.light);
        });
        const home = view.lights && !view.busy && brightest > 0.4;
        b.door += ((home ? 1 : 0.15) - b.door) * ease(5);
    }

    wander(dt) {
        this.wanderIn -= dt;
        if (this.wanderIn > 0) return;
        this.wanderIn = 0.34;
        const houses = [...this.buildings.values()].filter(b => b.alpha > 0.5);
        const house = houses[Math.floor(Math.random() * houses.length)];
        const windows = house ? house.windows.filter(win => win.on) : [];
        this.wanderer = windows[Math.floor(Math.random() * windows.length)] || null;
    }

    moveLabels(dt, ease) {
        const labels = this.opening?.isBack ? null : this.view.labels;
        // names wait until the buildings they belong to have all but stopped
        const { ground, zoom, x } = this.camera;
        const arrived = this.names > 0 || ((!this.opening || this.opening.isNearly) && Math.abs(ground.x - ground.to) < 12 && Math.abs(zoom.x - zoom.to) < 0.06
            && Math.abs(x.x - x.to) * Math.exp(zoom.x) < 14);
        this.names = clamp(this.names + (labels ? (arrived ? dt * 4 : 0) : -dt * 7), 0, 1);
        // figures of one kind leave before those of another arrive, so 81% never turns into a mark
        const same = labels && this.labelKey === labels.key;
        // a refresh only dims them: the last numbers are still the best there are
        const wanted = same && this.view.lights ? (this.view.busy ? 0.4 : 1) : 0;
        this.figures = wanted > this.figures ? Math.min(wanted, this.figures + dt * 5) : Math.max(wanted, this.figures - dt * 9);
        if (!same && this.figures <= 0 && labels) {
            this.labelKey = labels.key;
            this.buildings.forEach(b => { b.turns = {}; });
        }
        this.buildings.forEach(b => {
            if (labels && this.labelKey === labels.key) b.shown = { figure: b.data.figure, rows: b.data.rows, mode: labels.mode, titles: labels.rows };
            const all = b.shown ? { figure: b.shown.figure, ...b.shown.rows } : {};
            Object.entries(all).forEach(([key, label]) => {
                if (!label) return;
                b.turns[key] ??= newTurn(label);
                turn(b.turns[key], label, this.clock, dt, this.still);
            });
        });
        this.easeHover = ease;
    }

    draw() {
        const { g, view, size, sky, camera, opening } = this;
        const part = opening ? opening.part : 1;
        const box = { x: this.frame.x.x, y: this.frame.y.x, w: this.frame.w.x, h: this.frame.h.x, radius: this.frame.radius.x };
        const covers = box.x < 0.5 && box.y < 0.5 && box.w > size.width - 0.5 && box.h > size.height - 0.5;
        g.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
        if (!covers) g.clearRect(0, 0, size.width, size.height);
        g.save();
        if (!covers) {
            g.beginPath();
            g.rect(box.x, box.y, box.w, box.h);
            g.clip();
        }
        g.translate(box.x, box.y);

        const W = box.w;
        const H = box.h;
        const top = (view.top - view.frame.y) * part;
        const zoom = Math.exp(camera.zoom.x);
        const flat = camera.ground.x; // where the ground is, and where the table has pushed it
        const layers = this.table?.layers; // while the page scrolls the browser presses these, and nothing is drawn
        const press = layers ? 0 : this.press.part;
        const tall = 1 - press;
        const ground = flat - press * this.press.reach;
        const cx = camera.x.x;
        const anchor = camera.anchor.x;
        const toScreen = (x) => (x - cx) * zoom + anchor;
        const calm = this.calm;
        const base = { W, H, ground: flat, top, camera: cx, time: this.time, still: this.still, calm, desktop: view.desktop, short: view.frame.h < 680 };

        const all = [...this.buildings.values()].sort((a, b) => a.y - b.y || a.order - b.order);
        const visible = all.filter(b => b.alpha > 0.02 && toScreen(b.x) < W + 30 && toScreen(b.x + b.w) > -40);
        const isFar = (b) => b.street > 0 && b.y < -30;
        const place = (b, mirrored, g) => {
            g.save();
            g.translate(b.x - cx, mirrored ? 0 : b.y);
            drawHouse(g, b, sky, { zoom, time: this.time, mirrored, open: b.id === view.focus ? this.close : view.part === undefined ? 0 : b.open, part: view.part, others: view.open ? 0.8 : 0.5 });
            g.restore();
        };
        const pavement = (at) => {
            this.drawPavement(g, W, H, at, calm, () => {
                g.translate(anchor, at);
                g.scale(zoom, -zoom * 0.62 * Math.max(0.02, tall));
                visible.filter(b => !isFar(b) && b.y > -30).forEach(b => place(b, true, g));
            });
            g.fillStyle = '#24334f';
            g.fillRect(0, at, W, 1);
        };

        g.globalAlpha = 1;
        // either here or in the page, never in both: where the two come apart, everything would be there twice. The page takes
        // what's drawn so far along, so its part comes first and the campus is drawn over what is left of it here
        const labels = this.table ? (pavement(flat), this.openTable(box)) : g;

        drawSky(g, sky, base, this.sun, this.moon);
        opening?.drawStrip(g, W, H, false);
        const { reach } = this.press;
        const c = layers ? this.openLayer(layers.stand, flat - reach - OVER, reach + OVER + BEHIND, box) : g; // where the campus is drawn
        c.save();
        if (press) {
            c.translate(0, ground - flat * tall);
            c.scale(1, Math.max(0.001, tall));
        }
        const next = { label: '', value: null, ...this.next.data, run: this.next.run, shown: this.next.shown, show: clamp(this.next.show.x, 0, 1) };
        if (!opening?.isBack || opening.part > 0.12) this.peaks = drawHills(c, sky, { W, H, ground: flat, height: camera.hills.x, camera: cx, drift: cx - (this.centre || 0) + this.slip.x, desktop: view.desktop, lookUp: clamp(camera.look.x, 0, 1.05), run: this.run }, this.range.now(), next, this.written, this.picked);

        const stand = (b) => {
            c.save();
            c.translate(anchor, flat);
            c.scale(zoom, zoom);
            place(b, false, c);
            c.restore();
        };

        // the street behind, on its own terrace
        const signs = [];
        const terrace = camera.terrace.x;
        if (terrace > 1) {
            const y = flat - terrace * zoom;
            this.drawLine(c, W, flat, terrace, zoom, toScreen, signs, 1);
            visible.filter(isFar).forEach(stand);
            c.globalAlpha = clamp(terrace / 60, 0, 1);
            const earth = c.createLinearGradient(0, y, 0, flat);
            earth.addColorStop(0, '#070d1a');
            earth.addColorStop(1, '#0c1730');
            c.fillStyle = earth;
            c.fillRect(0, y, W, flat - y);
            c.fillStyle = '#24334f';
            c.fillRect(0, y, W, 1);
            c.globalAlpha = 1;
        }

        if (!press && !this.table) pavement(flat); // the line at 75% and the buildings stand in front of it
        opening?.drawStrip(g, W, H, false);
        this.drawLine(c, W, flat, 0, zoom, toScreen, signs, 0);
        visible.filter(b => !isFar(b)).forEach(stand);
        opening?.drawStrip(g, W, H, true);
        if (layers) {
            // behind the table: the hills and the walls go on, whatever it uncovers before the next picture
            c.fillStyle = rgba(sky.hillLow);
            c.fillRect(0, flat, W, BEHIND);
            c.fillStyle = rgba(sky.wallLow);
            visible.filter(b => !isFar(b)).forEach(b => c.fillRect(toScreen(b.x), flat, b.w * zoom, BEHIND));
        }
        c.restore();
        if (press) {
            pavement(ground);
            this.drawGlow(g, visible, ground, toScreen, press, true);
        }
        if (layers) {
            this.drawSigns(this.openLayer(layers.sign, flat - reach - OVER, reach + OVER, box), signs, flat, zoom, toScreen, visible);
            layers.sign.style.setProperty('--by', `${signs.length ? signs[0][1] - flat : 0}px`); // it stays on its line: the higher, the less it moves
            const look = `${visible.map(b => [...b.tone, b.alpha * 50, toScreen(b.x)].map(Math.round)).join()} ${view.lights} ${Math.round(sky.horizon[0])} ${flat} ${W}`;
            if (layers.look !== look) {
                layers.look = look;
                this.drawGlow(this.openLayer(layers.glow, flat - GLOW, GLOW, box), visible, flat, toScreen, 1, true);
                this.drawGlow(this.openLayer(layers.shine, flat, SHINE, box, flat), visible, flat, toScreen, 1, false);
            }
        } else this.drawSigns(g, signs.map(([x, y, ...rest]) => [x, ground - (flat - y) * tall, ...rest]), ground, zoom * tall, toScreen, visible);

        // the page's own table stays as it is, wherever it has been scrolled to
        if (this.names > 0) this.drawLabels(labels, W, this.table ? flat : ground, zoom, toScreen);
        // once there are two semesters to connect
        if (this.run > 0 && this.peaks.length > 1) {
            const shown = clamp((camera.look.x - 0.72) * 4, 0, 1) * clamp(this.run * 2.5, 0, 1);
            drawKey(g, { x: this.margin, y: ground + (view.desktop ? 22 : 20), shown, size: view.desktop ? 15 : 13.5 });
        }
        if (this.close > 0.02 && view.partName) this.drawMarker(g, ground, zoom, toScreen);
        visible.forEach(b => { if (b.open > 0.02) this.drawParts(g, b, ground, zoom, toScreen); });

        const over = clamp(this.over.x, 0, 1);
        if (over > 0.004) {
            const veil = g.createLinearGradient(0, 0, 0, top + 30);
            veil.addColorStop(0, `rgba(0,0,0,${0.55 * over})`);
            veil.addColorStop(1, `rgba(0,0,0,${over})`);
            g.fillStyle = veil;
            g.fillRect(0, 0, W, H);
        }
        if (!view.desktop) drawEdge(g, sky, { w: W }, part);
        g.restore();
        if (!covers && box.radius > 0.5) cutCorners(g, box);
        opening?.drawAround(g, size, box);
    }

    // The canvas in the page lies exactly over this part of the campus: it starts with what is drawn here so far
    openTable(box) {
        const { ratio } = this.size;
        const { canvas, top, height } = this.table;
        const row = Math.floor(top * ratio);
        const rows = Math.round(Math.ceil(height / 2) * 2 * ratio); // an even height: half a pixel more and the browser stretches it
        const { width } = this.canvas;
        if (canvas.width !== width || canvas.height !== rows) Object.assign(canvas, { width, height: rows });
        Object.assign(canvas.style, { height: `${rows / ratio}px`, top: `${row / ratio - top}px` });
        const g = canvas.getContext('2d', { alpha: false });
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = 1;
        g.drawImage(this.canvas, 0, row, width, rows, 0, 0, width, rows);
        g.setTransform(ratio, 0, 0, ratio, box.x * ratio, box.y * ratio - row);
        return g;
    }

    // One of the see-through canvases over this one, for this part of it. from: what its own top is, if that isn't the app's
    openLayer(canvas, top, height, box, from = 0) {
        const { ratio } = this.size;
        const row = Math.round(top * ratio);
        const rows = Math.ceil(height * ratio);
        const g = canvas.getContext('2d');
        if (canvas.width !== this.canvas.width || canvas.height !== rows) Object.assign(canvas, { width: this.canvas.width, height: rows });
        else {
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.clearRect(0, 0, canvas.width, rows);
        }
        Object.assign(canvas.style, { height: `${rows / ratio}px`, top: `${row / ratio - from}px` });
        g.setTransform(ratio, 0, 0, ratio, box.x * ratio, box.y * ratio - row);
        g.globalAlpha = 1;
        return g;
    }

    // Only the buildings, as they stand now, for the strip they've been closed into: box is the strip's street on the screen
    standIn(canvas, box) {
        const { ratio } = this.size;
        const { camera, frame } = this;
        Object.assign(canvas, { width: Math.round(box.width * ratio), height: Math.round(box.height * ratio) });
        const g = canvas.getContext('2d');
        g.setTransform(ratio, 0, 0, ratio, (frame.x.x + camera.anchor.x - box.left) * ratio, (frame.y.x + camera.ground.x - box.top) * ratio);
        const zoom = Math.exp(camera.zoom.x);
        g.scale(zoom, zoom);
        this.cast().filter(b => b.alpha > 0.02).forEach(b => {
            g.save();
            g.translate(b.x - camera.x.x, b.y);
            drawHouse(g, b, this.sky, { zoom, time: this.time, mirrored: false, open: 0 });
            g.restore();
        });
    }

    // The light that was in the windows when the campus is pressed flat: it spreads over the edge of the table, up into the
    // sky (isSky) and a little down onto the table, over every course in its own colour
    drawGlow(g, visible, ground, toScreen, press, isSky) {
        const rising = clamp(press * 1.3 - 0.15, 0, 1);
        const shown = rising * rising * (3 - 2 * rising);
        if (!shown || !this.view.lights) return;
        const wide = Math.max(52, this.pitch * 1.7);
        const high = isSky ? GLOW : SHINE;
        g.save();
        g.beginPath();
        g.rect(0, isSky ? ground - high : ground, this.frame.w.x, high);
        g.clip();
        if (isSky) {
            // the horizon is pressed together as well
            const dusk = g.createLinearGradient(0, ground - high, 0, ground);
            [[0, 0], [0.4, 0.05], [0.75, 0.2], [1, 0.36]].forEach(([at, much]) => dusk.addColorStop(at, rgba(this.sky.horizon, much * shown * (0.35 + 0.4 * this.sky.light[1]))));
            g.fillStyle = dusk;
            g.fillRect(0, ground - high, this.frame.w.x, high);
        }
        visible.forEach(b => {
            const light = g.createRadialGradient(0, 0, 0, 0, 0, wide);
            const strength = shown * b.alpha * (isSky ? 0.3 : 0.2);
            [[0, 1], [0.25, 0.68], [0.5, 0.32], [0.75, 0.09], [1, 0]].forEach(([at, much]) => light.addColorStop(at, rgba(b.tone, strength * much)));
            g.save();
            g.translate(toScreen(b.x + b.w / 2), ground);
            g.scale(1, high / wide);
            g.fillStyle = light;
            g.fillRect(-wide, -wide, wide * 2, wide * 2);
            g.restore();
        });
        g.restore();
    }

    // Wet ground: a faint reflection that sinks into black before the page's content starts
    drawPavement(g, W, H, ground, calm, reflect) {
        const { view } = this;
        // the page's content starts as far below the ground as it will once the campus stands
        const content = view.ground - view.frame.y + (this.opening ? ground - this.camera.ground.to : 0);
        g.fillStyle = '#000';
        g.fillRect(0, ground, W, Math.max(0, H - ground));
        if (!calm) {
            g.save();
            g.beginPath();
            g.rect(0, ground, W, Math.max(0, Math.min(H - ground, H * 0.18)));
            g.clip();
            reflect();
            g.restore();
        }
        const depth = Math.max(26, Math.min(content, ground + H * 0.17) - ground + 4);
        const veil = g.createLinearGradient(0, ground, 0, ground + depth);
        veil.addColorStop(0, `rgba(2,5,12,${0.64 + 0.27 * this.shadow})`);
        veil.addColorStop(1, '#000');
        g.fillStyle = veil;
        g.fillRect(0, ground, W, clamp(H - ground, 0, depth + 1));
        if (!calm && depth < H * 0.18) {
            g.fillStyle = '#000';
            g.fillRect(0, ground + depth, W, H * 0.18 - depth + 1);
        }
    }

    // The first building that leaves the line's label open sky. Where every roof is above the line there is none, and
    // no line either: it would only look out between the walls. A desktop has room for the label beside the buildings
    openSky(street) {
        const row = [...this.buildings.values()].filter(b => b.alphaTo && b.street === street).sort((a, b) => a.tx - b.tx);
        if (this.roomy) return row[0]?.id ?? null;
        const height = heightOf(this.view.line.at, this.floors);
        return row.find(b => b.th <= height + 2)?.id ?? null;
    }

    // The 75% line: roofs above it are safe
    drawLine(g, W, ground, up, zoom, toScreen, signs, street) {
        const { alpha, over } = this.line.streets[street];
        if (alpha < 0.01) return;
        const { desktop, frame } = this.view;
        const day = this.sky.light[1];
        const y = Math.round(ground - (up + this.line.height + 1) * zoom) + 0.5;
        const roomy = desktop && frame.radius === 0;
        const firstRoof = Math.min(...[...this.buildings.values()].filter(b => b.alphaTo).map(b => b.x));
        const left = roomy ? clamp(toScreen(firstRoof) - 52, 20, 48) : frame.radius ? 16 : this.margin;
        const below = this.buildings.get(over);
        const isFirst = roomy || !below || below.x <= firstRoof + 1;
        signs.push([isFirst ? left : toScreen(below.x + below.w / 2), y, this.table?.layers ? alpha : alpha * clamp(1 - this.press.part * 3, 0, 1), isFirst]); // gone before it's pressed out of shape
        g.globalAlpha = alpha * mix(0.75, 0.95, day);
        g.strokeStyle = rgba([mix(143, 226, day), mix(166, 235, day), mix(207, 248, day)]);
        g.lineWidth = 1;
        g.setLineDash([2, 4]);
        g.beginPath();
        g.moveTo(left + (roomy ? 42 : 0), y);
        g.lineTo(W - left, y);
        g.stroke();
        g.setLineDash([]);
        g.globalAlpha = 1;
    }

    // Its label sits on the line; where a taller building stands behind it, it gets a plain patch of wall
    drawSigns(g, signs, ground, zoom, toScreen, visible) {
        const { desktop, frame, line } = this.view;
        if (!line) return;
        const day = this.sky.light[1];
        const roomy = desktop && frame.radius === 0;
        signs.forEach(([at, y, alpha, isFirst]) => {
            g.textAlign = 'left';
            g.font = `500 ${roomy ? 16 : 12.5}px Outfit, system-ui`;
            const textY = roomy ? y + 4 : y - 5;
            const width = g.measureText(line.label).width;
            const x = isFirst ? at : at - width / 2;
            if (!roomy) {
                visible.forEach(b => {
                    const x0 = Math.max(toScreen(b.x), x - 2);
                    const x1 = Math.min(toScreen(b.x + b.w), x + width + 3);
                    const y0 = Math.max(y - 17, ground + (b.y - b.h) * zoom + 2);
                    if (b.alpha < 0.5 || x1 <= x0 || y0 >= y - 2) return;
                    g.globalAlpha = alpha * b.alpha;
                    g.fillStyle = rgba(this.sky.wallTop);
                    g.fillRect(x0, y0, x1 - x0, y - 1 - y0);
                });
            }
            g.globalAlpha = alpha;
            g.fillStyle = rgba([mix(195, 248, day), mix(209, 250, day), mix(234, 252, day)]);
            edged(g, this.sky, line.label, x, textY);
            g.fillText(line.label, x, textY);
            g.globalAlpha = 1;
        });
    }

    drawLabels(g, W, ground, zoom, toScreen) {
        const sizes = this.sizes();
        const desktop = this.roomy;
        const room = this.pitch - (desktop ? 14 : 3);
        const over = clamp(this.over.x, 0, 1);
        const shownAll = this.names * (1 - over);
        const labelled = [...this.buildings.values()].filter(b => b.alpha > 0.05 && b.data.name && b.shown);
        const rowsMode = labelled[0]?.shown.mode === 'rows';
        const names = new Map(labelled.map(b => [b, fitName(g, b.data.name, b.data.initials, room, sizes.name)]));
        const deepest = Math.max(1, ...[...names.values()].map(name => name.lines.length));

        labelled.forEach(b => {
            const x = toScreen(b.x + b.w / 2);
            const base = ground + b.y * zoom;
            if (x < -70 || x > W + 70) return;
            const alpha = shownAll * b.alpha * mix(0.3, 1, clamp((b.dim - 0.2) / 0.8, 0, 1));
            const { figure, rows, titles } = b.shown;
            const line = sizes.name * 1.1;
            let y = base + sizes.name + 6;
            if (!rowsMode && figure && b.turns.figure) {
                y = base + sizes.figure + 4;
                g.globalAlpha = alpha * this.figures;
                drawTurning(g, b.turns.figure, room < 24, {
                    unit: room >= 50 ? figure.unit : '',
                    x, y, size: sizes.figure, unitSize: 15, room, tone: b.tone
                });
                y += sizes.name + 4;
            }
            const name = names.get(b);
            g.textAlign = 'center';
            g.font = `500 ${name.size}px Outfit, system-ui`;
            if (b.tried > 0.01) {
                g.globalAlpha = alpha * b.tried;
                drawTried(g, { lines: name.lines, x, y, size: sizes.name, step: line, room, colour: this.lit });
            }
            g.globalAlpha = alpha;
            g.fillStyle = nameColour(Math.max(b.hover, b.tried));
            name.lines.forEach((text, k) => g.fillText(text, x, y + k * line));
            if (b.hover > 0.01) {
                g.fillStyle = '#fff';
                g.globalAlpha = alpha * b.hover;
                const width = b.w * zoom * b.hover;
                g.fillRect(x - width / 2, base - 1, width, 2);
            }
            if (!rowsMode || !rows) return;
            let rowY = base + sizes.name + 6 + (deepest - 1) * line + 4;
            titles.forEach(({ key, starts }) => {
                const label = rows[key];
                rowY += sizes.rowTitle + sizes.rowFigure + (starts ? sizes.pairGap : 0);
                if (label && b.turns[key]) {
                    g.globalAlpha = alpha * this.figures;
                    drawTurning(g, b.turns[key], room < 24, {
                        x, y: rowY + sizes.drop,
                        size: label.quiet ? sizes.rowFigure - 1 : sizes.rowFigure, room, tone: b.tone, quiet: label.quiet
                    });
                }
                rowY += sizes.rowHeight - sizes.rowTitle - sizes.rowFigure;
            });
        });

        if (rowsMode && labelled.length) {
            // each row says what it is once, at the page's own margin
            let y = ground + sizes.name + 6 + (deepest - 1) * sizes.name * 1.1 + 4;
            g.textAlign = 'left';
            g.globalAlpha = shownAll * this.figures;
            labelled[0].shown.titles.forEach(({ title, starts }) => {
                if (starts) {
                    g.fillStyle = '#22304c';
                    g.fillRect(this.margin, Math.round(y + sizes.pairGap - sizes.lead), W - 2 * this.margin, 1);
                    y += sizes.pairGap;
                }
                g.font = `${starts ? 500 : 400} ${sizes.rowTitle}px Outfit, system-ui`;
                g.fillStyle = starts ? '#dbe4f3' : '#a9b6ca';
                g.fillText(title, this.margin, y + sizes.rowTitle - 1);
                y += sizes.rowHeight;
            });
        }
        g.globalAlpha = 1;
    }

    // The bands of an open building, one per mark: { y, h } of each, from the ground up, in the building's own units
    bandsOf(b) {
        const bands = b.bands || [];
        return bands.map((floors, i) => ({ y: 34 + bands.slice(i).reduce((sum, n) => sum + n, 0) * FLOOR - floors * FLOOR / 2, h: floors * FLOOR }));
    }

    // An open building in the street: every mark beside its own floors
    drawParts(g, b, ground, zoom, toScreen) {
        const { view } = this;
        if (!b.data.parts || !b.bands) return;
        const x = toScreen(b.x + b.w) + 13;
        const shown = clamp(b.open * 1.6 - 0.6, 0, 1) * b.alpha * this.names;
        const tight = this.bandsOf(b).some(band => band.h * zoom < 17);
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        this.bandsOf(b).forEach((band, i) => {
            const part = b.data.parts[i];
            const isPicked = view.part === i;
            const y = ground - band.y * zoom;
            const height = Math.max(6, band.h * zoom - 5);
            g.globalAlpha = shown;
            g.fillStyle = isPicked ? '#dbe8ff' : '#34486f';
            g.fillRect(x - 6, y - height / 2, 2, height);
            g.font = `500 ${tight ? 12.5 : 14}px Outfit, system-ui`;
            g.fillStyle = isPicked ? '#fff' : '#d3deef';
            edged(g, this.sky, part.name, x + 3, y + 1);
            g.fillText(part.name, x + 3, y + 1);
            const at = x + 3 + g.measureText(part.name).width + 7;
            g.font = `600 ${tight ? 12.5 : 14}px Outfit, system-ui`;
            g.fillStyle = '#fff';
            edged(g, this.sky, part.text, at, y + 1);
            g.fillText(part.text, at, y + 1);
        });
        g.textBaseline = 'alphabetic';
        g.globalAlpha = 1;
    }

    // Up close: the mark being changed, named beside its own floors
    drawMarker(g, ground, zoom, toScreen) {
        const { view, marker } = this;
        const b = this.buildings.get(view.focus);
        if (!b?.data.parts?.[view.part]) return;
        const bands = b.data.parts.map(part => Math.ceil(part.windows / PART_COLUMNS));
        const below = bands.slice(view.part).reduce((sum, n) => sum + n, 0);
        const y = 34 + below * FLOOR - bands[view.part] * FLOOR / 2;
        const h = bands[view.part] * FLOOR;
        if (marker.id !== b.id) Object.assign(marker, { y, h, id: b.id });
        const amount = this.still ? 1 : 0.2;
        marker.y += (y - marker.y) * amount;
        marker.h += (h - marker.h) * amount;
        const x = toScreen(b.x + b.w) + 7;
        const screenY = ground - marker.y * zoom;
        const height = Math.max(8, marker.h * zoom - 5);
        g.globalAlpha = this.close * b.alpha;
        g.fillStyle = '#dbe8ff';
        g.fillRect(x, screenY - height / 2, 2, height);
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        // "Review 2" beside a building in a narrow window takes two lines, and long names get smaller
        let size = view.desktop ? 15 : 14;
        const setFont = () => { g.font = `600 ${size}px Outfit, system-ui`; };
        const room = this.frame.w.x - x - 17;
        const fits = (lines) => lines.every(line => g.measureText(line).width <= room);
        setFont();
        const whole = [view.partName];
        const lines = fits(whole) ? whole : view.partName.split(' ');
        while (size > 10 && !fits(lines)) {
            size--;
            setFont();
        }
        lines.forEach((line, i) => g.fillText(line, x + 9, screenY + 1 + (i - (lines.length - 1) / 2) * (size + 2)));
        g.textBaseline = 'alphabetic';
        g.globalAlpha = 1;
    }

    // Where a building or a hill stands on the page now (canvas CSS pixels): { x, top, half its width }, for a card by it
    placeOf(id) {
        if (!this.view || !this.ready) return null;
        if (String(id).startsWith('hill-')) {
            const peak = this.peaks[Number(id.slice(5))];
            return peak ? { x: peak.x + this.frame.x.x, top: peak.y - 46 + this.frame.y.x, half: 34 } : null;
        }
        const b = this.buildings.get(id);
        if (!b || b.alpha < 0.5) return null;
        const zoom = Math.exp(this.camera.zoom.x);
        return {
            x: (b.x + b.w / 2 - this.camera.x.x) * zoom + this.camera.anchor.x + this.frame.x.x,
            top: this.camera.ground.x + (b.y - b.h - 18) * zoom + this.frame.y.x,
            half: b.w * zoom / 2
        };
    }

    // Which mark of the open building is at this height, or null
    partAt(y) {
        const b = this.buildings.get(this.view?.open);
        if (!b?.bands) return null;
        const up = (this.camera.ground.x - (y - this.frame.y.x)) / Math.exp(this.camera.zoom.x);
        const found = this.bandsOf(b).findIndex(band => Math.abs(up - band.y) <= band.h / 2);
        return found < 0 ? null : found;
    }

    // Where a point on the pressed campus is when it stands up
    upright(y) {
        const { part, reach } = this.press;
        const ground = this.frame.y.x + this.camera.ground.x;
        return part && part < 1 ? ground - Math.max(0, ground - part * reach - y) / (1 - part) : y;
    }

    // Which building is under this point (canvas CSS pixels), or null. Looking up at the hills: which semester
    hit(x, y) {
        if (!this.view || !this.ready) return null;
        if (this.view.shot === 'hills' && this.camera.look.x > 0.7) {
            const known = this.peaks.slice(0, this.view.semesters?.length || 0);
            const room = known.length > 1 ? (known[1].x - known[0].x) / 2 : this.frame.w.x * 0.3;
            const at = known.findIndex(peak => Math.abs(x - this.frame.x.x - peak.x) <= room && y - this.frame.y.x > peak.y - 60 && y - this.frame.y.x < this.camera.ground.x);
            return at < 0 ? null : `hill-${at}`;
        }
        const zoom = Math.exp(this.camera.zoom.x);
        const px = x - this.frame.x.x;
        const py = y - this.frame.y.x;
        const sizes = this.sizes();
        const found = this.standing().find(b => {
            if (b.alpha < 0.5) return false;
            const slack = Math.max(5, (this.pitch - b.w * zoom) / 2);
            const left = (b.x - this.camera.x.x) * zoom + this.camera.anchor.x;
            const foot = this.camera.ground.x + b.y * zoom;
            const named = this.view.open === b.id ? PART_NAMES : 0;
            return px > left - slack && px < left + b.w * zoom + Math.max(slack, named)
                && py < foot + sizes.space && py > foot - (b.h + 20) * zoom - sizes.gapAbove;
        });
        return found && !String(found.id).startsWith('empty-') ? found.id : null;
    }
}
