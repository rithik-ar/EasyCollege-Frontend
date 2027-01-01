// The phone's timetable, from a day to the week and back: the day's classes fold up into their column and open
// out into the list again, so it's plain that they are the same classes. The two views are separate pages, so
// the one that goes leaves behind where everything stood, and the one that comes moves on from there. Each class
// is carried by a card in its colour, and its name and percentage fly with it from one view's place to the other's.
import { bezier } from '../ui/bezier';
import { prefersStill } from '../ui/prefersStill';

// Long enough to follow, and it starts gently: a move that jumps off is over before the eye has found it
const TIME = 640;
const CURVE = [0.5, 0.04, 0.14, 1];
const EASE = `cubic-bezier(${CURVE})`;
const eased = bezier(...CURVE);
const STEPS = 40; // points on the way of a percentage
const HANDOVER = 0.75; // the real words take over here, still moving, so the swap can't be seen
const SOFT = 'cubic-bezier(.23, 1, .32, 1)';
const FRESH = 400; // ms the old places are worth moving from

let left = null; // { at, to, day, classes: { id: { box, name, share } }, days: [box], button: box }

// Where the line under one of the two words of phone/Views.jsx goes
export const lineUnder = (views, view) => {
    const word = views.querySelector(`[data-view=${view}] > span`);
    return { x: word.offsetLeft, width: word.offsetWidth };
};

const boxOf = (node) => node.getBoundingClientRect();
const cellOf = (item) => item.querySelector('.cp-cell') || item; // in the week, what is seen of a class
const labelOf = (name) => name.querySelector('.cp-dayword') || name;
// the days after the open one are pushed aside with a transform of their own, which a move has to keep
const ownPlace = (node) => {
    const own = getComputedStyle(node).transform;
    return own === 'none' ? '' : own;
};
const classesIn = (page) => [...page.querySelectorAll('[data-class]')];
const daysIn = (page) => [...page.querySelectorAll('.cp-dayname, .cp-days button')];

// the two things a row and a cell both say
const WORDS = { name: '.cp-what > b, .cp-cell-full > b', share: '.cp-what .cp-becomes:not(.is-on), .cp-what .cp-next, .cp-cell-full > small' };
const wordBox = (node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return range.getBoundingClientRect();
};

// Just before the switch. to: 'week' or 'day'. day: the index of the day that folds
export function leaveView(node, to, day) {
    const page = node?.closest('.cp-page');
    if (!page || prefersStill()) return;
    const flying = document.querySelectorAll('.cp-fold-card'); // tapped again halfway: go on from there
    const classes = {};
    classesIn(page).filter(item => Number(item.dataset.day) === day).forEach(item => {
        const place = { box: boxOf(cellOf(item)) };
        Object.entries(WORDS).forEach(([part, where]) => {
            const word = item.querySelector(where);
            if (word) place[part] = wordBox(word);
            if (word && part === 'name') place.text = word.textContent;
        });
        classes[item.dataset.class] = place;
    });
    flying.forEach(card => { classes[card.dataset.for] = { ...classes[card.dataset.for], box: boxOf(card) }; });
    document.querySelectorAll('.cp-fold-word').forEach(word => { classes[word.dataset.for] = { ...classes[word.dataset.for], [word.dataset.part]: wordBox(word) }; });
    // What moves on is drawn by the view that comes, so it goes from this one the moment that has it: any sooner and
    // there is a blink with neither. The rest fades on top.
    // Put back shortly after: tapped again quickly, this same page is what comes back.
    const hide = () => {
        const gone = [...classesIn(page).filter(item => classes[item.dataset.class]), ...daysIn(page), ...page.querySelectorAll('.cp-views, .cp-days > i')];
        gone.forEach(item => { item.style.visibility = 'hidden'; });
        page.style.zIndex = 1;
        setTimeout(() => {
            gone.forEach(item => { item.style.visibility = ''; });
            page.style.zIndex = '';
        }, 160);
    };
    left = { hide, at: performance.now(), to, day, classes, days: daysIn(page).map(name => boxOf(labelOf(name))), button: boxOf(page.querySelector('.cp-views')) };
}

const slide = (node, from, options = {}) => {
    const to = boxOf(labelOf(node));
    const own = ownPlace(node);
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    return node.animate([{ transform: `translate(${x}px, ${y}px) ${own}` }, { transform: own || 'none' }], { duration: TIME, easing: EASE, fill: 'backwards', ...options });
};
const light = (node, delay = 0) => node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, delay, easing: 'ease-out', fill: 'backwards' });
const appear = (node, { delay = 0, duration = 300, x = 0, y = 0 } = {}) => {
    const own = ownPlace(node);
    return node.animate([{ opacity: 0, transform: `translate(${x}px, ${y}px) ${own}` }, { opacity: 1, transform: own || 'none' }], { duration, delay, easing: SOFT, fill: 'backwards' });
};

// A word goes along with its row or cell and finds its place in there on the way. The percentage walks round the
// name, never across: out to the side and then up on the way to the week, down and then back under it on the way to
// the day. All of that is done well before the end, so the last part is one move for everything in a class. One path
// for the whole of it: moves stacked on one another are each rounded to the screen's pixels on their own, and that trembles
const soft = (share) => { const t = Math.min(1, Math.max(0, share)); return t * t * (3 - 2 * t); };
const TOGETHER = [0, 0.6]; // the share of the time in which a name finds its place
const FIRST = [0, 0.4];
const THEN = [0.2, 0.6];
function pathOf(far, along, size, whenX, whenY) {
    return Array.from({ length: STEPS + 1 }, (_, i) => {
        const time = i / STEPS;
        const rest = 1 - eased(time);
        const left = ([start, end]) => 1 - soft((time - start) / (end - start));
        const x = along.x * rest + (far.x - along.x) * left(whenX);
        const y = along.y * rest + (far.y - along.y) * left(whenY);
        return { transform: `translate(${x.toFixed(3)}px, ${y.toFixed(3)}px) scale(${(1 + (size - 1) * left(TOGETHER)).toFixed(4)})` };
    });
}

// The view that comes. Returns what stops it, or undefined if there is nothing to move on from
export function enterView(node, isWeek, tones) {
    const from = left;
    if (!from || from.to !== (isWeek ? 'week' : 'day') || performance.now() - from.at > FRESH) return undefined;
    from.hide();
    const page = node.closest('.cp-page');
    const app = node.closest('.cp-app');
    document.querySelectorAll('.cp-fold-layer').forEach(old => old.remove());
    // this page has its own way in, instead of the usual one
    page.getAnimations({ subtree: true }).forEach(animation => { if (animation.animationName) animation.finish(); });

    const layer = document.createElement('div');
    layer.className = 'cp-fold-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    app.append(layer);
    const base = boxOf(layer);
    const running = [];

    classesIn(page).forEach(item => {
        const start = from.classes[item.dataset.class];
        const mine = Number(item.dataset.day) === from.day;
        if (!mine) return; // another day: see below
        if (!start) {
            running.push(appear(item, { delay: TIME * .4 }));
            return;
        }
        const end = boxOf(cellOf(item));
        const card = document.createElement('i');
        card.className = 'cp-fold-card';
        card.dataset.for = item.dataset.class;
        Object.assign(card.style, { left: `${end.left - base.left}px`, top: `${end.top - base.top}px`, width: `${end.width}px`, height: `${end.height}px`, background: tones(item.dataset.class) });
        layer.append(card);
        const there = `translate(${start.box.left - end.left}px, ${start.box.top - end.top}px) scale(${start.box.width / end.width}, ${start.box.height / end.height})`;
        running.push(card.animate([{ transform: there }, { transform: 'none' }], { duration: TIME, easing: EASE, fill: 'both' }));
        // a row is words on black, a cell is a coloured block: one takes over from the other on the way
        running.push(card.animate(isWeek ? [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.85 }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 0.8, offset: 0.25 }, { opacity: 0, offset: 0.8 }, { opacity: 0 }], { duration: TIME, easing: 'linear', fill: 'both' }));
        // what everything in the class goes along with: a cell's corner, or the name of a row
        let along = isWeek ? { x: start.box.left - end.left, y: start.box.top - end.top } : null;
        Object.entries(WORDS).forEach(([part, where]) => {
            const word = item.querySelector(where);
            const source = start[part];
            if (!word || !source?.width) return;
            const target = wordBox(word);
            const look = getComputedStyle(word.querySelector('.cp-figure') || word); // that one has the colour
            const copy = document.createElement('span');
            copy.className = 'cp-fold-word';
            copy.dataset.for = item.dataset.class;
            copy.dataset.part = part;
            const text = document.createElement('span');
            text.textContent = word.textContent;
            copy.append(text);
            Object.assign(copy.style, { left: `${target.left - base.left}px`, top: `${target.top - base.top}px`, lineHeight: `${target.height}px`,
                fontSize: look.fontSize, fontWeight: look.fontWeight, color: look.color, opacity: item.classList.contains('is-over') ? 0.5 : 1 });
            layer.append(copy);
            const size = source.height / target.height;
            const far = { x: source.left - target.left, y: source.top - target.top };
            if (part === 'name' && !isWeek) {
                along = far;
                running.push(copy.animate([{ transform: `translate(${far.x}px, ${far.y}px)` }, { transform: 'none' }], { duration: TIME, easing: EASE, fill: 'both' }));
                // a name that gets longer opens out with its card
                const cut = start.text === word.textContent ? -4 : Math.max(-4, target.width - source.width / size);
                running.push(text.animate([{ transform: `scale(${size})`, clipPath: `inset(-4px ${cut}px -4px 0)` }, { transform: 'none', clipPath: 'inset(-4px -4px -4px 0)' }], { duration: TIME, easing: EASE, fill: 'both' }));
            } else {
                running.push(copy.animate(pathOf(far, along || far, size, ...(part === 'name' ? [TOGETHER, TOGETHER] : isWeek ? [FIRST, THEN] : [THEN, FIRST])), { duration: TIME, easing: 'linear', fill: 'both' }));
            }
            const { opacity } = copy.style;
            running.push(word.animate([{ opacity: 0 }, { opacity: 0, offset: HANDOVER }, { opacity: 1, offset: HANDOVER }, { opacity: 1 }], TIME));
            running.push(copy.animate([{ opacity }, { opacity, offset: HANDOVER }, { opacity: 0, offset: HANDOVER }, { opacity: 0 }], { duration: TIME, fill: 'both' }));
        });
        // the row or cell itself comes along, so nothing in it moves past anything else
        if (along) running.push(item.animate([{ transform: `translate(${along.x}px, ${along.y}px)` }, { transform: 'none' }], { duration: TIME, easing: EASE }));
        running.push(item.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: HANDOVER }, { opacity: 1 }], TIME));
    });

    // the day names walk to their new places
    daysIn(page).forEach((name, i) => { if (from.days[i]) running.push(slide(name, from.days[i])); });
    // Day or Week: the line crosses over right under the finger, then the two words give way to the ones in the new
    // place. They don't fly there: they are bare words, and there are classes in between
    const views = page.querySelector('.cp-views');
    if (views && from.button) {
        const copy = views.cloneNode(true);
        Object.assign(copy.style, { position: 'absolute', zIndex: 2, margin: 0, left: `${from.button.left - base.left}px`, top: `${from.button.top - base.top}px` });
        layer.append(copy);
        const was = lineUnder(views, isWeek ? 'day' : 'week');
        const is = lineUnder(views, isWeek ? 'week' : 'day');
        running.push(copy.firstChild.animate([{ transform: `translateX(${was.x}px) scaleX(${was.width / is.width})` }, { transform: `translateX(${is.x}px)` }], { duration: 240, easing: 'cubic-bezier(.32, .72, 0, 1)' }));
        running.push(copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, delay: 150, easing: 'ease-out', fill: 'both' }));
        running.push(light(views, TIME * .5));
    }

    if (isWeek) {
        // the other days open up on either side, the nearest first
        page.querySelectorAll('.cp-slot, .cp-class').forEach(cell => {
            const day = cell.dataset.day === undefined ? parseInt(cell.style.gridColumn, 10) - 2 : Number(cell.dataset.day);
            if (day === from.day && cell.dataset.class) return;
            const away = day - from.day;
            running.push(appear(cell, { delay: TIME * .25 + Math.abs(away) * 40, duration: 340, x: Math.sign(away) * -12 }));
        });
        page.querySelectorAll('.cp-opened, .cp-nowmark').forEach(part => running.push(light(part, TIME * .25)));
        page.querySelectorAll('.cp-ring').forEach(ring => running.push(light(ring, TIME * .7))); // once its cell has its size
        page.querySelectorAll('.cp-time').forEach(time => running.push(appear(time, { delay: TIME * .4 })));
        page.querySelectorAll('.cp-weekpanel > :not(.cp-line), .cp-weekpanel .cp-title').forEach(part => running.push(appear(part, { delay: TIME * .25, duration: 320, y: 8 })));
    } else {
        page.querySelectorAll('.cp-days > i, .cp-sticky .cp-link, .cp-free').forEach(part => running.push(light(part, TIME * .6)));
    }

    const stop = () => {
        layer.remove();
        running.forEach(animation => animation.cancel());
    };
    const timer = setTimeout(() => layer.remove(), TIME + 10);
    return () => {
        clearTimeout(timer);
        stop();
    };
}
