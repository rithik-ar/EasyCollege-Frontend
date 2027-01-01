// The way in from the current look. The small campus that was pressed there (the strip on its home page, the picture in
// the popup) opens into the real one: its frame grows to the whole screen and every building in it grows to where it
// really stands. One progress carries the frame, the ground and the buildings, so nothing can drift apart.
//
// A picture, in pixels on the screen:
//   x, y, w, h, radius   its frame
//   ground               where its buildings stand
//   houses               [{ x, top, w, alpha }] from left to right. None when it was only a button
//   minutes, sun         the time of day it shows, and how far along and how high the sun is; both go on to the real ones
import { bezier } from '../ui/bezier.js';
import { COLUMN, FLOOR, newWindow } from './house.js';
import { clamp, mix, noise } from './motion.js';
import { skyAt } from './sky.js';

const LENGTH = 0.8;                         // seconds, the last quarter of them all but standing still
const pace = bezier(0.5, 0.04, 0.14, 1);    // a gentle start: the eye is on it before it goes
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

    constructor(scene, picture) {
        const { camera, view } = scene;
        const zoom = Math.exp(camera.zoom.to);
        const cast = scene.cast();
        const houses = cast.length ? housesIn(picture, cast, zoom) : [];
        const usual = Math.max(0, cast.findIndex(b => b.id !== view.open));
        this.scene = scene;
        this.picture = picture;
        this.time = 0;
        this.part = 0;
        this.places = new Map(cast.map((b, i) => [b, houses[i]]));
        this.spares = []; // windows the picture has and the real building doesn't
        this.zoom = cast.length ? houses[usual].w / cast[usual].tw : zoom;
        this.hills = Math.min(camera.hills.to, (picture.ground - picture.y) * 0.32);
        scene.sky = skyAt(picture.minutes);
        scene.sun = { x: picture.sun?.x ?? scene.sun.x, y: picture.sun?.y ?? scene.sky.light[2] };
        this.light();
        this.step(0);
    }

    // How tall a building is after this part of the way, in its own units
    tall(b, part) {
        const zoom = Math.exp(this.scene.camera.zoom.to);
        return mix(this.places.get(b).h, b.th * zoom, part) / mix(this.zoom, zoom, part);
    }

    // Lights that are on in the picture stay on. Floors that grow on top of them light up once the roof is past them
    light() {
        const { clock } = this.scene;
        this.places.forEach((_, b) => {
            const roofs = Array.from({ length: 26 }, (_, i) => this.tall(b, pace(i / 25)));
            // taller in the picture than it really is: those floors keep their windows until the roof has come down past them
            for (let k = 0; k < Math.ceil((roofs[0] - 51) / FLOOR) * b.columns; k++) {
                b.windows[k] ??= newWindow(k + b.order * 50);
                if (b.windows[k].on) continue;
                const lit = b.data.blank || noise(k * 5 + b.order * 31) < 0.12 ? 0 : 1;
                this.spares.push(Object.assign(b.windows[k], { on: 1, lit, tx: 10 + (k % b.columns) * COLUMN, ty: -46 - Math.floor(k / b.columns) * FLOOR, halfTo: 0, dashTo: 0, part: undefined }));
            }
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
        const part = pace(this.time / LENGTH);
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
        });
        if (this.time >= LENGTH) this.finish();
    }

    finish() {
        const { scene } = this;
        [...Object.values(scene.camera), ...Object.values(scene.frame)].forEach(spring => spring.jump());
        this.places.forEach((_, b) => Object.assign(b, { x: b.tx, y: b.ty, w: b.tw, h: b.th, vx: 0, vy: 0, vw: 0, vh: 0 }));
        this.spares.forEach(win => Object.assign(win, { on: 0, alpha: 0 }));
        scene.opening = null;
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
