import React, { useLayoutEffect, useRef } from 'react';
import { clamp, mix } from '../scene/motion';
import { drawProfile } from '../scene/room';
import { useScene } from '../shell/SceneContext';
import { planSpring, springAt } from '../ui/planned';
import { prefersStill } from '../ui/prefersStill';
import Bars from '../ui/Bars';

const LETTER = 16;     // px: the radius of the letter it grows out of
const SMALL = 0.8;     // the size the room starts at
const OPENS = 0.66;    // seconds, more or less, for all of it to come to rest. The screen is covered well before that
const CLOSES = 0.54;
const PAST = 1.12;     // the circle goes on past the farthest corner, so its edge leaves the screen instead of creeping up to it

// The profile on a phone: a room that opens out of the student's letter and closes back into it. It lies over the page it
// was opened from, which stays as it was underneath. One spring carries all of it, so a tap halfway turns it round from
// where it is.
//
// The browser plays the movement by itself (ui/planned.js), and it only gets things to do that cost a phone nothing: the
// opening is a round window that is scaled up, and the room behind it is scaled the other way at the same time, so it
// stands still. A real mask (clip-path) of this size has to be drawn anew for every frame, which phones can't keep up with.
//
// It is always there, waiting inside the letter (Shell.jsx), so nothing is left to build when it opens.
function Room({ isOpen, isBehind, startsOpen, small, big, children }) {
    const { every, cover } = useScene();
    const layer = useRef(null);
    const dim = useRef(null);
    const window_ = useRef(null); // the round window
    const inside = useRef(null);  // everything in the room, as large as the screen
    const picture = useRef(null);
    const canvas = useRef(null);
    const sight = useRef(null);   // the part of the page the picture shows in
    const list = useRef(null);
    const go = useRef(null);

    useLayoutEffect(() => {
        const app = layer.current.closest('.cp-app');
        const g = canvas.current.getContext('2d');
        let spring = { from: Number(startsOpen), speed: 0, to: Number(startsOpen), response: OPENS };
        let playing = [];
        let place = null;
        let drawn = -1;

        const find = () => {
            const box = app.getBoundingClientRect();
            const letter = app.querySelector('.cp-me').getBoundingClientRect();
            return { x: Math.round(letter.left + letter.width / 2 - box.left), y: Math.round(letter.top + letter.height / 2 - box.top), width: box.width, height: box.height };
        };
        const measure = () => {
            const { x, y, width, height } = find();
            const reach = Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) * PAST);
            Object.assign(window_.current.style, { left: `${x - reach}px`, top: `${y - reach}px`, width: `${2 * reach}px`, height: `${2 * reach}px` });
            Object.assign(inside.current.style, { left: `${reach - x}px`, top: `${reach - y}px`, width: `${width}px`, height: `${height}px`, transformOrigin: `${x}px ${y}px` });
            picture.current.style.transformOrigin = `${x}px ${y}px`;

            const ground = sight.current.offsetHeight;
            const ratio = Math.min(2.5, window.devicePixelRatio || 1);
            // while it is small, the screen shows this much more of the wall around it
            const [left, right, top] = [x, width - x, y].map(distance => Math.ceil(distance * (1 / SMALL - 1)) + 4);
            const [wide, high] = [width + left + right, ground + 8 + top];
            Object.assign(canvas.current, { width: Math.round(wide * ratio), height: Math.round(high * ratio) });
            Object.assign(canvas.current.style, { left: `${-left}px`, top: `${-top}px`, width: `${wide}px`, height: `${high}px` });
            place = { x, y, width, height, ground, reach, ratio, beyond: { left, right, top }, tall: height >= 680 };
            drawn = -1;
        };

        // how everything looks at t: 0 inside the letter, 1 open
        const shrunk = (t) => mix(LETTER, place.reach, t * (0.65 + 0.35 * t)) / place.reach;
        const arrived = (t) => clamp((t - 0.35) / 0.6, 0, 1);
        const parts = [
            [window_.current, t => ({ transform: `scale(${shrunk(t).toFixed(5)})` })],
            [inside.current, t => ({ transform: `scale(${(1 / shrunk(t)).toFixed(5)})` })],
            [picture.current, t => ({ transform: `scale(${mix(SMALL, 1, t).toFixed(5)})` })],
            [list.current, t => ({ opacity: arrived(t), transform: `translateY(${(26 * (1 - arrived(t))).toFixed(2)}px)` })],
            [dim.current, t => ({ opacity: 0.5 * t })]
        ];
        const now = () => (playing.length ? springAt(spring, (playing[0].currentTime || 0) / 1000) : { x: spring.to, v: 0 });
        const stop = () => {
            playing.forEach(animation => animation.cancel());
            playing = [];
        };
        // still, at one end or the other
        const rest = (t) => {
            spring = { from: t, speed: 0, to: t, response: OPENS };
            parts.forEach(([node, look]) => Object.assign(node.style, look(t)));
            window_.current.classList.toggle('is-whole', t === 1);
            stop();
        };
        go.current = (to) => {
            if (to === spring.to) return;
            if (!playing.length && Object.entries(find()).some(([key, value]) => place[key] !== value)) measure();
            if (to) drawn = -1; // it may be evening by now
            const { x, v } = now();
            if (prefersStill()) {
                rest(to);
                return;
            }
            spring = { from: x, speed: v, to, response: to ? OPENS : CLOSES };
            const { points, duration } = planSpring(spring);
            const before = playing;
            window_.current.classList.remove('is-whole');
            playing = parts.map(([node, look]) => node.animate(points.map(t => look(clamp(t, 0, 1))), { duration, fill: 'both' }));
            before.forEach(animation => animation.cancel());
            playing[0].onfinish = () => rest(to);
        };

        const step = (dt, scene) => {
            if (!scene.sky) return;
            const isWhole = spring.to === 1 && !playing.length;
            // covered, nobody sees the campus. On the way it stands still too, unless it is on its way somewhere itself
            const isCovered = isWhole || shrunk(clamp(now().x, 0, 1)) > 1 / PAST;
            cover('room', isCovered || (playing.length > 0 && scene.clock > scene.awake));
            // the mug steams; with less motion one picture is enough
            if (drawn >= 0 && !(isWhole && !scene.calm && scene.clock - drawn > 0.03)) return;
            drawn = scene.clock;
            g.setTransform(place.ratio, 0, 0, place.ratio, place.beyond.left * place.ratio, place.beyond.top * place.ratio);
            drawProfile(g, scene.sky, { W: place.width, ground: place.ground, tall: place.tall, time: scene.time, beyond: place.beyond });
        };

        measure();
        parts.forEach(([node, look]) => Object.assign(node.style, look(spring.to)));
        window_.current.classList.toggle('is-whole', spring.to === 1);
        let isFirst = true;
        const observer = new ResizeObserver(() => {
            if (isFirst) { // it always reports once at the start
                isFirst = false;
                return;
            }
            measure();
            rest(spring.to);
        });
        observer.observe(app);
        const leave = every(step);
        return () => {
            observer.disconnect();
            leave();
            cover('room', false);
            playing.forEach(animation => animation.cancel());
        };
    }, [every, cover, startsOpen]);

    useLayoutEffect(() => { go.current(Number(isOpen)); }, [isOpen]);

    return (
        <>
            <div className="cp-room-dim" ref={dim} />
            <div className={isOpen ? 'cp-room is-open' : 'cp-room'} ref={layer} inert={!isOpen || isBehind}>
                <div className="cp-room-window" ref={window_}>
                    <div className="cp-room-inside" ref={inside}>
                        <div className="cp-room-view" ref={picture}>
                            <canvas ref={canvas} aria-hidden="true" />
                            <Bars only="top" />
                            <div className="cp-head"><small>{small}</small><h1>{big}</h1></div>
                        </div>
                        <Bars only="foot" />
                        <div className="cp-profile">
                            <div className="cp-profile-window" ref={sight} />
                            <div className="cp-profile-list" ref={list}>{children}</div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

export default Room;
