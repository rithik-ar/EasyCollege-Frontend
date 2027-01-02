// Owns the canvas and keeps it lined up with the page. A page marks where its words end with data-head and
// the room it leaves for the campus with data-stage; the scene fits itself between the two. A stage with
// data-card is a window of its own: the whole campus is drawn inside that box.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Scene } from '../scene/Scene';
import { Beat } from '../scene/motion';
import { layStrip, reachEdges, setEdge } from '../scene/edge';
import { skyAt } from '../scene/sky';
import { SceneContext } from './SceneContext';
import { closeInto, openFrom } from './entrance';
import Bars from '../ui/Bars';

// The browser moves the pressed campus by itself, along with the list. Where it can't yet, it's moved here on every frame
const CAN_FOLLOW = Boolean(window.CSS?.supports('animation-timeline: scroll()') && window.CSS.supports('timeline-scope: --list'));
const STILL = 140;   // ms without scrolling until the campus is drawn again
const SETTLED = 560; // ms until a page has come in and stands still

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

// The same as cp-flat, cp-up and the others in phone.css, for browsers without scroll-driven animations
function pressByHand({ stand, sign, glow, shine }, part, reach) {
    const rising = Math.min(1, Math.max(0, part * 1.3 - 0.15));
    const light = rising * rising * (3 - 2 * rising);
    stand.style.transform = `scaleY(${1 - part})`;
    sign.style.transform = `translateY(calc(${part} * (-${reach}px - var(--by, 0px))))`;
    sign.style.opacity = Math.max(0, 1 - part * 3);
    glow.style.transform = `translateY(${-part * reach}px)`;
    glow.style.opacity = light;
    shine.style.opacity = light;
}

// way: what was pressed in the current look to come here, while it opens (look/enter.js). onArrived: the campus stands.
// back: the way back there, while it closes
function SceneHost({ children, desktop, className, way, back, onArrived }) {
    const root = useRef(null);
    const canvas = useRef(null);
    const scene = useRef(null);
    const wanted = useRef(null);
    const watched = useRef(null);
    const hovered = useRef(new Set()).current;
    const followers = useRef(new Set()).current;
    const coming = useRef({ way, onArrived }).current; // only the first ones count: we come here once
    const walk = useRef(null);   // opening or closing: what it does on every frame
    const table = useRef({ top: 0, height: 0 }); // where the names and the rows of figures stand, on the page that has them
    const tables = useRef(new Map()).current;    // the canvases in the page that can carry them: { since, layers }

    // The app is one fixed screen. If the document behind it could scroll, a phone's browser would fold its bars away
    // and change the size of everything under the finger
    const isHere = !way && !back;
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
        const [clearWidth, clearHeight] = (stage?.dataset.clear || '').split(' ').map(Number);
        const clear = clearHeight ? { right: clearWidth, bottom: head + clearHeight } : null;
        const side = heads.length ? placeOf(heads[0], app).left : 40;
        scene.current.setView({ ...view, frame, inset, side, clear, top: card ? at.top + 10 : head - Number(stage?.dataset.rise || 0), ground: at.top + at.height, desktop });
        if (view.labels?.mode === 'rows') {
            const top = frame.y + scene.current.camera.ground.to;
            // how far it can slide up until it stays (not at all on a phone on its side)
            const cover = stage.parentNode.querySelector('.cp-tabletop');
            const reach = cover && getComputedStyle(cover).position === 'sticky' ? Math.max(0, top - placeOf(stage.parentNode, app).top) : 0;
            table.current = { top, height: at.top + at.height - top, reach };
            app.style.setProperty('--cp-table', `${table.current.height}px`);
            app.style.setProperty('--cp-reach', `${reach}px`);
        }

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
        if (coming.way) {
            walk.current = openFrom(coming.way, {
                scene: engine, app: root.current, canvas: canvas.current,
                onTop: () => {
                    coming.way = null;
                    if (root.current.classList.contains('is-phone')) strip.current = layStrip(engine.sky.top);
                },
                onDone: () => {
                    walk.current = null;
                    place();
                    coming.onArrived();
                }
            });
        }

        let frame = 0;
        // The page carries its own table once it has come in, and the campus above it on layers that the browser presses flat.
        // A page that leaves gives all of it back. Its table stays what it was if it had been scrolled
        let scrolled = 0;
        let scrolledAt = -STILL;
        const chooseTable = (time) => {
            let chosen = null;
            tables.forEach(({ since }, element) => {
                const { scrollTop } = element.closest('.cp-scroll');
                const isLeaving = Boolean(element.closest('[data-leaving]'));
                if (!isLeaving && (time - since > SETTLED || scrollTop > 0)) chosen = element;
                element.style.visibility = element === chosen || (isLeaving && scrollTop > 0) ? 'visible' : 'hidden';
            });
            const { top, height, reach } = table.current;
            const layers = chosen && reach > 0 ? tables.get(chosen).layers : null;
            tables.forEach((own) => { ['stand', 'sign', 'glow', 'shine'].forEach(name => { own.layers[name].style.visibility = own.layers === layers ? 'visible' : 'hidden'; }); });
            const before = engine.table?.canvas || null;
            if (before !== chosen) engine.wake(); // all of it changes in the same picture
            // left while scrolled: the old table still fades up there, so the names of the next page come in afresh
            if (before && !chosen && before.style.visibility === 'visible') Object.assign(engine, { names: 0, figures: 0 });
            engine.table = chosen && { canvas: chosen, top, height, layers };
            if (!layers) return;
            const { scrollTop } = chosen.closest('.cp-scroll');
            if (scrollTop !== scrolled) {
                scrolled = scrollTop;
                scrolledAt = time;
            }
            const up = Math.min(reach, Math.max(0, scrollTop));
            engine.pressTo(up, reach);
            if (!CAN_FOLLOW) pressByHand(layers, up / reach, reach);
        };
        const beat = new Beat();
        const loop = (time) => {
            const dt = beat.next(time);
            if (tables.size || engine.table) chooseTable(performance.now());
            // while the list scrolls nothing is drawn, unless something has just changed: all of the phone is there for the scrolling
            const isScrolling = engine.table?.layers && performance.now() - scrolledAt < STILL && engine.isQuiet;
            if (dt > 0 && !isScrolling) engine.tick(dt);
            if (engine.sky) setEdge(engine.sky.top);
            walk.current?.step(dt);
            followers.forEach(handler => handler(dt, engine));
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        // names are measured on the canvas, so they need the real font
        document.fonts?.ready.then(() => { if (scene.current === engine) place(); });
        if (import.meta.env.DEV || import.meta.env.VITE_DEMO) window.campusScene = engine; // for the browser checks
        return () => {
            cancelAnimationFrame(frame);
            walk.current?.cancel();
            walk.current = null;
            observer.disconnect();
            still.removeEventListener('change', setStill);
            scene.current = null;
        };
    }, [place, followers, tables, coming]);

    // Going back to the current look, which stands behind this one by now
    const arrive = useRef(onArrived);
    useEffect(() => { arrive.current = onArrived; });
    useEffect(() => {
        if (!back) return undefined;
        strip.current?.(); // the phone's bars are the other look's again
        strip.current = null;
        const frame = requestAnimationFrame(() => {
            walk.current = closeInto(back, { scene: scene.current, canvas: canvas.current, onDone: () => { walk.current = null; arrive.current(); } });
        });
        return () => cancelAnimationFrame(frame);
    }, [back]);

    const api = useMemo(() => {
        const point = (event) => {
            const box = root.current.getBoundingClientRect();
            return scene.current ? scene.current.hit(event.clientX - box.left, scene.current.upright(event.clientY - box.top)) : null;
        };
        // the same on the table in the page, wherever that has been scrolled to
        const atTable = (event) => {
            const box = event.currentTarget.getBoundingClientRect();
            return scene.current ? scene.current.hit(event.clientX - box.left, event.clientY - box.top + table.current.top) : null;
        };
        const carryTable = (element, layers) => {
            tables.set(element, { since: performance.now(), layers });
            return () => { tables.delete(element); };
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
        return { show, hovered, hover, every, cover, at: point, atTable, carryTable, placeAt, partAt, lightsOut: () => scene.current?.lightsOut(),
            hold: () => scene.current?.hold(), pull: (dx, dy) => scene.current?.pull(dx, dy), letGo: (vx, vy) => scene.current?.letGo(vx, vy) };
    }, [show, hovered, followers, tables]);

    return (
        <SceneContext.Provider value={api}>
            <div className={`cp-app ${desktop ? 'is-desktop' : 'is-phone'}${way || back ? ' is-opening' : ''}${back ? ' is-closing' : ''} ${className || ''}`} data-opening={way ? '' : undefined} ref={root}>
                <canvas ref={canvas} className="cp-canvas" aria-hidden="true" />
                {!desktop && <Bars />}
                {children}
            </div>
        </SceneContext.Provider>
    );
}

export default SceneHost;
