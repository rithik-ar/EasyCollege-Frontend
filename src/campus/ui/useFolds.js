// Opening and closing parts of a list, as one movement the browser plays by itself. The page is laid out once, for the
// end, and everything slides there from where it was: what stands below uncovers the part that opens, and closes over the
// one that leaves. Growing a height instead lays out and paints the whole list for every frame, and phones can't keep up.
import { useCallback, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { mix } from '../scene/motion';
import { planSpring } from './planned';
import { prefersStill } from './prefersStill';

const RESPONSE = 0.46;
const AIR = 12; // px below an opened part that was brought into view

// in whole pixels of the screen, as text is drawn, or it would shift by a hair when a movement lets go of it
const topOf = (node) => Math.round(node.getBoundingClientRect().top * window.devicePixelRatio) / window.devicePixelRatio;
const following = (node) => {
    const after = [];
    for (let next = node?.nextElementSibling; next; next = next.nextElementSibling) after.push(next);
    return after;
};
// everything that may have to move: the rows, what comes after the list, and in a row what stands below its drawer. [{ node, row }], row: the one it is in
const partsOf = (list) => [...list.children, ...following(list)].flatMap(row => [{ node: row }, ...following(row.querySelector('.cp-drawer')).map(node => ({ node, row }))]);

// list: a ref to the parent of the rows. The part of a row that opens is a .cp-drawer, with .is-open while it should be there.
// Returns fold(change, { reveal }): change sets the state; reveal: scroll along if the opened part would be out of sight
export function useFolds(list) {
    const finish = useRef(null);
    useEffect(() => () => finish.current?.(), []);
    return useCallback((change, { reveal = false } = {}) => {
        const node = list.current;
        if (!node || prefersStill()) {
            change();
            return;
        }
        const scroller = node.closest('.cp-sheet-body, .cp-scroll');
        const outer = node.closest('.cp-sheet'); // grows and shrinks with a short list
        const parts = partsOf(node);
        // where everything is seen now, also halfway through another movement
        const seen = parts.map(part => topOf(part.node));
        const seenOuter = outer && topOf(outer);
        const scrolled = scroller.scrollTop;
        const before = [...node.querySelectorAll('.cp-drawer.is-open')];
        finish.current?.();
        flushSync(change);
        const after = [...node.querySelectorAll('.cp-drawer.is-open')];
        const leaving = before.filter(drawer => drawer.isConnected && !after.includes(drawer));
        const coming = after.filter(drawer => !before.includes(drawer));
        if (!leaving.length && !coming.length) return;

        // the end: as the page is laid out now, scrolled as far as it needs
        const room = scroller.scrollHeight - scroller.clientHeight;
        if (reveal && coming.length) {
            const [box, frame] = [coming.at(-1).getBoundingClientRect(), scroller.getBoundingClientRect()];
            scroller.scrollTop += Math.min(room - scroller.scrollTop, Math.max(0, box.bottom + AIR - frame.bottom));
        }
        const at = scroller.scrollTop;
        const end = parts.map(part => topOf(part.node));
        const endOuter = outer && topOf(outer);

        // on the way what is leaving still takes its room, until it has been covered
        leaving.forEach(drawer => drawer.classList.add('is-leaving'));
        scroller.scrollTop = at;
        const here = parts.map(part => topOf(part.node));
        const hereOuter = outer && topOf(outer);

        const { points, duration } = planSpring({ from: 0, speed: 0, to: 1, response: RESPONSE });
        const playing = [];
        let slides = null; // one of those that take the whole time
        const slide = (part, from, to) => {
            if (Math.abs(from) < 0.5 && Math.abs(to) < 0.5) return false;
            slides = part.animate(points.map(t => ({ transform: `translateY(${mix(from, to, t).toFixed(4)}px)` })), { duration, fill: 'both' });
            playing.push(slides);
            return true;
        };
        const lift = outer ? [seenOuter - hereOuter, endOuter - hereOuter] : [0, 0];
        const roll = at - scrolled; // it has scrolled already: what is in it starts from where it was
        if (outer) slide(outer, ...lift);
        [...scroller.children].forEach(part => slide(part, roll, 0));
        const ways = new Map(); // from where to where each part goes, by itself
        const moved = parts.filter(({ node: part, row }, i) => {
            const way = [seen[i] - here[i] - lift[0] - roll, end[i] - here[i] - lift[1]];
            ways.set(part, way);
            const [from, to] = row ? way.map((far, k) => far - ways.get(row)[k]) : way; // it goes along with its row
            const isMoving = slide(part, from, to);
            if (isMoving) part.style.zIndex = i + 1; // each one covers what belongs to the ones above it
            part.classList.toggle('is-sliding', isMoving);
            return isMoving;
        }).map(part => part.node);
        coming.forEach(drawer => playing.push(drawer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 50, easing: 'ease-out', fill: 'backwards' })));
        // a tall one stays to be seen until what comes up has nearly covered it, or there would be a gap
        leaving.forEach(drawer => playing.push(drawer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.min(360, 130 + drawer.offsetHeight * 0.6), easing: 'ease-in', fill: 'both' })));

        const done = () => {
            finish.current = null;
            const now = scroller.scrollTop;
            leaving.forEach(drawer => drawer.classList.remove('is-leaving'));
            playing.forEach(animation => animation.cancel());
            moved.forEach(part => {
                part.classList.remove('is-sliding');
                part.style.zIndex = '';
            });
            if (scroller.scrollTop !== now) scroller.scrollTop = now;
        };
        finish.current = done;
        if (slides) slides.onfinish = () => { if (finish.current === done) done(); };
        else done();
    }, [list]);
}
