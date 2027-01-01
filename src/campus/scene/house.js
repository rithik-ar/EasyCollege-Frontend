// One building: a course. Drawn in its own coordinates, standing on y = 0, 15 units per window column
// and 19 per floor.
import { mix, noise, rgba, whiten } from './motion.js';

export const COLUMN = 15;
export const FLOOR = 19;
export const BASE = 44; // the ground floor with its door

export const TONES = { safe: [96, 165, 250], last: [234, 179, 8], risk: [248, 98, 98], none: [126, 144, 176] };

export const widthOf = (columns) => columns * COLUMN + COLUMN;
export const heightOf = (lift, floors) => BASE + FLOOR * floors * Math.min(1, Math.max(0, lift));

export const newWindow = (seed) => ({
    x: 0, y: -46, tx: 0, ty: -46, alpha: 0, light: 0, half: 0, halfTo: 0, dash: 0, dashTo: 0,
    bright: 0.8 + 0.2 * noise(seed), curtain: noise(seed * 1.7 + 3), at: 0, on: 0, lit: 0, part: undefined
});

function roof(g, sky, kind, w, h) {
    g.fillStyle = rgba(sky.wallTop);
    if (kind === 0) {
        g.fillRect(8, -h - 13, 16, 10);
        g.fillStyle = '#22304a';
        g.fillRect(7, -h - 14.5, 18, 2.2);
    } else if (kind === 1) {
        g.fillRect(w - 26, -h - 11, 18, 8);
        g.strokeStyle = '#33425f';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(16, -h - 3);
        g.lineTo(16, -h - 17);
        g.moveTo(12, -h - 13);
        g.lineTo(20, -h - 13);
        g.stroke();
    } else {
        g.beginPath();
        g.arc(w / 2, -h - 3, 10, Math.PI, 0);
        g.fill();
        g.fillStyle = '#22304a';
        g.fillRect(w / 2 - 0.7, -h - 18, 1.4, 5);
    }
}

// The dashed outline: where the roof really is while trying things out, or how high it could still get
function outline(g, b, zoom, alpha) {
    const { w, h, ghost } = b;
    g.globalAlpha = alpha * b.ghostAlpha * 0.9;
    g.strokeStyle = '#c9dafa';
    g.lineWidth = 1.2 / zoom;
    g.setLineDash([3.5 / zoom, 3 / zoom]);
    g.beginPath();
    if (ghost > h) {
        g.moveTo(1, -h - 3);
        g.lineTo(1, -ghost);
        g.lineTo(w - 1, -ghost);
        g.lineTo(w - 1, -h - 3);
    } else {
        g.moveTo(1, -ghost);
        g.lineTo(w - 1, -ghost);
    }
    g.stroke();
    g.setLineDash([]);
}

// opts: { zoom, time, mirrored (its reflection), open (0..1, how far we've walked up to it), part (the one picked), others (how bright the rest stays) }
export function drawHouse(g, b, sky, { zoom, time, mirrored, open, part, others = 0.5 }) {
    const { w, h, tone, alpha } = b;
    const awake = b.dim;
    const detailed = !mirrored && zoom > 0.95;

    g.globalAlpha = alpha;
    g.fillStyle = '#070b14';
    g.fillRect(w, -h + 4, 6, h - 4);
    const wall = g.createLinearGradient(0, -h, 0, 0);
    wall.addColorStop(0, rgba(sky.wallTop));
    wall.addColorStop(1, rgba(sky.wallLow));
    g.fillStyle = wall;
    g.fillRect(0, -h, w, h);
    g.fillStyle = rgba(sky.roof);
    g.fillRect(-2, -h - 3, w + 4, 4);
    g.fillStyle = '#0a101c';
    g.fillRect(-2, -h + 1, w + 8, 1);
    if (!mirrored) {
        roof(g, sky, b.order % 3, w, h);
        if (b.ghostAlpha > 0.02) outline(g, b, zoom, alpha);
    }

    const lit = rgba(whiten(tone, 0.62));
    const deep = rgba(whiten(tone, 0.25));
    b.windows.forEach(win => {
        if (win.alpha < 0.02 || win.y - 3 < -h + 2 || win.x + 10 > w - 2) return;
        const x = win.x + (mirrored ? Math.sin(time * 1.3 - win.y * 0.05) * 1.1 : 0);
        const y = win.y;
        // Up close, the mark being changed stands out from the others
        const focus = open > 0.01 && win.part !== undefined ? mix(1, win.part === part ? 1 : others, open) : 1;
        const shown = alpha * win.alpha;
        g.globalAlpha = shown;
        g.fillStyle = '#060a12';
        g.fillRect(x, y, 10, 12);
        if (win.light > 0.01) {
            const top = 6 * win.half;
            g.globalAlpha = shown * win.light * win.bright * awake * focus * (mirrored ? 0.8 : 1);
            g.fillStyle = lit;
            g.fillRect(x, y + top, 10, 12 - top);
            if (detailed && win.half < 0.1) {
                g.globalAlpha = shown * win.light * 0.5 * focus * awake;
                g.fillStyle = deep;
                if (win.curtain < 0.3) g.fillRect(x, y, 3.4, 12);
                else if (win.curtain < 0.5) g.fillRect(x, y, 10, 4);
            }
        }
        g.globalAlpha = shown;
        if (detailed) {
            g.fillStyle = '#0d1422';
            g.fillRect(x + 4.6, y, 0.8, 12);
            g.fillRect(x, y + 4, 10, 0.7);
            g.fillStyle = '#2a3956';
            g.fillRect(x - 1, y + 12, 12, 1.1);
        }
        if (win.dash > 0.02 && !mirrored) {
            g.globalAlpha = shown * win.dash * (0.4 + 0.6 * awake);
            g.strokeStyle = '#b9cdf0';
            g.lineWidth = Math.max(0.9, 0.8 / zoom);
            g.setLineDash([2, 1.6]);
            g.strokeRect(x - 1.3, y - 1.3, 12.6, 14.6);
            g.setLineDash([]);
        }
    });

    const middle = w / 2;
    g.globalAlpha = alpha;
    g.fillStyle = '#22304a';
    g.fillRect(middle - 13, -25, 26, 2.5);
    g.fillStyle = '#060a12';
    g.fillRect(middle - 8, -20, 16, 20);
    g.globalAlpha = alpha * b.door * awake;
    g.fillStyle = rgba(whiten(tone, 0.5), 0.9);
    g.fillRect(middle - 8, -20, 7.4, 20);
    g.fillRect(middle + 0.6, -20, 7.4, 20);
    g.globalAlpha = alpha;
    if (!mirrored) {
        g.fillStyle = '#0d1422';
        g.fillRect(middle - 8, -9, 16, 0.8);
    }
    g.globalAlpha = 1;
}
