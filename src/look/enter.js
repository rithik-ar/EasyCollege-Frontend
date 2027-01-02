// The way from the current look into the new one. What gets pressed shows the campus in small, and that opens into the
// real campus (campus/scene/opening.js) while the current page makes way for it. App.jsx keeps both looks on the
// screen until it stands. The button on the new home page goes the same way back. With reduced motion, and from the
// profile, one look replaces the other through black.
import { useSyncExternalStore } from 'react';
import { prefersStill } from '../campus/ui/prefersStill';
import { adoptAnswers, giveBack } from './handover';
import { setLook } from './look';

const listeners = new Set();
const changed = () => listeners.forEach(listener => listener());
const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

// ---- the new look is a download of its own, fetched once it's on offer so that it's there when it's pressed ----

let campus = { App: null, error: null };
let running = null;

export function loadCampus() {
    if (campus.App) return Promise.resolve();
    running ??= import('../campus/CampusApp').then(
        (module) => { campus = { App: module.default, error: null }; },
        (error) => {
            campus = { App: null, error };
            throw error;
        }
    ).finally(() => {
        running = null;
        changed();
    });
    return running;
}
export const useCampus = () => useSyncExternalStore(subscribe, () => campus);

// ---- going in ----

let way = null;        // { to: 'new' or 'old', ... } while the campus opens or closes
let isHeld = false;    // the popup stays where it is until its picture has turned into the campus
let isGoing = false;
let arrived = Promise.resolve();

export const currentWay = () => way;
export const useIsHeld = () => useSyncExternalStore(subscribe, () => isHeld);
export const isEntering = () => isGoing || way !== null;
// Work that can wait does, so that nothing gets in the way of the campus while it opens
export const whenArrived = () => arrived;

const nextFrame = () => new Promise(done => { requestAnimationFrame(() => setTimeout(done)); });

function hold(on) {
    isHeld = on;
    changed();
}

// The small campus as opening.js wants it. Its buildings carry data-house, a street that can run out of room data-street
function measure(picture) {
    const box = picture.getBoundingClientRect();
    const walls = [...picture.querySelectorAll('[data-house]')];
    const end = picture.querySelector('[data-street]')?.getBoundingClientRect().right ?? box.right;
    const { minutes, sunX, sunY } = picture.dataset;
    const houses = walls.map(wall => {
        const { left, top, width } = wall.getBoundingClientRect();
        return { x: left, top, w: width, alpha: Math.min(1, Math.max(0, (end - left - width / 2) / width)) };
    });
    return {
        end, x: box.left, y: box.top, w: box.width, h: box.height, radius: Math.min(box.height / 2, parseFloat(getComputedStyle(picture).borderTopLeftRadius) || 0),
        ground: Math.min(box.bottom, ...walls.map(wall => wall.getBoundingClientRect().bottom)),
        houses, minutes: Number(minutes) || 0, sun: sunX ? { x: Number(sunX), y: Number(sunY) } : null
    };
}

// Everything on the page before and after this element. Nothing for the popup and the menu, which lie over the page
function around(element) {
    const above = [];
    const below = [];
    const main = element.closest('main');
    if (!main) return { above, below };
    for (let node = element; node !== main; node = node.parentElement) {
        for (let other = node.previousElementSibling; other; other = other.previousElementSibling) above.push(other);
        for (let other = node.nextElementSibling; other; other = other.nextElementSibling) below.push(other);
    }
    return { above: [...above, ...document.querySelectorAll('.navbar')], below };
}

const pageParts = () => [...document.querySelectorAll('.navbar, main')];

// how far the campus's edges have moved out: what's above goes up with one, what's below goes down with the other. The last
// of it goes out, because iPhones show the page behind the browser's own bar too, where the campus can't cover it
const moveAside = ({ above, below }, parts) => (up, down, gone) => {
    above.forEach(part => { part.style.translate = `0 ${-up}px`; });
    below.forEach(part => { part.style.translate = `0 ${down}px`; });
    parts.forEach(part => { part.style.opacity = 1 - gone; });
};

function newWay(picture) {
    const { above, below } = around(picture);
    const page = pageParts();
    page.forEach(part => { part.inert = true; });
    const parts = above.length ? [...above, ...below] : page;
    // the scrollbar goes with the page; until then its place is kept, or everything would hop sideways
    const bar = window.innerWidth - document.documentElement.clientWidth;
    const { style } = document.body;
    if (bar > 0) {
        Object.assign(style, { overflow: 'hidden', paddingRight: `${bar}px` });
        document.querySelectorAll('.navbar').forEach(nav => { nav.style.right = `${bar}px`; });
    }
    parts.forEach(part => part.classList.add('lk-aside'));
    let arrive;
    arrived = new Promise(done => { arrive = done; });
    return {
        to: 'new',
        picture: measure(picture),
        // the campus has taken the picture's place
        covered() {
            if (!picture.closest('main')) picture.style.visibility = 'hidden';
            hold(false);
        },
        aside: moveAside({ above, below }, parts),
        // the current page is gone
        end() {
            Object.assign(style, { overflow: '', paddingRight: '' });
            way = null;
            if (isHeld) hold(false);
            arrive();
        }
    };
}

// pressed: the button. picture: the small campus it belongs to, if it isn't one itself
export async function enterNewLook(pressed, picture = pressed) {
    if (isEntering()) return;
    isGoing = true;
    const canMove = !prefersStill() && localStorage.getItem('campus_calm') !== 'on';
    // the words leave at once and only the picture stays, while the new look is being built behind it
    if (canMove) (picture.closest('.lk-dialog') || picture).dataset.opens = '';
    await Promise.all([loadCampus().catch(() => { /* LookBoundary explains */ }), canMove && nextFrame()]);
    adoptAnswers();
    if (canMove && campus.App && picture.isConnected) {
        way = newWay(picture);
        isHeld = Boolean(picture.closest('.lk-dialog'));
    }
    isGoing = false;
    setLook('new');
    changed();
}

// ---- and back ----

function newWayBack() {
    let parts = [];
    let aside = () => { /* until the strip is found */ };
    return {
        to: 'old',
        // The current home page stands behind the campus: the strip on it, in sight, as opening.js wants it. Or null
        lookFor() {
            const picture = document.querySelector('.try-strip');
            if (!picture) return null;
            const over = picture.getBoundingClientRect().bottom + 24 - window.innerHeight;
            if (over > 0) window.scrollBy({ top: over + window.innerHeight * 0.15, behavior: 'instant' });
            const { above, below } = around(picture);
            pageParts().forEach(part => { part.inert = true; });
            parts = [...above, ...below];
            parts.forEach(part => part.classList.add('lk-aside'));
            aside = moveAside({ above, below }, parts);
            return measure(picture);
        },
        aside: (...all) => aside(...all),
        // The buildings that came stay: the strip shows them instead of its own. draw(canvas, where it is on the screen)
        land(draw) {
            const street = document.querySelector('.try-strip [data-street]');
            const stand = document.createElement('canvas');
            draw(stand, street.getBoundingClientRect());
            street.append(stand);
            street.dataset.drawn = '';
            window.addEventListener('resize', () => {
                stand.remove();
                delete street.dataset.drawn;
            }, { once: true });
        },
        end() {
            pageParts().forEach(part => { part.inert = false; });
            parts.forEach(part => {
                part.classList.remove('lk-aside');
                Object.assign(part.style, { translate: '', opacity: '' });
            });
            way = null;
        }
    };
}

// From the button on the new home page. What is known of the student goes along, so the page it closes into is there at once
export function goBack() {
    if (isEntering()) return;
    const canMove = !prefersStill() && localStorage.getItem('campus_calm') !== 'on';
    if (giveBack() && canMove) way = newWayBack();
    setLook('old');
    changed();
}
