import React, { useLayoutEffect, useRef } from 'react';
import { prefersStill } from './prefersStill';

// Text whose old words leave while the new ones arrive, so a heading is never blank and never doubled.
// quiet: the page is the same, only the words changed, so they don't travel.
// way: 1 or -1, walking sideways to the next or the previous one: the words go along
function SwapText({ as = 'span', children, quiet, way = 0, className, ...rest }) {
    const Tag = as;
    const ref = useRef(null);
    const before = useRef(null);
    const text = String(children ?? '');

    useLayoutEffect(() => {
        const node = ref.current;
        const old = before.current;
        before.current = text;
        if (old === null || old === text || prefersStill()) return;
        if (old.trim()) {
            const ghost = node.cloneNode(false);
            ghost.textContent = old;
            ghost.removeAttribute('aria-live');
            ghost.setAttribute('aria-hidden', 'true');
            Object.assign(ghost.style, { position: 'absolute', left: 0, right: 0, margin: 0, top: `${node.offsetTop}px` });
            node.parentNode.append(ghost);
            ghost.animate([{ opacity: 1 }, { opacity: 0, transform: way ? `translateX(${-22 * way}px)` : 'none' }],
                { duration: way ? 140 : quiet ? 90 : 110, easing: way ? 'cubic-bezier(.4, 0, .9, 1)' : 'ease-out', fill: 'forwards' }).onfinish = () => ghost.remove();
        }
        if (way) {
            node.animate([{ opacity: 0, transform: `translateX(${22 * way}px)` }, { opacity: 1, offset: 0.55 }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 80, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' });
            return;
        }
        node.animate(
            quiet ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
            { duration: quiet ? 160 : 300, delay: quiet ? 50 : 105, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }
        );
    }, [text, quiet, way]);

    return <Tag ref={ref} className={className} {...rest}>{text}</Tag>;
}

export default SwapText;
