// The phone's own bars carry on the page, top and bottom.
//
// Chrome on Android colours the top from the theme-color tag. For the bottom, a page asks to be drawn behind the
// gesture bar (viewport-fit=cover), and then there is nothing to colour. The same tag makes the page shrink for
// the keyboard, so what's being typed stays in sight. Only set while the new look is up: the current one isn't
// laid out for it. Everything that stands at the bottom keeps clear with env(safe-area-inset-bottom).
//
// iPhones colour the top from whatever is fixed along the page's top edge,
// so a strip lies there in the sky's own top colour.
// Safari only picks the strip if it is position: fixed, full width, over 10px tall, one plain colour, and can be
// touched. A layer over the whole screen (like .cp-app) would lock in the first colour it ever had.
// The bottom works the same way: a strip in the page's black, or in a sheet's colour while one stands there. It has to
// be there always, because Safari keeps the last colour it saw (coming in through the popup left its navy behind).
//
// Some bars take no colour from a page at all: Chrome's on iPhones, and Chrome's on Android in its dark theme (it only
// follows theme-color in the light one). There the page meets them halfway, see barColours and ui/Bars.jsx.
import { rgba } from './motion.js';

const LEAVE = 2000; // ms
export const EDGE = 12; // px: the strip, and the part of the sky under it that is exactly its colour

const DARK = 0.62;       // how far an open sheet darkens the page (ui/useSheet.js)
const ANDROID = 'width=device-width, initial-scale=1.0, viewport-fit=cover, interactive-widget=resizes-content';
const SHEET = '#0f1624'; // as .cp-sheet and .lk-dialog

// The bars that keep their own colour, in the dark theme. A light bar can't be met: it would take a white sky.
// iPhone: measured on a screenshot (December 2026). Android: Chromium's baseline_neutral_10; phones that tint their
// colours after the wallpaper keep it within a few shades of that
const OWN = [
    { is: agent => /CriOS\//.test(agent), top: '53, 55, 57', foot: '20, 20, 21' },
    { is: agent => /Android/.test(agent) && /Chrome\//.test(agent) && !/SamsungBrowser|OPR|EdgA|Firefox|; wv\)/.test(agent), top: '31, 31, 31', foot: '31, 31, 31' }
];

// Does the page already reach down behind the phone's own gesture bar?
let probe = null;
function isBehind() {
    if (!probe) {
        probe = document.createElement('div');
        Object.assign(probe.style, { position: 'fixed', visibility: 'hidden', bottom: 0, height: 'env(safe-area-inset-bottom)' });
        document.body.append(probe);
    }
    return probe.offsetHeight > 0;
}

const ownBar = () => OWN.find(({ is }) => is(navigator.userAgent));

// "top|foot" as rgb numbers, either one empty if it needs nothing, or null
export function barColours() {
    const own = ownBar();
    const { innerWidth, innerHeight, screen } = window;
    if (!own || innerHeight < innerWidth || !window.matchMedia('(prefers-color-scheme: dark)').matches) return null;
    if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null; // installed: no bars
    // A page that is nearly as tall as the screen lies behind the bars, and they take its colour (Chrome's coming "glass" bar)
    if (innerHeight > screen.height * 0.9) return null;
    return `${own.top}|${isBehind() ? '' : own.foot}`;
}

function newStrip(side) {
    const element = document.createElement('div');
    element.setAttribute('aria-hidden', 'true');
    Object.assign(element.style, { position: 'fixed', zIndex: 20001, [side]: 0, left: 0, right: 0, height: `${EDGE}px` });
    if (ownBar()) element.style.display = 'none'; // nobody samples it there, it would only lie over the fade
    document.body.append(element);
    return element;
}

let strip = null;
let floor = null;    // the strip along the bottom
let hasSheet = false; // a sheet stands on it
let theme = null; // the theme-color tag, and what it last said
let told = '';
let top = [0, 0, 0];
let dim = 0;
let isSlow = false;

function paint() {
    if (!strip) return;
    const shade = (amount) => rgba(top.map(channel => channel * (1 - amount)));
    strip.style.transition = isSlow ? 'background-color .32s ease-out' : '';
    strip.style.backgroundColor = shade(dim);
    // Chrome redraws its own toolbar for every new value, so a sheet changes it once, halfway, not on every frame
    const tag = shade(dim > DARK / 2 ? DARK : 0);
    if (tag === told) return;
    told = tag;
    theme.setAttribute('content', tag);
    // what Safari falls back to, before it has found the strip
    document.documentElement.style.backgroundColor = tag;
}

// Android: the page reaches down behind the gesture bar. Before the strip, so nothing is resized once the campus stands
export function reachEdges() {
    const viewport = document.querySelector('meta[name="viewport"]');
    const before = viewport.content;
    if (/Android/.test(navigator.userAgent)) viewport.content = ANDROID;
    return () => { viewport.content = before; };
}

const paintFloor = () => { if (floor) floor.style.backgroundColor = hasSheet ? SHEET : '#000'; };

// Black before it goes, or its colour would stay in Safari's bars
function dropStrip(element, after) {
    element.style.backgroundColor = '#000';
    setTimeout(() => element.remove(), after);
}

// Top and bottom, for as long as the new look is up. Returns what takes them away again
export function layStrip(colour) {
    strip = newStrip('top');
    floor ??= newStrip('bottom');
    paintFloor();
    top = colour;
    theme = document.createElement('meta');
    theme.name = 'theme-color';
    document.head.append(theme);
    told = '';
    paint();
    return () => {
        dropStrip(strip, LEAVE);
        strip = null;
        theme.remove();
        document.documentElement.style.backgroundColor = '';
        if (hasSheet) return; // it takes the floor with it
        dropStrip(floor, LEAVE);
        floor = null;
    };
}

export function setEdge(colour) {
    if (colour.every((channel, i) => Math.round(channel) === Math.round(top[i]))) return;
    top = [...colour];
    paint();
}

// A sheet darkens the page behind it by this much, status bar included. slowly: along with a sheet on its way
export function dimEdge(amount, slowly = false) {
    if (amount === dim) return;
    dim = amount;
    isSlow = slowly;
    paint();
}

// Is a sheet standing on the bottom edge? Over the current look, which has no strips, it brings its own
export function setFloor(isUp) {
    if (isUp === hasSheet) return;
    hasSheet = isUp;
    if (isUp) floor ??= newStrip('bottom');
    paintFloor();
    if (isUp || strip) return;
    dropStrip(floor, 300);
    floor = null;
}
