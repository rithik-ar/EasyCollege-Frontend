import React, { useEffect, useMemo, useRef } from 'react';
import { Beat } from '../scene/motion';
import { CatMotion, pathOf } from './catMotion';

const SMEAR = [2, 4]; // frames back: at full speed the last few stay in the eye

// The cat on the roof. It has a secret, and nobody mentions it. isStill: it just sits there
function RoofCat({ isStill }) {
    const svg = useRef(null);
    const start = useMemo(() => new CatMotion().pose(), []);

    useEffect(() => {
        if (isStill) return undefined;
        const find = (name) => [...svg.current.querySelectorAll(name)];
        const [body] = find('.is-body');
        const smears = find('.is-smear');
        const eyes = find('ellipse');
        const [face] = find('.is-face');
        const cat = new CatMotion();
        const past = [];
        const draw = () => {
            const { outline, eyes: at, face: mask, shown, mix, open, turn, rush } = cat.pose();
            const path = pathOf(outline);
            body.setAttribute('d', path);
            past.unshift(path);
            past.length = Math.min(past.length, SMEAR.at(-1) + 1);
            smears.forEach((node, i) => {
                node.style.opacity = rush * (i ? 0.16 : 0.32);
                if (rush && past[SMEAR[i]]) node.setAttribute('d', past[SMEAR[i]]);
            });
            face.style.opacity = shown;
            if (shown) face.setAttribute('d', pathOf(mask));
            const size = 1 + 0.42 * mix;
            eyes.forEach((node, i) => {
                node.setAttribute('transform', `translate(${at[i][0].toFixed(2)} ${at[i][1].toFixed(2)}) rotate(${turn.toFixed(1)}) scale(${size.toFixed(2)} ${(size * open).toFixed(2)})`);
                node.classList.toggle('is-dark', mix > 0.5); // the eyes are shut at that moment
            });
        };
        let frame = 0;
        const beat = new Beat();
        const loop = (time) => {
            cat.step(beat.next(time));
            draw();
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        if (import.meta.env.VITE_DEMO) window.roofCat = { cat, draw, stop: () => cancelAnimationFrame(frame) }; // for the browser checks
        return () => cancelAnimationFrame(frame);
    }, [isStill]);

    return (
        <svg className="cp-cat" viewBox="0 0 34 30" ref={svg}>
            {SMEAR.map(back => <path key={back} className="is-smear" d="" />)}
            <path className="is-body" d={pathOf(start.outline)} />
            <path className="is-face" d="" />
            {start.eyes.map(([x, y], i) => <ellipse key={i} rx="1.15" ry="1.5" transform={`translate(${x} ${y})`} />)}
        </svg>
    );
}

export default RoofCat;
