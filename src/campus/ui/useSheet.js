// How a sheet or dialog moves: up from the bottom on a phone (and it can be caught, dragged and flicked away), a small
// zoom in the middle of a desktop. The browser plays the way there and back by itself (planned.js); only a finger that
// holds it moves it directly. It is one spring either way, so it can change its mind at any point.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { clamp } from '../scene/motion';
import { dimEdge, setFloor } from '../scene/edge';
import { planSpring, springAt } from './planned';
import { prefersStill } from './prefersStill';

const DARK = 0.62;  // how far the page behind it goes dark
const FLICK = 0.5;  // px per ms
const PEEK = 2;     // px of it that are on the screen before it starts, so that it is painted by then

// onRest: it has arrived and lies still
export function useSheet({ isOpen, desktop, onClose, onClosed, onRest }) {
    const sheet = useRef(null);
    const scrim = useRef(null);
    const drag = useRef(null);
    const events = useRef(null);
    useLayoutEffect(() => { events.current = { onClose, onClosed, onRest }; });

    // x: 0 out of sight, 1 open. v: how fast, for when a finger lets go of it
    const motion = useRef({ x: 0, v: 0, spring: null, playing: [] }).current;
    const tools = useRef(null);
    useLayoutEffect(() => {
        const looks = () => {
            const height = sheet.current.offsetHeight;
            return [
                [sheet.current, desktop ? x => ({ transform: `translate(-50%, -50%) scale(${(0.96 + 0.04 * x).toFixed(4)})`, opacity: clamp(x, 0, 1) })
                    : x => ({ transform: `translateY(${((1 - x) * height).toFixed(2)}px)` })],
                [scrim.current, x => ({ opacity: DARK * clamp(x, 0, 1) })]
            ];
        };
        const now = () => (motion.playing.length ? springAt(motion.spring, (motion.playing[0].currentTime || 0) / 1000) : motion);
        const stop = () => {
            motion.playing.forEach(animation => animation.cancel());
            motion.playing = [];
        };
        // directly there: held by a finger, or at one end
        const put = (x, v = 0) => {
            Object.assign(motion, { x, v });
            looks().forEach(([node, look]) => Object.assign(node.style, look(x)));
            stop();
        };
        const rest = (x) => {
            put(x);
            if (x) {
                events.current.onRest?.();
                return;
            }
            dimEdge(0);
            setFloor(false);
            events.current.onClosed();
        };
        const go = (to, response) => {
            if (prefersStill()) {
                dimEdge(to * DARK);
                if (!desktop) setFloor(Boolean(to));
                rest(to);
                return;
            }
            const { x, v } = now();
            motion.spring = { from: x, speed: v, to, response };
            const { points, duration } = planSpring(motion.spring);
            const before = motion.playing;
            motion.playing = looks().map(([node, look]) => node.animate(points.map(look), { duration, fill: 'both' }));
            before.forEach(animation => animation.cancel());
            motion.playing[0].onfinish = () => rest(to);
            dimEdge(to * DARK, true);
            if (!desktop && to) setFloor(true);
        };
        tools.current = { now, put, go, height: () => sheet.current.offsetHeight };
    }, [desktop, motion]);

    useLayoutEffect(() => {
        const { put, go, height } = tools.current;
        const response = isOpen ? (desktop ? 0.32 : 0.48) : (desktop ? 0.24 : 0.38);
        if (!isOpen || motion.x > 0 || motion.playing.length || prefersStill()) {
            go(Number(isOpen), response);
            return undefined;
        }
        // It is laid out and painted at the edge of the screen first and starts after that. Otherwise the beginning of the
        // movement is over by the time there is something to see
        put(PEEK / height());
        let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => go(1, response)); });
        return () => cancelAnimationFrame(frame);
    }, [isOpen, desktop, motion]);

    useEffect(() => () => {
        motion.playing.forEach(animation => animation.cancel());
        dimEdge(0);
        setFloor(false);
    }, [motion]);

    function release(liftedAt) {
        const held = drag.current;
        if (!held) return;
        drag.current = null;
        // a finger that rested before letting go isn't a flick
        const path = held.path.filter(([time]) => liftedAt - time < 120);
        const [first, last] = [path[0], path.at(-1)];
        const speed = last && last[0] > first[0] ? (last[1] - first[1]) / (last[0] - first[0]) : 0;
        motion.v = -speed * 1000 / held.height; // it goes on as fast as the finger was
        if (speed > FLICK || (speed > -0.2 && motion.x < 0.6)) events.current.onClose();
        else tools.current.go(1, 0.42);
    }
    const grab = {
        onPointerDown: (event) => {
            if (desktop || event.button) return;
            const { x } = tools.current.now();
            tools.current.put(x);
            drag.current = { y: event.clientY, from: x, height: tools.current.height(), path: [] };
            event.currentTarget.setPointerCapture(event.pointerId);
        },
        onPointerMove: (event) => {
            const held = drag.current;
            if (!held) return;
            const moved = event.clientY - held.y;
            held.path.push([event.timeStamp, moved]);
            while (held.path.length > 2 && event.timeStamp - held.path[0][0] > 90) held.path.shift();
            // pulling up past the top gives a little, then resists
            const x = moved < 0 ? held.from + (-moved / held.height) * 0.12 : held.from - moved / held.height;
            tools.current.put(x);
            dimEdge(DARK * clamp(x, 0, 1));
        },
        onPointerUp: (event) => release(event.timeStamp),
        onPointerCancel: (event) => release(event.timeStamp)
    };
    return { sheet, scrim, grab };
}
