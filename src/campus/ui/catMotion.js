// How the roof cat moves, and how it swirls into the cat every developer knows and back.
// It is one outline all along. In the swirl the middle turns and the far ends (ears, tail) hang on a spring, so
// they trail behind, whip round and settle by themselves. The shapes trade places as a tight pinwheel: going
// straight from one to the other would tangle the outline.
import { CAT, FACE, OCTO } from './catShapes.js';

export const ROOF = 30;                       // the line it sits on
const COUNT = CAT.length / 2;
const MIDDLE = { x: 17, y: 16.5 };
const REACH = 15;                             // how far from the middle the ends are
const SWIRL = { time: 1.6, wind: 0.19, spin: 0.64 }; // seconds; shares of it: winding up, turning. The rest settles
const TURNS = 2 * 2 * Math.PI;
const REST = { cat: 9, octo: 3.4 };           // seconds between swirls
const FIRST = 3;                              // seconds until the first one

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = (from, to, value) => {
    const t = clamp((value - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
};
const gather = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2); // slow, fast, slow

// Which points belong to the head and to the loose end (the cat's tail, the other one's arm), and how firmly
const parts = (shape, headFrom, headTo, limb) => Array.from({ length: COUNT }, (_, i) => {
    const x = shape[2 * i];
    const y = shape[2 * i + 1];
    const loose = limb(x, y, i);
    return { head: loose > 0 ? 0 : smooth(headFrom, headTo, y), limb: loose };
});
// the arm comes first in the outline: from the feet out to its tip and back in to the neck
const isArm = (i) => i < ARM_END;
const ARM_END = (() => {
    let tip = 0;
    for (let i = 0; i < 62; i++) if (OCTO[2 * i] < OCTO[2 * tip] && OCTO[2 * i + 1] > 20.5) tip = i;
    while (OCTO[2 * tip] < 12.4) tip++;
    return tip;
})();
const LIMBS = {
    cat: { parts: parts(CAT, 17.5, 14.5, (x, y) => (y > 14 ? smooth(24, 31, x) : 0)), neck: [13, 16], root: [24, 28] },
    octo: { parts: parts(OCTO, 23, 21.5, (x, y, i) => (isArm(i) ? smooth(12, 5, x) : 0)), neck: [17, 22], root: [12.5, 26] }
};
// The pinwheel, point for point: feet at the bottom, ears at the top, and three arms the spin bends into a swirl
const PINWHEEL = Array.from({ length: COUNT }, (_, i) => {
    const corners = [0, 62, 92, 166, COUNT];
    const k = corners.findIndex(corner => corner > i) - 1;
    const angle = (0.75 + 0.5 * (k + (i - corners[k]) / (corners[k + 1] - corners[k]))) * Math.PI;
    const arm = Math.cos(1.5 * (angle - 0.4)) ** 2; // 0..1, three times round
    const radius = 5.6 + 11.4 * arm ** 1.7;
    return [MIDDLE.x + radius * Math.cos(angle), MIDDLE.y + radius * Math.sin(angle)];
});
const EYES = { cat: [[9.7, 11.2], [15.3, 11.2]], octo: [[12.6, 15], [21.4, 15]] };

const turned = (x, y, [cx, cy], angle) => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
};

export class CatMotion {
    constructor() {
        this.clock = 0;
        this.isOcto = false;
        this.wait = FIRST;      // until the next swirl
        this.swirl = null;      // seconds into one
        this.core = 0;          // the middle's angle
        this.tip = 0;           // the ends' angle, on a spring behind it
        this.tipSpeed = 0;
        this.squash = 0;        // above 0 flat, below 0 stretched; on a spring as well
        this.squashSpeed = 0;
        this.speed = 0;
        this.ball = 0;          // how tightly it is curled up, 0..1
        this.lift = 0;
        this.curl = 0;          // how far it has become the pinwheel, 0..1
        this.mix = 0;           // 0 cat .. 1 the other
        this.ease = 1;          // idle movement, which stops for a swirl
    }

    step(dt) {
        const steps = Math.max(1, Math.ceil(dt / 0.004));
        for (let i = 0; i < steps; i++) this.tick(dt / steps);
    }

    tick(h) {
        this.clock += h;
        const before = this.core;
        const way = this.isOcto ? -1 : 1; // back the way it came
        let flat = 0;
        if (this.swirl === null) {
            this.wait -= h;
            this.ease = Math.min(1, this.ease + h * 1.6);
            if (this.wait <= 0) this.swirl = 0;
        } else {
            this.swirl += h;
            const u = this.swirl / SWIRL.time;
            const wound = smooth(0, SWIRL.wind, u);
            const t = clamp((u - SWIRL.wind) / SWIRL.spin, 0, 1);
            this.ease = Math.max(0, this.ease - h * 6);
            this.core = way * (-0.3 * wound + (TURNS + 0.3) * gather(t));
            this.ball = Math.sin(Math.PI * t) ** 1.2;
            this.curl = smooth(0.4, 0.92, this.ball);
            this.lift = 4.4 * Math.sin(Math.PI * t);
            const mixed = smooth(0.42, 0.58, t);
            this.mix = this.isOcto ? 1 - mixed : mixed;
            flat = t === 0 ? 0.2 * wound : t < 1 ? -0.1 * Math.sin(Math.PI * t) : 0;
            if (t > 0.93 && !this.hasLanded) {
                this.hasLanded = true;
                this.squashSpeed += 3.6; // touching down
            }
            if (u >= 1) this.finish(way);
        }
        this.speed = (this.core - before) / h;
        const pull = (value, target, speed, stiffness, damping) => speed + (stiffness * stiffness * (target - value) - 2 * damping * stiffness * speed) * h;
        this.tipSpeed = pull(this.tip, this.core, this.tipSpeed, 15, 0.4);
        this.tip += this.tipSpeed * h;
        this.squashSpeed = pull(this.squash, flat, this.squashSpeed, 20, 0.36);
        this.squash += this.squashSpeed * h;
    }

    finish(way) {
        this.isOcto = !this.isOcto;
        this.swirl = null;
        this.hasLanded = false;
        this.wait = this.isOcto ? REST.octo : REST.cat;
        this.core -= way * TURNS;
        this.tip -= way * TURNS;
        this.ball = 0;
        this.curl = 0;
        this.lift = 0;
        this.mix = this.isOcto ? 1 : 0;
    }

    // Where a point of the resting shape is right now
    place(x, y) {
        const dx = x - MIDDLE.x;
        const dy = y - MIDDLE.y;
        const far = Math.hypot(dx, dy) / REACH;
        const trail = clamp(this.tip - this.core, -1.9, 1.9);
        const angle = this.core + (trail * far + trail * 0.55 * this.curl * far * far);
        const size = 1 - 0.44 * this.ball;
        const c = Math.cos(angle) * size;
        const s = Math.sin(angle) * size;
        const px = MIDDLE.x + dx * c - dy * s;
        const py = MIDDLE.y + dx * s + dy * c - this.lift;
        return [MIDDLE.x + (px - MIDDLE.x) * (1 + this.squash * 0.8), Math.min(ROOF, ROOF - (ROOF - py) * (1 - this.squash))];
    }

    // Everything there is to draw
    pose() {
        const { clock, ease, mix } = this;
        const { curl } = this;
        const sway = { cat: 0.13 * Math.sin(clock * 1.85) * ease, octo: 0.3 * Math.sin(clock * 7.5) * ease * smooth(0, 0.5, this.wait) * smooth(REST.octo - 2.2, REST.octo - 1.4, this.wait) };
        const look = clock % 9;
        const tilt = { cat: -0.2 * (smooth(3.6, 4.1, look) - smooth(6.2, 6.8, look)) * ease, octo: 0.07 * Math.sin(clock * 2.1) * ease };
        const shaped = (shape, kind, i) => {
            const limbs = LIMBS[kind];
            const { head, limb } = limbs.parts[i];
            let point = [shape[2 * i], shape[2 * i + 1]];
            if (head) point = turned(...point, limbs.neck, tilt[kind] * head);
            if (limb) point = turned(...point, limbs.root, sway[kind] * limb);
            return point;
        };
        const outline = [];
        for (let i = 0; i < COUNT; i++) {
            const [ax, ay] = shaped(CAT, 'cat', i);
            const [bx, by] = shaped(OCTO, 'octo', i);
            const x = ax + (bx - ax) * mix;
            const y = ay + (by - ay) * mix;
            outline.push(this.place(x + (PINWHEEL[i][0] - x) * curl, y + (PINWHEEL[i][1] - y) * curl));
        }
        const eyes = [0, 1].map(k => {
            const a = turned(...EYES.cat[k], LIMBS.cat.neck, tilt.cat);
            const b = turned(...EYES.octo[k], LIMBS.octo.neck, tilt.octo);
            return this.place(a[0] + (b[0] - a[0]) * mix, a[1] + (b[1] - a[1]) * mix);
        });
        // the face opens once it has landed, and is gone before it takes off
        const shown = smooth(0.75, 1, mix) * (1 - smooth(0.02, 0.25, this.ball));
        const face = [];
        for (let i = 0; shown > 0 && i < FACE.length; i += 2) {
            const grown = [17 + (FACE[i] - 17) * (0.7 + 0.3 * shown), 15 + (FACE[i + 1] - 15) * (0.5 + 0.5 * shown)];
            face.push(this.place(...turned(...grown, LIMBS.octo.neck, tilt.octo)));
        }
        const blink = clock % 4.7;
        return {
            outline, eyes, face, shown, mix, open: (1 - 0.9 * (smooth(4.4, 4.48, blink) - smooth(4.5, 4.6, blink))) * (1 - smooth(0.25, 0.6, this.ball)),
            turn: (this.core * 180) / Math.PI, rush: clamp((Math.abs(this.speed) - 8) / 18, 0, 1)
        };
    }
}

export const pathOf = (outline) => `M${outline.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`;
