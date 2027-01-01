// Owns the canvas and keeps it lined up with the page. A page marks where its words end with data-head and
// the room it leaves for the campus with data-stage; the scene fits itself between the two. A stage with
// data-card is a window of its own: the whole campus is drawn inside that box.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Scene } from '../scene/Scene';
import { Beat } from '../scene/motion';
import { layStrip, reachEdges, setEdge } from '../scene/edge';
import { skyAt } from '../scene/sky';
import { SceneContext } from './SceneContext';
import { openFrom } from './entrance';
import Bars from '../ui/Bars';

const skyNow = () => {
    const now = new Date();
    return skyAt(now.getHours() * 60 + now.getMinutes()).top;
};

// Where an element sits in the app when nothing is scrolled or animating
function placeOf(element, root) {
    let left = 0;
    let top = 0;
    for (let node = element; node && node !== root; node = node.offsetParent) {
        left += node.offsetLeft;
        top += node.offsetTop;
    }
    return { left, top, width: element.offsetWidth, height: element.offsetHeight };
}

// way: what was pressed in the current look to come here, while it opens (look/enter.js). onArrived: the campus stands
function SceneHost({ children, desktop, className, way, onArrived }) {
    const root = useRef(null);
    const canvas = useRef(null);
    const scene = useRef(null);
    const wanted = useRef(null);
    const watched = useRef(null);
    const hovered = useRef(new Set()).current;
    const followers = useRef(new Set()).current;
    const coming = useRef({ way, onArrived }).current; // only the first ones count: we come here once

    // The app is one fixed screen. If the document behind it could scroll, a phone's browser would fold its bars away
    // and change the size of everything under the finger
    const isHere = !way;
    useLayoutEffect(() => {
        if (!isHere) return undefined; // the current look is still on screen, scrolled to wherever it is
        document.documentElement.classList.add('cp-on');
        return () => document.documentElement.classList.remove('cp-on');
    }, [isHere]);

    // the phone's bars belong to the current look until this one has reached them
    const strip = useRef(null);
    useLayoutEffect(() => {
        if (desktop) return undefined;
        const letGo = reachEdges();
        if (!coming.way) strip.current = layStrip(skyNow());
        return () => {
            letGo();
            strip.current?.();
            strip.current = null;
        };
    }, [desktop, coming]);

    const place = useCallback(() => {
        const app = root.current;
        const view = wanted.current;
        if (!app || !view || !scene.current) return;
        const width = app.clientWidth;
        const height = app.clientHeight;
        const heads = [...app.querySelectorAll('[data-head]')];
        const stage = app.querySelector('[data-page]:not([data-leaving]) [data-stage]') || app.querySelector('[data-stage]');
        const head = heads.length ? Math.max(...heads.map(node => { const at = placeOf(node, app); return at.top + at.height; })) : 0;
        const at = stage ? placeOf(stage, app) : { left: 0, top: 0, width, height };
        // a card with no room for it (narrow windows): no campus on this page, rather than one behind the words
        canvas.current.classList.toggle('is-off', Boolean(stage) && !stage.offsetParent);
        if (stage && !stage.offsetParent) return;
        const card = stage?.dataset.card !== undefined;
        const frame = card ? { x: at.left, y: at.top, w: at.width, h: at.height, radius: Number(stage.dataset.card) || 18 }
            : { x: 0, y: 0, w: width, h: height, radius: 0 };
        app.style.setProperty('--cp-head', `${Math.round(head)}px`);
        const inset = stage?.dataset.inset ? Number(stage.dataset.inset) : 0;
        const side = heads.length ? placeOf(heads[0], app).left : 40;
        scene.current.setView({ ...view, frame, inset, side, top: card ? at.top + 10 : head - Number(stage?.dataset.rise || 0), ground: at.top + at.height, desktop });

        // follow the stage if the page changes size around it
        const watch = watched.current;
        if (watch && watch.stage !== stage) {
            watch.observer.disconnect();
            [app, stage, ...heads].filter(Boolean).forEach(node => watch.observer.observe(node));
            watch.stage = stage;
        }
    }, [desktop]);

    const show = useCallback((view) => {
        wanted.current = view;
        if (!scene.current?.opening) place(); // news waits until the campus stands
    }, [place]);

    useEffect(() => {
        const engine = new Scene(canvas.current);
        scene.current = engine;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)');
        const setStill = () => { engine.still = still.matches; };
        setStill();
        still.addEventListener('change', setStill);

        const size = { width: 0, height: 0 };
        const fit = () => {
            if (!root.current) return; // a last call can arrive after leaving
            const { clientWidth, clientHeight } = root.current;
            engine.lit = getComputedStyle(root.current).getPropertyValue('--cp-try');
            if (clientWidth !== size.width || clientHeight !== size.height) {
                Object.assign(size, { width: clientWidth, height: clientHeight });
                engine.resize(clientWidth, clientHeight, Math.min(clientWidth >= 1000 ? 2 : 2.5, window.devicePixelRatio || 1));
            }
            place();
        };
        const observer = new ResizeObserver(fit);
        observer.observe(root.current);
        // iPhones only show pressed styles inside something that listens for touches
        root.current.addEventListener('touchstart', () => { /* that's all it takes */ }, { passive: true });
        watched.current = { observer, stage: null };
        fit();
        let enter = null;
        if (coming.way) {
            enter = openFrom(coming.way, {
                scene: engine, app: root.current, canvas: canvas.current,
                onTop: () => {
                    coming.way = null;
                    if (root.current.classList.contains('is-phone')) strip.current = layStrip(engine.sky.top);
                },
                onDone: () => {
                    enter = null;
                    place();
                    coming.onArrived();
                }
            });
        }

        let frame = 0;
        const beat = new Beat();
        const loop = (time) => {
            const dt = beat.next(time);
            if (dt > 0) engine.tick(dt);
            if (engine.sky) setEdge(engine.sky.top);
            enter?.step();
            followers.forEach(handler => handler(dt, engine));
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        // names are measured on the canvas, so they need the real font
        document.fonts?.ready.then(() => { if (scene.current === engine) place(); });
        if (import.meta.env.DEV || import.meta.env.VITE_DEMO) window.campusScene = engine; // for the browser checks
        return () => {
            cancelAnimationFrame(frame);
            enter?.cancel();
            observer.disconnect();
            still.removeEventListener('change', setStill);
            scene.current = null;
        };
    }, [place, followers, coming]);

    const api = useMemo(() => {
        const point = (event) => {
            const box = root.current.getBoundingClientRect();
            return scene.current ? scene.current.hit(event.clientX - box.left, event.clientY - box.top) : null;
        };
        // byPointer: the campus itself is pointed at, not a row that belongs to a building
        const hover = (id, byPointer = false) => {
            if (!scene.current || scene.current.hover === id) return;
            scene.current.setHover(id);
            hovered.forEach(handler => handler(id, byPointer));
        };
        // on every frame, by the same clock as the campus: handler(seconds to move by, the scene)
        const every = (handler) => {
            followers.add(handler);
            return () => {
                followers.delete(handler);
            };
        };
        // The campus isn't drawn while something hides it (the profile's room, a sheet on a phone). It wakes up for what changed meanwhile
        const covers = new Set();
        const cover = (who, isOn) => {
            if (covers.has(who) === isOn) return;
            if (isOn) covers.add(who);
            else covers.delete(who);
            if (!scene.current) return;
            scene.current.hidden = covers.size > 0;
            if (!covers.size) scene.current.wake();
        };
        // where a building or hill stands in the app right now, and which mark of the open one is under the pointer
        const placeAt = (id) => scene.current?.placeOf(id) || null;
        const partAt = (event) => scene.current?.partAt(event.clientY - root.current.getBoundingClientRect().top) ?? null;
        return { show, hovered, hover, every, cover, at: point, placeAt, partAt, lightsOut: () => scene.current?.lightsOut(),
            hold: () => scene.current?.hold(), pull: (dx, dy) => scene.current?.pull(dx, dy), letGo: (vx, vy) => scene.current?.letGo(vx, vy) };
    }, [show, hovered, followers]);

    return (
        <SceneContext.Provider value={api}>
            <div className={`cp-app ${desktop ? 'is-desktop' : 'is-phone'}${way ? ' is-opening' : ''} ${className || ''}`} data-opening={way ? '' : undefined} ref={root}>
                <canvas ref={canvas} className="cp-canvas" aria-hidden="true" />
                {!desktop && <Bars />}
                {children}
            </div>
        </SceneContext.Provider>
    );
}

export default SceneHost;
