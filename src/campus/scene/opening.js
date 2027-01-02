// The way in from the current look. The small campus that was pressed there (the strip on its home page, the picture in
// the popup) opens into the real one: its frame grows to the whole screen and every building in it grows to where it
// really stands. One progress carries the frame, the ground and the buildings, so nothing can drift apart.
//
// A picture, in pixels on the screen:
//   x, y, w, h, radius   its frame
//   ground               where its buildings stand
//   houses               [{ x, top, w, alpha }] from left to right. None when it was only a button
//   minutes, sun         the time of day it shows, and how far along and how high the sun is; both go on to the real ones
//
// The way back is the same one in reverse: the campus closes into the small one. On the way its sky turns into the strip's own
// ground colour, and its buildings are handed over to the strip (standIn), so that nothing is swapped when it gets there.
import { bezier } from '../ui/bezier.js';
import { COLUMN, FLOOR, newWindow } from './house.js';
import { clamp, mix, noise, rgba } from './motion.js';
import { skyAt } from './sky.js';

const LENGTH = 0.8;                         // seconds, the last quarter of them all but standing still
const pace = bezier(0.5, 0.04, 0.14, 1);    // a gentle start: the eye is on it before it goes
const STRIP = { angle: 100, from: [10, 19, 38], at: 0.3, to: [27, 61, 110], fade: 26 }; // as .try-strip and .try-street in look/TryLook.css
const AROUND = 0.72;                        // how dark the page around it gets, before the last of it goes out

// Where every building of the campus is in the picture
function housesIn(picture, cast, zoom) {
    const { x, w, h, ground, houses } = picture;
    if (!houses.length) {
        // a button has no campus in it: the whole street, small enough to stand in there
        const pitch = w * 0.8 / cast.length;
        const size = Math.min(pitch * 0.82 / (cast[0].tw * zoom), h * 0.7 / Math.max(...cast.map(b => b.th * zoom)));
        return cast.map((b, i) => ({ x: x + w * 0.1 + i * pitch, w: b.tw * zoom * size, h: b.th * zoom * size, alpha: 1 }));
    }
    const last = houses.length - 1;
    const pitch = last ? (houses[last].x - houses[0].x) / last : houses[0].w * 1.2;
    // courses the picture has no room for stand further along the street and rise there as it opens
    return cast.map((_, i) => {
        const house = houses[Math.min(i, last)];
        const { alpha } = i > last ? { alpha: 0 } : house;
        return { x: house.x + Math.max(0, i - last) * pitch, w: house.w, h: (ground - house.top) * mix(0.35, 1, alpha), alpha };
    });
}

export class Opening {
    // near enough for names under the buildings: they have only a few pixels left to go
    get isNearly() {
        return this.part > 0.97;
    }

    // and how much of the current page has gone out around it
    get gone() {
        return clamp((this.part - 0.55) / 0.3, 0, 1);
    }

    constructor(scene, picture, isBack = false) {
        const { camera, view } = scene;
        const zoom = Math.exp(camera.zoom.to);
        const cast = scene.cast();
        const houses = cast.length ? housesIn(picture, cast, zoom) : [];
        const usual = Math.max(0, cast.findIndex(b => b.id !== view.open));
        this.scene = scene;
        this.picture = picture;
        this.isBack = isBack;
        this.isOver = false; // on the way back: it stands in the picture
        this.time = 0;
        this.part = isBack ? 1 : 0;
        // what the strip cuts off on its right is faded there, not building by building
        const isWhole = (i) => isBack && i < picture.houses.length;
        this.places = new Map(cast.map((b, i) => [b, { ...houses[i], dim: b.dim, ...(isWhole(i) ? { h: picture.ground - picture.houses[i].top, alpha: 1 } : {}) }]));
        this.spares = []; // windows the picture has and the real building doesn't
        this.zoom = cast.length ? houses[usual].w / cast[usual].tw : zoom;
        this.hills = Math.min(camera.hills.to, (picture.ground - picture.y) * 0.32);
        if (isBack) this.places.forEach((_, b) => this.addSpares(b).forEach(win => Object.assign(win, { x: win.tx, y: win.ty, alpha: 1, half: 0, dash: 0, light: win.lit, at: 0, off: 0 })));
        else {
            scene.sky = skyAt(picture.minutes);
            scene.sun = { x: picture.sun?.x ?? scene.sun.x, y: picture.sun?.y ?? scene.sky.light[2] };
            this.light();
        }
        this.step(0);
    }

    // How tall a building is after this part of the way, in its own units
    tall(b, part) {
        const zoom = Math.exp(this.scene.camera.zoom.to);
        return mix(this.places.get(b).h, b.th * zoom, part) / mix(this.zoom, zoom, part);
    }

    // Taller in the picture than it really is: those floors have windows too, for as long as the roof is above them
    addSpares(b) {
        const added = [];
        for (let k = 0; k < Math.ceil((this.tall(b, 0) - 51) / FLOOR) * b.columns; k++) {
            b.windows[k] ??= newWindow(k + b.order * 50);
            if (b.windows[k].on) continue;
            const lit = b.data.blank || noise(k * 5 + b.order * 31) < 0.12 ? 0 : 1;
            added.push(Object.assign(b.windows[k], { on: 1, lit, tx: 10 + (k % b.columns) * COLUMN, ty: -46 - Math.floor(k / b.columns) * FLOOR, halfTo: 0, dashTo: 0, part: undefined }));
        }
        this.spares.push(...added);
        return added;
    }

    // Lights that are on in the picture stay on. Floors that grow on top of them light up once the roof is past them
    light() {
        const { clock } = this.scene;
        this.places.forEach((_, b) => {
            const roofs = Array.from({ length: 26 }, (_, i) => this.tall(b, pace(i / 25)));
            this.addSpares(b);
            Object.assign(b, { dim: 1, door: 1, tone: [...b.toneTo] });
            b.windows.forEach((win, k) => {
                const passed = roofs.findIndex(roof => roof > 5 - win.ty) / 25;
                const isThere = passed === 0;
                const chance = noise(k * 3 + b.order * 17);
                Object.assign(win, { x: win.tx, y: win.ty, alpha: win.on, half: win.halfTo, dash: win.dashTo, light: isThere ? win.lit : 0 });
                win.at = isThere ? 0 : clock + Math.max(0, passed) * LENGTH + 0.06 + chance * 0.34;
                // nothing is known about the student yet: the lights of the picture go out, one after the other
                win.off = isThere ? clock + 0.16 + chance * 0.5 : 0;
            });
        });
    }

    step(dt) {
        const { scene, picture } = this;
        const { camera, frame } = scene;
        this.time += dt;
        const gone = pace(Math.min(1, this.time / LENGTH));
        const part = this.isBack ? 1 - gone : gone;
        const between = (from, to) => mix(from, to, part);
        this.part = part;

        Object.keys(frame).forEach(key => { frame[key].x = between(picture[key] || 0, frame[key].to); });
        const zoomTo = Math.exp(camera.zoom.to);
        const zoom = between(this.zoom, zoomTo);
        [camera.x, camera.anchor, camera.look].forEach(spring => { spring.x = spring.to; });
        camera.zoom.x = Math.log(zoom);
        camera.ground.x = between(picture.ground, frame.y.to + camera.ground.to) - frame.y.x;
        camera.hills.x = between(this.hills, camera.hills.to);
        camera.terrace.x = camera.terrace.to * zoomTo * part / zoom;
        this.spares.forEach(win => { win.on = 1; });
        // straight lines on the screen, from the picture to the real place
        this.places.forEach((place, b) => {
            const left = between(place.x, frame.x.to + (b.tx - camera.x.to) * zoomTo + camera.anchor.to);
            b.x = camera.x.to + (left - frame.x.x - camera.anchor.to) / zoom;
            b.y = b.ty * zoomTo * part / zoom;
            b.w = b.tw;
            b.h = this.tall(b, part);
            b.alpha = b.alphaTo * mix(place.alpha, 1, clamp(part * 10, 0, 1));
            // all of them are lit in the picture, whichever are on today
            if (this.isBack) b.dim = Math.max(b.dim, mix(1, place.dim, part));
        });
        if (this.time < LENGTH) return;
        if (this.isBack) this.isOver = true;
        else this.finish();
    }

    finish() {
        const { scene } = this;
        [...Object.values(scene.camera), ...Object.values(scene.frame)].forEach(spring => spring.jump());
        this.places.forEach((_, b) => Object.assign(b, { x: b.tx, y: b.ty, w: b.tw, h: b.th, vx: 0, vy: 0, vw: 0, vh: 0 }));
        this.spares.forEach(win => Object.assign(win, { on: 0, alpha: 0 }));
        scene.opening = null;
    }

    // The strip's own colour comes up behind the buildings (and, where the strip ends, over them). On the canvas, before or after them
    drawStrip(g, W, H, isOver) {
        const shown = clamp((0.62 - this.part) / 0.5, 0, 1);
        if (!this.isBack || !shown) return;
        const turn = STRIP.angle * Math.PI / 180;
        const [dx, dy] = [Math.sin(turn), -Math.cos(turn)];
        const half = (Math.abs(W * dx) + Math.abs(H * dy)) / 2;
        const colour = (alpha) => {
            const fill = g.createLinearGradient(W / 2 - dx * half, H / 2 - dy * half, W / 2 + dx * half, H / 2 + dy * half);
            fill.addColorStop(STRIP.at, rgba(STRIP.from, alpha));
            fill.addColorStop(1, rgba(STRIP.to, alpha));
            return fill;
        };
        g.save();
        if (!isOver) {
            g.fillStyle = colour(shown * shown * (3 - 2 * shown));
            g.fillRect(0, 0, W, H);
        } else if (this.picture.end) {
            // in thin slices, each a little more covered: the same fade the strip's style has
            const end = this.picture.end - this.scene.frame.x.x;
            const slices = 13;
            for (let i = 0; i <= slices; i++) {
                const x = end - STRIP.fade + i * STRIP.fade / slices;
                g.fillStyle = colour(shown * i / slices);
                g.fillRect(x, 0, i === slices ? W - x : STRIP.fade / slices, H);
            }
        }
        g.restore();
    }

    // The current page goes dark around the frame, which keeps its thin edge until it is out of sight
    drawAround(g, { width, height }, box) {
        g.globalCompositeOperation = 'destination-over'; // only where the campus isn't
        g.fillStyle = `rgba(0,0,0,${mix(AROUND * clamp(this.part * 1.5, 0, 1), 1, this.gone)})`;
        g.fillRect(0, 0, width, height);
        g.globalCompositeOperation = 'source-over';
        g.strokeStyle = `rgba(96,165,250,${0.3 * (1 - this.part)})`;
        g.lineWidth = 1;
        g.beginPath();
        g.roundRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1, Math.max(0, box.radius - 0.5));
        g.stroke();
    }
}
