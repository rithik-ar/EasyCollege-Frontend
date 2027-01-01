// Small helpers shared by the campus drawing.

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const mix = (from, to, t) => from + (to - from) * t;
export const rgba = (colour, alpha = 1) => `rgba(${colour.map(Math.round)},${alpha})`;
export const whiten = (colour, amount) => colour.map(channel => mix(channel, 255, amount));

// The same "random" number for the same seed, so windows and roofs never change between visits
export function noise(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
}

const STEP = 0.004; // seconds; small enough to stay stable when a frame is late

// Critically damped spring: arrives without overshooting, keeps its speed when the target changes.
// response: roughly the seconds it takes to get there.
export class Spring {
    constructor(value, response = 0.7) {
        this.x = value;
        this.to = value;
        this.v = 0;
        this.response = response;
    }

    jump(value = this.to) {
        this.x = value;
        this.to = value;
        this.v = 0;
    }

    step(dt, instant) {
        if (instant) {
            this.jump();
            return;
        }
        const w = 6.283 / this.response;
        const steps = Math.ceil(dt / STEP);
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
            this.v += (w * w * (this.to - this.x) - 2 * w * this.v) * h;
            this.x += this.v * h;
        }
    }

    get moving() {
        return Math.abs(this.to - this.x) > 0.002 * Math.max(1, Math.abs(this.to)) || Math.abs(this.v) > 0.02;
    }
}

// An even beat for motion. Safari reports frame times rounded to whole milliseconds (16, 17, 17...), which
// makes a steady move wobble; and a frame missed while a page is built would make everything leap to catch
// up. So steps follow the screen's own rhythm, and a late frame only counts for a little more than one.
export class Beat {
    constructor() {
        this.every = 1 / 60;
        this.last = null;
        this.odd = 0;
    }

    // time: what requestAnimationFrame gives. Returns the seconds to move by.
    next(time) {
        const passed = this.last === null ? this.every : (time - this.last) / 1000;
        this.last = time;
        if (passed <= 0) return 0;
        if (passed > this.every * 0.7 && passed < this.every * 1.4) {
            this.odd = 0;
            this.every += (passed - this.every) * 0.04;
            return this.every;
        }
        // a few in a row are not late frames but another rhythm: a 120 Hz screen, or a phone saving power
        this.odd += 1;
        if (this.odd > 4) {
            this.every = Math.min(0.05, Math.max(0.004, passed));
            this.odd = 0;
        }
        return Math.min(passed, this.every * 1.5);
    }
}
