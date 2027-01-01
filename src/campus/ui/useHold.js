import { useEffect, useRef } from 'react';

const WAIT = 380;   // before a press counts as holding
const REPEAT = 95;
const FASTER = [[24, 32], [9, 55]]; // after so many repeats, this often

// Press once, or hold to keep going. A mouse press counts on the way down; a finger only when it lifts,
// so scrolling past a button never presses it. isLong: a long way to go (a mark out of 50), so holding speeds up
export function useHold(action, disabled, { isLong = false } = {}) {
    const latest = useRef(action);
    const blocked = useRef(disabled);
    const timer = useRef(0);
    const handled = useRef(false);
    const count = useRef(0);
    useEffect(() => {
        latest.current = action;
        blocked.current = disabled;
    });
    useEffect(() => () => clearTimeout(timer.current), []);

    const stop = () => clearTimeout(timer.current);
    const repeat = () => {
        if (blocked.current) return;
        handled.current = true;
        latest.current();
        count.current += 1;
        const faster = isLong && FASTER.find(([after]) => count.current > after);
        timer.current = setTimeout(repeat, faster ? faster[1] : REPEAT);
    };
    return {
        onPointerDown: (event) => {
            if (event.button || blocked.current) return;
            handled.current = false;
            count.current = 0;
            if (event.pointerType === 'mouse') {
                handled.current = true;
                latest.current();
            }
            timer.current = setTimeout(repeat, WAIT);
        },
        onPointerUp: stop,
        onPointerCancel: stop,
        onPointerLeave: (event) => {
            stop();
            if (event.pointerType === 'mouse') handled.current = false;
        },
        onContextMenu: (event) => { if (handled.current) event.preventDefault(); },
        onClick: () => {
            if (!handled.current && !blocked.current) latest.current();
            handled.current = false;
        }
    };
}
