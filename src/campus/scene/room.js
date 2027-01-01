// The student's room: where the profile lives on a phone (phone/Room.jsx). Drawn 100 x 120 units.
import { mix, noise, rgba } from './motion.js';
import { crescent, drawEdge } from './sky.js';

const BOOKS = ['#3b5a96', '#25375c', '#6f8fc9', '#2d4577', '#c9d8f5', '#34507f', '#1f2f50', '#5273ad', '#e2b84f', '#2b3f69'];
const PANES = ['#a9cbff', '#a9cbff', '#f0d27c', '#f3b0b0'];

function view(g, sky, alpha, time, box) {
    box('#0a1222', 56.5, 37.5, 33, 37);
    box('#2c3b5a', 57, 38, 32, 36);
    g.save();
    g.beginPath();
    g.rect(58.4, 39.4, 29.2, 33);
    g.clip();
    const outside = g.createLinearGradient(0, 39, 0, 73);
    outside.addColorStop(0, rgba(sky.middle));
    outside.addColorStop(1, rgba(sky.horizon));
    g.fillStyle = outside;
    g.fillRect(58, 39, 30, 34);
    g.fillStyle = '#dbeafe';
    for (let i = 0; i < 13; i++) {
        g.globalAlpha = alpha * sky.light[0] * (0.4 + 0.5 * Math.abs(Math.sin(time * 0.6 + i)));
        g.fillRect(59 + noise(i + 7) * 28, 40 + noise(i + 41) * 15, 0.35, 0.35);
    }
    g.globalAlpha = alpha;
    if (sky.light[0] > 0.5) {
        g.fillStyle = '#e6eeff';
        crescent(g, 81, 46, 2.1, 1.9, -1, -0.7);
    } else if (sky.light[1] > 0.5) {
        g.fillStyle = rgba(sky.sun);
        g.beginPath();
        g.arc(80, mix(58, 46, sky.light[2]), 2.3, 0, 7);
        g.fill();
    }
    g.fillStyle = rgba(sky.hillTop);
    g.beginPath();
    g.moveTo(58, 68);
    g.quadraticCurveTo(62, 58, 65.5, 61);
    g.quadraticCurveTo(68, 64, 71, 59);
    g.quadraticCurveTo(75, 52, 79, 60);
    g.quadraticCurveTo(83, 55, 88, 63);
    g.lineTo(88, 73);
    g.lineTo(58, 73);
    g.fill();
    for (let b = 0; b < 4; b++) {
        const x = 60 + b * 7;
        const h = 6 + (b * 37) % 4;
        box('#0b1428', x, 72.5 - h, 5, h);
        for (let q = 0; q < 6; q++) {
            box(noise(b * 9 + q) > 0.3 ? PANES[b] : '#050914', x + 0.9 + (q % 2) * 1.9, 72.5 - h + 1 + Math.floor(q / 2) * 1.7, 1.2, 1);
        }
    }
    g.restore();
    box('#2c3b5a', 72.6, 39, 0.9, 34);
    box('#2c3b5a', 58, 54, 30, 0.9);
    box('#3a4c71', 55.5, 74, 35, 1.6);
}

function shelf(g, box) {
    box('#33456a', 8, 50.4, 38, 1.5);
    box('#0b1325', 8, 51.9, 38, 1);
    let x = 10;
    BOOKS.forEach((colour, i) => {
        const w = 1.9 + (i * 7 % 3) * 0.55;
        const h = 7 + (i * 5 % 4) * 1.05;
        g.save();
        if (i === BOOKS.length - 1) { // the last one leans
            g.translate(x + 0.8, 50.4);
            g.rotate(-0.16);
            box(colour, 0, -h, w, h);
        } else {
            box(colour, x, 50.4 - h, w, h);
            box('rgba(255,255,255,.16)', x + 0.5, 50.4 - h + 1.6, w - 1, 0.5);
        }
        g.restore();
        x += w + 0.28;
    });
    box('#4c6699', 38.3, 46.6, 4.6, 3.8);
    g.fillStyle = '#2f7a5a';
    [[-0.7, 5], [-0.25, 6.5], [0.2, 6.2], [0.65, 4.8]].forEach(([lean, length]) => {
        g.save();
        g.translate(40.6, 46.8);
        g.rotate(lean);
        g.beginPath();
        g.ellipse(0, -length / 2, 1, length / 2, 0, 0, 7);
        g.fill();
        g.restore();
    });
}

function desk(g, time, box, { left, right }) {
    const top = g.createLinearGradient(0, 0, 100, 0);
    top.addColorStop(0, '#5b6d93');
    top.addColorStop(0.35, '#7d86a0');
    top.addColorStop(1, '#2b3a58');
    g.fillStyle = top;
    g.fillRect(left, 95, right - left, 2.4);
    box('#17223a', left, 97.4, right - left, 12);

    const lamplight = g.createLinearGradient(0, 73, 0, 95);
    lamplight.addColorStop(0, 'rgba(255,224,150,.62)');
    lamplight.addColorStop(1, 'rgba(255,214,132,.10)');
    g.fillStyle = lamplight;
    g.beginPath();
    g.moveTo(23, 74.5);
    g.lineTo(32.4, 74.5);
    g.lineTo(43, 95);
    g.lineTo(13, 95);
    g.fill();
    g.strokeStyle = '#c3d2ee';
    g.lineWidth = 0.9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(14, 94.4);
    g.lineTo(16.8, 81);
    g.lineTo(26, 71.6);
    g.stroke();
    box('#c3d2ee', 10.6, 94, 7, 1);
    g.fillStyle = '#e6eeff';
    g.beginPath();
    g.moveTo(25, 69.8);
    g.lineTo(30, 69.8);
    g.lineTo(33.4, 75);
    g.lineTo(22.2, 75);
    g.fill();
    box('#ffe7ae', 23, 74.8, 9.6, 0.8);

    box('#0a1120', 47.6, 80, 20, 13.6);
    const screen = g.createLinearGradient(0, 81, 0, 92.6);
    screen.addColorStop(0, '#3f7ff0');
    screen.addColorStop(1, '#1c4aa8');
    g.fillStyle = screen;
    g.fillRect(48.5, 80.9, 18.2, 11.8);
    [4, 6, 3, 7, 5].forEach((h, i) => box('rgba(255,255,255,.85)', 50.4 + i * 3, 90.8 - h, 1.7, h));
    box('#a9b9d8', 45.2, 93.8, 24.8, 1.2);

    box('#dbe8ff', 76, 89.4, 5, 5.6);
    g.strokeStyle = '#dbe8ff';
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(81.4, 92, 1.6, -1.4, 1.4);
    g.stroke();
    g.strokeStyle = 'rgba(219,232,255,.35)';
    g.lineWidth = 0.6;
    g.beginPath();
    for (let k = 0; k < 2; k++) {
        g.moveTo(77.6 + k * 1.8, 88);
        g.quadraticCurveTo(76.8 + k * 1.8 + Math.sin(time * 1.2 + k) * 0.8, 86, 77.8 + k * 1.8, 83.6);
    }
    g.stroke();
    box('#3b5a96', 85, 93.2, 11, 1.8);
    box('#c9d8f5', 86, 91.6, 9.4, 1.6);
    box('#e2b84f', 85.4, 90.2, 9, 1.4);
}

// k: size of one unit. withShelf: left out on short screens, where the name sits over it. area: how far the wall and the
// desk go on, { left, top, right, bottom } in units
function drawRoom(g, sky, x, y, k, alpha, time, withShelf, area) {
    const box = (colour, bx, by, w, h) => {
        g.fillStyle = colour;
        g.fillRect(bx, by, w, h);
    };
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    g.scale(k, k);
    g.beginPath();
    g.rect(area.left, area.top, area.right - area.left, area.bottom - area.top);
    g.clip();
    box('#111b30', area.left, area.top, area.right - area.left, area.bottom - area.top);
    const glow = g.createRadialGradient(27, 70, 2, 30, 68, 66);
    glow.addColorStop(0, `rgba(255,214,132,${mix(0.3, 0.5, sky.light[0])})`);
    glow.addColorStop(0.35, `rgba(214,170,110,${mix(0.1, 0.2, sky.light[0])})`);
    glow.addColorStop(1, 'rgba(10,16,32,0)');
    g.fillStyle = glow;
    g.fillRect(area.left, area.top, area.right - area.left, area.bottom - area.top);
    g.translate(0, 12);
    g.save();
    g.translate(0, 3);
    view(g, sky, alpha, time, box);
    g.restore();
    if (withShelf) {
        g.save();
        g.translate(0, 14.5);
        shelf(g, box);
        g.restore();
    }
    desk(g, time, box, area);
    g.restore();
}

// All of the profile's upper part, from the status bar down to its list. ground: where the list begins
// beyond: { left, right, top } how much further the canvas reaches than the screen, for while the room is still small
export function drawProfile(g, sky, { W, ground, tall, time, beyond }) {
    const from = -beyond.left;
    const wide = W + beyond.left + beyond.right;
    g.fillStyle = '#000';
    g.fillRect(from, -beyond.top, wide, ground + 8 + beyond.top);
    const k = Math.max(W * 1.04 / 100, (ground + 16) / 120);
    const x = W / 2 - 50 * k;
    const y = ground + 4 - 120 * k;
    drawRoom(g, sky, x, y, k, 1, time, tall, { left: (from - x) / k, top: (-beyond.top - y) / k, right: (W + beyond.right - x) / k, bottom: 120 });
    const fade = g.createLinearGradient(0, ground - 46, 0, ground + 6);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, '#000');
    g.fillStyle = fade;
    g.fillRect(from, ground - 46, wide, 54);
    // the name stands on this
    const words = g.createLinearGradient(0, 0, 0, 130);
    words.addColorStop(0, 'rgba(4,8,18,.88)');
    words.addColorStop(0.62, 'rgba(4,8,18,.42)');
    words.addColorStop(1, 'rgba(4,8,18,0)');
    g.fillStyle = words;
    g.fillRect(from, -beyond.top, wide, 130 + beyond.top);
    drawEdge(g, sky, { x: from, y: -beyond.top, w: wide });
}
