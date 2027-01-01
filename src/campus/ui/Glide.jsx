import React, { useLayoutEffect, useRef } from 'react';
import { prefersStill } from './prefersStill';

const FREE = 110; // ms: what goes is on its way by then, and the others follow it

// A line of words and figures. When one comes in or goes, the others slide to their new place.
// id: what the line is about. When that changes nothing slides, it's another line (and phone/walk.js moves it).
// mustFit: when there's no room for all of it the line is-full, and its style says what gives way
function Glide({ as = 'p', id, mustFit, children, ...rest }) {
    const Tag = as;
    const line = useRef(null);
    const last = useRef({ id, places: new Map() });
    const running = useRef(new Map());
    useLayoutEffect(() => {
        const node = line.current;
        if (mustFit) {
            node.classList.remove('is-full');
            node.classList.toggle('is-full', node.scrollWidth > node.clientWidth + 1);
        }
        const places = new Map([...node.children].map(part => [part, part.offsetLeft]));
        const before = last.current;
        last.current = { id, places };
        if (before.id !== id || prefersStill()) return;
        places.forEach((x, part) => {
            const moved = (before.places.get(part) ?? x) - x;
            if (!moved) return;
            // still sliding from the last time: go on from where it is seen, and at once
            const old = running.current.get(part);
            const isSliding = old?.playState === 'running';
            const by = moved + (isSliding ? new DOMMatrix(getComputedStyle(part).transform).m41 : 0);
            old?.cancel();
            running.current.set(part, part.animate([{ transform: `translateX(${by}px)` }, { transform: 'none' }], { duration: 460, delay: moved > 0 && !isSliding ? FREE : 0, easing: 'cubic-bezier(.32, .72, 0, 1)', fill: 'backwards' }));
        });
    });
    return <Tag ref={line} {...rest}>{children}</Tag>;
}

export default Glide;
