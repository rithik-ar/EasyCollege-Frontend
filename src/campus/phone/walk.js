// Walking from one open course to the next on a phone. The page stays where it is and only what is really different
// moves: words and figures leave and arrive in the direction of the walk, like the campus above them, and rows the other
// course doesn't have fade. Whatever reads the same in both stays still.
//
// Words carry data-walk with a name that is the same in every course; rows carry data-walk-row.
import { useCallback, useLayoutEffect, useRef } from 'react';
import { prefersStill } from '../ui/prefersStill';

const OUT = { duration: 140, easing: 'cubic-bezier(.4, 0, .9, 1)', fill: 'forwards' };
const IN = { duration: 420, delay: 80, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'backwards' };
const SHIFT = { duration: 420, easing: 'cubic-bezier(.32, .72, 0, 1)' };
const FAR = 22;    // px that words travel
const NEAR = 9;    // and a mark inside its own box

const textOf = (node) => (node instanceof HTMLInputElement ? node.value : node.textContent);

function placeIn(body, node) {
    let left = 0;
    let top = 0;
    for (let at = node; at && at !== body; at = at.offsetParent) {
        left += at.offsetLeft;
        top += at.offsetTop;
    }
    return { left, top };
}

// The page as it is now: a copy of it, and where every word is
function read(body) {
    const copy = body.cloneNode(true);
    copy.querySelectorAll('.cp-walked').forEach(node => node.remove());
    const typed = [...body.querySelectorAll('input')].filter(input => !input.closest('.cp-walked'));
    copy.querySelectorAll('input').forEach((input, i) => { input.value = typed[i].value; });
    copy.classList.add('cp-walked');
    copy.setAttribute('aria-hidden', 'true');
    copy.inert = true;
    const live = [...body.querySelectorAll('[data-walk]')].filter(node => !node.closest('.cp-walked'));
    const words = new Map([...copy.querySelectorAll('[data-walk]')].map((node, i) => [node.dataset.walk, { node, text: textOf(node), ...placeIn(body, live[i]) }]));
    const rows = [...copy.querySelectorAll('[data-walk-row]')];
    const list = body.querySelector('ol');
    return { copy, words, rows, list: list?.offsetTop ?? 0, scrolled: list?.scrollTop ?? 0 };
}

export function useWalk(code) {
    const body = useRef(null);
    const before = useRef(null);

    // way: 1 to the next course, -1 to the one before. Called just before the course changes
    const leave = useCallback((way) => {
        if (body.current && !prefersStill()) before.current = { way, ...read(body.current) };
    }, []);

    useLayoutEffect(() => {
        const was = before.current;
        const here = body.current;
        before.current = null;
        if (!was || !here) return;
        const { way, copy } = was;
        here.querySelectorAll('.cp-walked').forEach(node => node.remove());
        const list = here.querySelector('ol');
        const rows = [...here.querySelectorAll('[data-walk-row]')];
        const words = [...here.querySelectorAll('[data-walk]')];
        const places = new Map(words.map(node => [node, placeIn(here, node)]));
        const moved = list ? was.list - list.offsetTop : 0;

        // the old page lies over the new one, invisible but for the words that go
        here.append(copy);
        const oldList = copy.querySelector('ol');
        if (oldList) oldList.scrollTop = was.scrolled;
        const goes = (node, far) => {
            node.style.visibility = 'visible';
            return node.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: far ? `translateX(${-far * way}px)` : 'none' }], OUT);
        };
        const comes = (node, far) => node.animate([{ opacity: 0, transform: `translateX(${far * way}px)` }, { opacity: 1, offset: 0.55 }, { opacity: 1, transform: 'none' }], IN);

        if (moved) {
            list.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], SHIFT);
            oldList?.animate([{ transform: 'none' }, { transform: `translateY(${-moved}px)` }], SHIFT); // its marks stay in their boxes
        }
        words.forEach(node => {
            const old = was.words.get(node.dataset.walk);
            was.words.delete(node.dataset.walk);
            node.getAnimations().forEach(animation => animation.cancel());
            const row = node.closest('[data-walk-row]');
            if (row && rows.indexOf(row) >= was.rows.length) return; // comes in with its row
            if (old && old.text === textOf(node)) {
                const aside = row ? 0 : old.left - places.get(node).left;
                if (aside) node.animate([{ transform: `translateX(${aside}px)` }, { transform: 'none' }], SHIFT);
                return;
            }
            if (node instanceof HTMLInputElement) {
                // the box stays, the mark in it changes. Text in the middle of a box moves by half of its indent
                if (old) goes(old.node, NEAR);
                const { color } = getComputedStyle(node);
                node.animate([{ color: 'transparent', textIndent: `${2 * NEAR * way}px` }, { color, offset: 0.55 }, { color, textIndent: '0px' }], IN);
                return;
            }
            if (old) goes(old.node, FAR);
            comes(node, FAR);
        });
        was.words.forEach((old, name) => { if (!name.startsWith('row')) goes(old.node, FAR); });
        was.rows.slice(rows.length).forEach(row => goes(row, 0));
        rows.forEach((row, i) => {
            row.getAnimations().forEach(animation => animation.cancel());
            if (i >= was.rows.length) row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 90 + (i - was.rows.length) * 35, easing: 'ease-out', fill: 'backwards' });
        });
        const timer = setTimeout(() => copy.remove(), OUT.duration + 40);
        return () => {
            clearTimeout(timer);
            copy.remove();
        };
    }, [code]);

    return [body, leave];
}
