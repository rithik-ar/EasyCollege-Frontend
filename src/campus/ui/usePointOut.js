// Opens the timetable right at the classes that were asked for on home: brings them into view and lights them up once.
// Home passes them along as the state of the navigation: navigate(to, { state: { show: [class ids] } })
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { prefersStill } from './prefersStill';

const ARRIVE = 180;  // ms until the page stands
const LONGEST = 900; // ms a scroll may take before they light up anyway
const APART = 80;    // ms from one class to the next
const MARGIN = 34;   // px below the last one: the list fades out at its lower edge

// A light that comes and goes, and one small hop. Not a shake: that's how screens say something is wrong
function lightUp(part, delay) {
    const light = document.createElement('i');
    light.className = 'cp-pointed';
    (part.querySelector('.cp-cell') || part).append(light);
    light.animate([{ opacity: 0 }, { opacity: 1, offset: 0.14 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: 1500, delay, easing: 'ease-in-out', fill: 'backwards' }).onfinish = () => light.remove();
    if (!prefersStill()) part.animate([{ scale: 1 }, { scale: 1.03, offset: 0.35 }, { scale: 1 }], { duration: 460, delay, easing: 'ease-in-out' });
}

// How far down the list has to go for all of them, or for the first ones if they don't fit
function placeFor(scroller, parts) {
    const box = scroller.getBoundingClientRect();
    const head = scroller.querySelector('.cp-sticky')?.offsetHeight || 0;
    const first = parts[0].getBoundingClientRect().top - box.top + scroller.scrollTop;
    const last = parts.at(-1).getBoundingClientRect().bottom - box.top + scroller.scrollTop;
    const to = Math.min(first - head - 8, last - scroller.clientHeight + MARGIN, scroller.scrollHeight - scroller.clientHeight);
    return Math.max(to, scroller.scrollTop);
}

export function usePointOut(root) {
    const { pathname, search, state } = useLocation();
    const navigate = useNavigate();
    const [ids] = useState(state?.show);
    useEffect(() => {
        if (!ids || !root.current) return undefined;
        // once only: not again on the way back here, or after a reload
        navigate(pathname + search, { replace: true, state: null });
        const parts = ids.map(id => root.current.querySelector(`[data-class="${CSS.escape(id)}"]`)).filter(Boolean);
        if (!parts.length) return undefined;
        let frame = 0;
        const start = () => {
            const scroller = parts[0].closest('.cp-scroll');
            const to = scroller ? placeFor(scroller, parts) : 0;
            const until = performance.now() + LONGEST;
            if (scroller) scroller.scrollTo({ top: to, behavior: prefersStill() ? 'auto' : 'smooth' });
            const wait = () => {
                if (scroller && Math.abs(scroller.scrollTop - to) > 2 && performance.now() < until) frame = requestAnimationFrame(wait);
                else parts.forEach((part, i) => lightUp(part, i * APART));
            };
            wait();
        };
        const timer = setTimeout(start, ARRIVE);
        return () => {
            clearTimeout(timer);
            cancelAnimationFrame(frame);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
}
