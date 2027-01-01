import React, { useLayoutEffect, useRef } from 'react';
import LiveFigure from './LiveFigure';
import { prefersStill } from './prefersStill';
import { usePresence } from './usePresence';

const OUT = 260; // ms until the other figure has gone back into the real one
// The arrow and the figure: how far back towards the real one they start and end, and when they come and go. The figure is
// drawn in first and the arrow after it, so they go the way they came
const PARTS = [
    { away: -9, come: { duration: 380, delay: 80 }, go: { duration: 190, delay: 60 } },
    { away: -22, come: { duration: 500, delay: 100 }, go: { duration: 240 } }
];

// Comes out of the real figure and goes back into it. Turned round halfway it goes on from where it is
function slide(group, isOn, isNew) {
    [...group.children].forEach((part, i) => {
        const { away, come, go } = PARTS[i];
        const gone = { opacity: 0, transform: `translateX(${away}px)` };
        const { opacity, transform } = getComputedStyle(part);
        const from = isNew ? gone : { opacity, transform };
        part.getAnimations().forEach(animation => animation.cancel());
        if (isOn) part.animate([from, { opacity: 1, transform: 'none' }], { ...come, delay: isNew ? come.delay : 0, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'backwards' });
        else part.animate([from, gone], { ...go, easing: 'cubic-bezier(.45, 0, .55, 1)', fill: 'both' });
    });
}

// A figure, and what it would become: 72%, then 72 → 74%. The real one never leaves its place, it only steps back, and the
// other one comes out of it. Everything a what-if changes is said this way; lit is only what was pressed.
// tone: the colour it has now, tried out or not. unit: stands behind the last of the two
function Becomes({ real, now, isOn, tone = 'inherited', unit = '%' }) {
    const [isThere, isLeaving] = usePresence(isOn, OUT);
    const last = useRef([now, tone]); // keeps its figure while it fades
    if (isOn) last.current = [now, tone];
    const [value, colour] = last.current;
    const isStill = useRef(isOn); // already so when the page opened: it's just there
    if (!isOn) isStill.current = false;
    const group = useRef(null);
    const before = useRef({ isOn, node: null });
    useLayoutEffect(() => {
        const { isOn: was, node } = before.current;
        before.current = { isOn, node: group.current };
        if (was !== isOn && group.current && !prefersStill()) slide(group.current, isOn, node !== group.current);
    }, [isOn]);
    return (
        <span className={`cp-becomes is-${tone}${isOn ? ' is-on' : ''}`}>
            <span className="cp-real">{real}</span>
            {isThere && (
                <span ref={group} className={`cp-would is-${colour}${isLeaving ? ' is-leaving' : ''}${isStill.current ? ' is-still' : ''}`} data-unit={unit}>
                    <i className="cp-to">→</i><span className="cp-next"><LiveFigure value={Number(value)} text={String(value)} /><i className="cp-unit">{unit}</i></span>
                </span>
            )}
            <i className="cp-unit">{unit}</i>
        </span>
    );
}

export default Becomes;
