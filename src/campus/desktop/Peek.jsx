import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useScene, useSceneHover } from '../shell/SceneContext';
import { usePresence } from '../ui/usePresence';

const WAIT = 140; // ms of standing still on something before its card opens; moving on to the next one is instant
const UNDER_BAR = 72; // px

// What's behind a number: point at a building or a hill and a small card opens over it, or beside it where the sky is
// too low.
// about(id): { title, facts: [[label, value, tone]], note } or null for nothing to say. The page also shows all
// of this after a click, so nothing depends on finding it.
function Peek({ about }) {
    const { placeAt } = useScene();
    const [id, setId] = useState(null);
    const [shown, setShown] = useState(null);
    const timer = useRef(0);
    const card = useRef(null);
    const isOpen = useRef(false);

    useSceneHover(useCallback((next, byPointer) => {
        clearTimeout(timer.current);
        if (next === null || !byPointer) {
            timer.current = setTimeout(() => { isOpen.current = false; setId(null); }, 60);
            return;
        }
        timer.current = setTimeout(() => { isOpen.current = true; setId(next); }, isOpen.current ? 0 : WAIT);
    }, []));
    useEffect(() => () => clearTimeout(timer.current), []);

    const found = id === null ? null : about(id);
    if (found && id !== shown?.id) setShown({ id, ...found });
    const [isHere, isLeaving] = usePresence(Boolean(found), 120);

    useLayoutEffect(() => {
        const node = card.current;
        const at = shown && placeAt(shown.id);
        if (!node || !at) return;
        const room = node.offsetParent.clientWidth;
        const half = node.offsetWidth / 2;
        const above = at.top - node.offsetHeight - 6;
        const fits = above >= UNDER_BAR;
        const way = at.x + at.half + node.offsetWidth + 26 > room ? -1 : 1;
        const x = fits ? Math.min(room - half - 16, Math.max(half + 16, at.x)) : at.x + way * (at.half + half + 12);
        node.style.translate = `${Math.round(x - half)}px ${Math.round(fits ? above : UNDER_BAR + 6)}px`;
        node.style.transformOrigin = fits ? `${at.x - x + half}px 100%` : `${way > 0 ? 0 : 100}% 70%`;
    }, [shown, placeAt, isHere]);

    if (!isHere || !shown) return null;
    const facts = found?.facts || shown.facts;
    return (
        <div className={isLeaving ? 'cp-peek is-leaving' : 'cp-peek'} ref={card} aria-hidden="true">
            <b>{shown.title}</b>
            <dl>{facts.map(([label, value, tone]) => <div key={label}><dt>{label}</dt><dd className={tone ? `is-${tone}` : undefined}>{value}</dd></div>)}</dl>
            {shown.note && <p>{shown.note}</p>}
        </div>
    );
}

export default Peek;
