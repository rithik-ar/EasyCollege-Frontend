import React, { useLayoutEffect, useRef } from 'react';
import { prefersStill } from './prefersStill';

const QUICK = 250; // ms; as in scene/labels.js, which does the same for the figures under the buildings

// A number that can be played with. The true value is there at once, and the old one makes way for it: up when
// it rises, down when it falls. While a + is held the number only changes, so it stays readable.
// text: how it's written, if that isn't the value itself. after: ms, on a page where one switch changes many figures: they
// turn softly and one after the other, down the page
function LiveFigure({ value, tone = 'inherited', suffix = '%', text = `${value}${suffix}`, after }) {
    const box = useRef(null);
    const last = useRef({ value, text, changed: 0 });

    useLayoutEffect(() => {
        const { value: old, text: was, changed } = last.current;
        if (was === text) return;
        const now = performance.now();
        last.current = { value, text, changed: now };
        if (now - changed < QUICK || prefersStill()) return;
        const figure = box.current.firstChild;
        const way = value > old ? 1 : -1;
        const ghost = figure.cloneNode(false);
        ghost.textContent = was;
        ghost.setAttribute('aria-hidden', 'true');
        box.current.append(ghost);
        const easing = 'cubic-bezier(.23, 1, .32, 1)';
        if (after !== undefined) {
            ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${-0.22 * way}em)` }], { duration: 170, delay: after, easing: 'ease-in-out', fill: 'both' }).onfinish = () => ghost.remove();
            figure.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: after + 100, easing: 'ease-out', fill: 'backwards' });
            figure.animate([{ transform: `translateY(${0.26 * way}em)` }, { transform: 'none' }], { duration: 520, delay: after + 100, easing, fill: 'backwards' });
            return;
        }
        ghost.animate([{ opacity: 1 }, { opacity: 0, transform: `translateY(${-0.34 * way}em)` }], { duration: 110, easing: 'ease-out', fill: 'forwards' }).onfinish = () => ghost.remove();
        figure.animate([{ opacity: 0, transform: `translateY(${0.34 * way}em)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing });
    }, [value, text, after]);

    return <span className={`cp-figure is-${tone}`} ref={box}><b>{text}</b></span>;
}

export default LiveFigure;
