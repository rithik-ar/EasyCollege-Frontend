// The sky keeps the student's own time. It is always dark at the top, where the words are; only the
// horizon really changes. Every colour eases, so it can follow the clock without a visible step.
import { clamp, mix, noise, rgba, whiten } from './motion.js';
import { EDGE } from './edge.js';

/* top, middle, horizon: the sky · hillTop..hillLow, haze: the hills · wallTop, wallLow, roof: buildings
   near: the closest hill · sun · light: [stars, daylight, sun height] */
const NIGHT = { top: [0, 0, 0], middle: [5, 10, 22], horizon: [20, 40, 79], hillTop: [39, 69, 138], hillMid: [16, 36, 76], hillLow: [11, 26, 56], haze: [20, 40, 79], wallTop: [26, 37, 57], wallLow: [14, 21, 36], roof: [38, 52, 78], near: [8, 18, 38], sun: [255, 190, 130], light: [1, 0, 0] };
const KEYFRAMES = [
    [0, NIGHT],
    [290, NIGHT],
    [375, { top: [4, 7, 18], middle: [38, 46, 90], horizon: [204, 140, 116], hillTop: [78, 84, 132], hillMid: [48, 54, 96], hillLow: [30, 38, 72], haze: [138, 98, 104], wallTop: [36, 45, 71], wallLow: [21, 29, 50], roof: [62, 71, 103], near: [18, 25, 48], sun: [255, 200, 140], light: [0.25, 1, 0.05] }],
    [540, { top: [6, 16, 36], middle: [36, 78, 134], horizon: [232, 186, 142], hillTop: [80, 120, 170], hillMid: [50, 86, 136], hillLow: [37, 65, 109], haze: [166, 150, 150], wallTop: [43, 59, 89], wallLow: [27, 40, 65], roof: [74, 94, 130], near: [24, 43, 76], sun: [255, 214, 136], light: [0, 1, 0.42] }],
    [780, { top: [8, 24, 50], middle: [38, 94, 162], horizon: [146, 198, 234], hillTop: [72, 126, 188], hillMid: [44, 88, 148], hillLow: [32, 66, 116], haze: [118, 166, 208], wallTop: [43, 61, 93], wallLow: [27, 41, 68], roof: [76, 98, 136], near: [24, 47, 84], sun: [255, 230, 158], light: [0, 1, 0.95] }],
    [960, { top: [7, 19, 41], middle: [38, 80, 142], horizon: [216, 188, 160], hillTop: [78, 116, 170], hillMid: [48, 82, 134], hillLow: [35, 62, 108], haze: [158, 150, 158], wallTop: [43, 58, 88], wallLow: [27, 39, 64], roof: [74, 92, 128], near: [24, 42, 75], sun: [255, 218, 142], light: [0, 1, 0.5] }],
    [1075, { top: [5, 6, 18], middle: [46, 36, 80], horizon: [214, 118, 92], hillTop: [84, 70, 126], hillMid: [50, 46, 94], hillLow: [31, 33, 68], haze: [134, 78, 98], wallTop: [36, 41, 67], wallLow: [21, 26, 47], roof: [60, 63, 97], near: [18, 21, 45], sun: [255, 182, 118], light: [0.1, 1, 0.1] }],
    [1125, { top: [1, 2, 9], middle: [18, 20, 48], horizon: [74, 60, 108], hillTop: [48, 60, 122], hillMid: [25, 34, 76], hillLow: [16, 25, 56], haze: [50, 48, 92], wallTop: [28, 36, 59], wallLow: [16, 22, 39], roof: [45, 54, 84], near: [11, 18, 40], sun: [255, 170, 130], light: [0.6, 0, 0] }],
    [1175, NIGHT],
    [1441, NIGHT]
];

// minutes: since midnight
export function skyAt(minutes) {
    const next = KEYFRAMES.findIndex(([at]) => at > minutes);
    const [from, a] = KEYFRAMES[next - 1];
    const [to, b] = KEYFRAMES[next];
    const t = (minutes - from) / (to - from);
    const sky = {};
    Object.keys(a).forEach(key => { sky[key] = a[key].map((value, i) => mix(value, b[key][i], t)); });
    return sky;
}

export function easeSky(sky, target, amount) {
    Object.keys(sky).forEach(key => {
        for (let i = 0; i < 3; i++) sky[key][i] += (target[key][i] - sky[key][i]) * amount;
    });
}

const STARS = Array.from({ length: 90 }, (_, i) => ({
    x: noise(i) * 1.3, y: noise(i + 90) * 0.55 * 1.1, size: 0.5 + noise(i + 200) * 0.8, glow: 0.25 + noise(i + 300) * 0.6, phase: noise(i) * 40
}));
const CLOUDS = [[0.08, 0.30, 1.05], [0.47, 0.47, 0.8], [0.72, 0.26, 0.9], [1.02, 0.40, 1.15]];

// One soft dot, stamped for every star: far cheaper than ninety circles a frame
let dot = null;
function starDot() {
    if (dot) return dot;
    dot = document.createElement('canvas');
    dot.width = dot.height = 16;
    const g = dot.getContext('2d');
    g.fillStyle = '#dbeafe';
    g.arc(8, 8, 7, 0, 7);
    g.fill();
    return dot;
}

function cloud(g, x, y, k) {
    g.beginPath();
    g.arc(x - 22 * k, y - 7 * k, 7 * k, Math.PI * 0.5, Math.PI * 1.5);
    g.arc(x - 5 * k, y - 12 * k, 13 * k, Math.PI * 1.12, Math.PI * 1.86);
    g.arc(x + 15 * k, y - 8 * k, 8 * k, Math.PI * 1.4, Math.PI * 0.5);
    g.closePath();
    g.fill();
}

// A crescent as one shape: the outer disc minus an offset inner one, so whatever is behind shows through
export function crescent(g, x, y, outer, inner, dx, dy) {
    const distance = Math.hypot(dx, dy);
    const turn = Math.atan2(dy, dx);
    const half = Math.acos((outer * outer + distance * distance - inner * inner) / (2 * outer * distance));
    const ix = x + dx;
    const iy = y + dy;
    const angle = (side) => Math.atan2(y + outer * Math.sin(turn + side) - iy, x + outer * Math.cos(turn + side) - ix);
    g.beginPath();
    g.arc(x, y, outer, turn + half, turn - half + Math.PI * 2);
    g.arc(ix, iy, inner, angle(-half), angle(half), true);
    g.fill();
}

// frame: { W, H, ground, top (where the words end), camera, time, still, calm, desktop, short }
export function drawSky(g, sky, frame, sun, moon) {
    const { W, H, ground, top, camera, time, still, desktop, short, calm } = frame;
    const [stars, day] = sky.light;

    const gradient = g.createLinearGradient(0, EDGE, 0, ground);
    gradient.addColorStop(0, rgba(sky.top));
    gradient.addColorStop(0.45, rgba(sky.middle));
    gradient.addColorStop(1, rgba(sky.horizon));
    g.fillStyle = gradient;
    g.fillRect(0, 0, W, ground + 1);

    if (stars > 0.02) {
        const stamp = starDot();
        STARS.forEach(star => {
            const x = (((star.x * W - camera * 0.03) % W) + W) % W;
            const y = star.y * ground;
            const twinkle = still || calm ? 1 : 0.75 + 0.25 * Math.sin(time * 0.7 + star.phase);
            g.globalAlpha = stars * mix(0.3, 1, clamp((y - top) / 8, 0, 1)) * star.glow * twinkle;
            const across = star.size * 16 / 7;
            g.drawImage(stamp, x - across / 2, y - across / 2, across, across);
        });
        g.globalAlpha = 1;
    }

    if (day > 0.01) {
        // The sun crosses from left to right behind the hills, so the roofs can cover it
        const size = desktop ? 21 : short ? 11 : 15;
        const x = W * sun.x;
        const y = Math.max(top + size + 7, mix(ground - H * 0.07, Math.min(top + (desktop ? 60 : 34), ground - H * 0.1), sun.y));
        const reach = size * (desktop ? 13 : 11);
        const glow = g.createRadialGradient(x, y, size * 0.6, x, y, reach);
        glow.addColorStop(0, rgba(sky.sun, 0.4 * day));
        glow.addColorStop(0.3, rgba(sky.sun, 0.15 * day));
        glow.addColorStop(1, rgba(sky.sun, 0));
        g.fillStyle = glow;
        g.fillRect(x - reach, y - reach, reach * 2, Math.min(reach * 2, ground - y + reach));
        g.globalAlpha = day;
        g.fillStyle = rgba(sky.sun);
        g.beginPath();
        g.arc(x, y, size, 0, 7);
        g.fill();

        if (!calm) {
            g.fillStyle = rgba(whiten(sky.sun, 0.55));
            g.globalAlpha = day * 0.2;
            const span = W * 1.4;
            CLOUDS.forEach(([along, height, scale]) => {
                const drift = still ? 0 : time * 2.6;
                const cx = (((along * span + drift - camera * 0.05) % span) + span) % span - W * 0.2;
                cloud(g, cx, mix(top, ground, height), scale * (desktop ? 2 : 1));
            });
        }
        g.globalAlpha = 1;
    }

    if (moon.show * stars > 0.01) {
        g.globalAlpha = moon.show * stars;
        g.fillStyle = '#e6eeff';
        const x = W * (desktop ? 0.9 : 0.84);
        if (desktop) crescent(g, x, moon.y, 17, 15, -7, -4.5);
        else crescent(g, x, moon.y, 12, 10.6, -5, -3.2);
        g.globalAlpha = 1;
    }
}

// Whatever is on screen (sunlight, the profile's room, a darkened week) turns into the plain sky towards the top
// edge, where the status bar takes over. part: less of it while the campus is still opening and isn't up there yet
export function drawEdge(g, sky, { x = 0, y = 0, w }, part = 1) {
    const reach = EDGE + 64;
    const fade = g.createLinearGradient(0, 0, 0, reach);
    [[0, 1], [EDGE / reach, 1], [0.3, 0.72], [0.5, 0.42], [0.75, 0.12], [1, 0]].forEach(([at, alpha]) => fade.addColorStop(at, rgba(sky.top, alpha * part)));
    g.fillStyle = fade;
    g.fillRect(x, y, w, reach - y);
}

export const sunAlong = (minutes, desktop) => {
    const t = clamp((minutes - 360) / 740, 0, 1);
    return desktop ? mix(0.3, 0.86, t) : mix(0.24, 0.8, t);
};
