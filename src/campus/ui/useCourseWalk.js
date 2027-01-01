// Getting around once a course is open on a phone: back to all of them, or along to the next one.
import { useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useScene } from '../shell/SceneContext';

const START = 8;      // pixels before a press becomes a drag
const FAR = 70;       // how far a drag has to be heading to count
const THROW = 0.16;   // seconds of its own speed a letting-go finger adds

// Back to the list, by the way we came if that's where we came from
export function useLeaveCourse() {
    const navigate = useNavigate();
    const { state } = useLocation();
    return useCallback(() => (state?.fromList ? navigate(-1) : navigate('/internals', { replace: true })), [navigate, state]);
}

// Dragging the campus: sideways walks to the next building, down steps back out to all of them. The camera
// is under the finger the whole way and carries on at its speed. Both are also buttons on the page.
export function useCourseWalk({ previous, next, onGo, onOut }) {
    const scene = useScene();
    const drag = useRef(null);
    const dragged = useRef(false);

    const move = (event) => {
        const held = drag.current;
        if (!held || event.pointerId !== held.id) return;
        const dx = event.clientX - held.x;
        const dy = event.clientY - held.y;
        if (!held.along) {
            if (Math.hypot(dx, dy) < START) return;
            held.along = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
            held.x += Math.sign(dx) * (held.along === 'x' ? START : 0);
            held.y += Math.sign(dy) * (held.along === 'y' ? START : 0);
            event.currentTarget.setPointerCapture(event.pointerId);
            dragged.current = true;
            scene.hold();
            return;
        }
        held.path.push([event.timeStamp, event.clientX, event.clientY]);
        while (held.path.length > 2 && event.timeStamp - held.path[0][0] > 90) held.path.shift();
        const isEnd = dx > 0 ? !previous : !next;
        held.dx = held.along === 'x' ? dx * (isEnd ? 0.3 : 0.85) : 0;
        held.dy = held.along === 'y' ? Math.max(0, dy) : 0;
        scene.pull(held.dx, held.dy);
    };
    const up = (event) => {
        const held = drag.current;
        drag.current = null;
        if (!held?.along) return;
        const path = held.path.filter(([time]) => event.timeStamp - time < 120);
        const [first, last] = [path[0], path.at(-1)];
        const seconds = last && last[0] > first[0] ? (last[0] - first[0]) / 1000 : 0;
        const speed = seconds ? [(last[1] - first[1]) / seconds, (last[2] - first[2]) / seconds] : [0, 0];
        const isX = held.along === 'x';
        scene.letGo(isX ? speed[0] : 0, isX ? 0 : speed[1]);
        if (event.type === 'pointercancel') return;
        const heading = isX ? held.dx + speed[0] * THROW : held.dy + speed[1] * THROW;
        if (isX && heading > FAR && previous) onGo(previous);
        else if (isX && heading < -FAR && next) onGo(next);
        else if (!isX && heading > FAR) onOut();
    };
    return {
        onPointerDown: (event) => {
            dragged.current = false;
            if (event.button || drag.current) return;
            drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, along: null, dx: 0, dy: 0, path: [] };
        },
        onPointerMove: move,
        onPointerUp: up,
        onPointerCancel: up,
        // letting go of a drag isn't a tap on a building
        onClickCapture: (event) => {
            if (dragged.current) event.stopPropagation();
            dragged.current = false;
        }
    };
}
