// The tips of the guide on a page, one after the other (guide.js says which)
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { prefersStill } from '../ui/prefersStill';
import { CAMPUS, tipsFor } from './guide';

const LOOK_AGAIN = 300; // ms. What a tip is about can come later than the page, or not at all: a day without classes

const findIn = (app, { at }) => app.querySelector(`[data-page]:not([data-leaving]) ${at}`) || app.querySelector(`.cp-top ${at}`);

// On a phone the lists scroll: what the tip is about has to be there whole
function bringIntoSight(target) {
    const page = target.closest('.cp-scroll');
    if (!page || target.matches(CAMPUS)) return;
    const box = target.getBoundingClientRect();
    const over = box.bottom + 30 - page.getBoundingClientRect().bottom;
    if (over > 0) page.scrollTo({ top: page.scrollTop + over, behavior: prefersStill() ? 'auto' : 'smooth' });
}

// onDone(isWhole): read to the end, not skipped
function Tips({ page, desktop, onDone, isLeaving }) {
    const root = useRef(null);
    const card = useRef(null);
    const [tips, setTips] = useState(null); // once the first thing they're about is there
    const [step, setStep] = useState(0);
    const [spot, setSpot] = useState(null);
    const finish = useRef(onDone);
    useEffect(() => { finish.current = onDone; });

    useLayoutEffect(() => {
        if (tips) return undefined;
        const look = () => {
            const app = root.current.closest('.cp-app');
            const wanted = tipsFor(page, desktop, Boolean(app.querySelector('[data-tip=look]')));
            if (findIn(app, wanted[0])) setTips(wanted);
        };
        look();
        const timer = setInterval(look, LOOK_AGAIN);
        return () => clearInterval(timer);
    }, [tips, page, desktop]);

    const tip = tips?.[step];
    useLayoutEffect(() => {
        if (!tip) return undefined;
        const app = root.current.closest('.cp-app');
        const target = findIn(app, tip);
        if (!target) return undefined;
        const isCampus = tip.at === CAMPUS;
        const place = () => {
            const box = target.getBoundingClientRect();
            const frame = app.getBoundingClientRect();
            const width = Math.min(340, frame.width - 40);
            const middle = isCampus ? frame.width / 2 : box.left - frame.left + box.width / 2;
            const left = Math.min(frame.width - width - 20, Math.max(20, middle - width / 2));
            // under it, or over it where there's no room below; just below the campus for the first
            card.current.style.width = `${width}px`; // its height depends on it
            const height = card.current.offsetHeight;
            const below = box.bottom - frame.top + (isCampus ? 10 : 14);
            const isAbove = !isCampus && below + height > frame.height - 12;
            const top = isCampus ? Math.min(below, frame.height - 190) : isAbove ? box.top - frame.top - 14 - height : below;
            // the thing the tip is about stays lit while the rest dims
            const pad = isCampus ? 0 : 4;
            const light = {
                left: box.left - frame.left - pad, top: isCampus ? 0 : box.top - frame.top - pad,
                width: box.width + 2 * pad, height: isCampus ? box.bottom - frame.top : box.height + 2 * pad, borderRadius: isCampus ? 0 : Math.min(24, box.height / 2 + pad)
            };
            setSpot({ left, top, width, light, isAbove, arrow: Math.min(width - 24, Math.max(24, middle - left)) });
        };
        bringIntoSight(target);
        place();
        window.addEventListener('resize', place);
        app.addEventListener('scroll', place, true);
        return () => {
            window.removeEventListener('resize', place);
            app.removeEventListener('scroll', place, true);
        };
    }, [tip]);
    useEffect(() => { if (tip) card.current.querySelector('.is-main').focus({ preventScroll: true }); }, [tip]);
    useEffect(() => {
        if (!tips) return undefined;
        const onKey = (event) => { if (event.key === 'Escape') finish.current(false); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [tips]);

    if (!tip) return <i ref={root} hidden />;
    const isLast = step === tips.length - 1;
    return (
        <div className={isLeaving ? 'cp-tips is-leaving' : 'cp-tips'} inert={isLeaving} ref={root}>
            {spot && <i className="cp-light" style={spot.light} />}
            <div className={spot?.isAbove ? 'cp-tip is-above' : 'cp-tip'} role="dialog" aria-label={tips.length > 1 ? `Tip ${step + 1} of ${tips.length}` : 'Tip'} ref={card}
                style={spot ? { left: spot.left, top: spot.top, width: spot.width, '--arrow': `${spot.arrow}px` } : { visibility: 'hidden' }}>
                <p aria-live="polite" key={step}>{tip.text}</p>
                <div>
                    <span>{tips.length > 1 && `${step + 1} of ${tips.length}`}</span>
                    {!isLast && <button type="button" className="cp-link" onClick={() => onDone(false)}>Skip</button>}
                    <button type="button" className="cp-button is-main" onClick={() => (isLast ? onDone(true) : setStep(step + 1))}>{isLast ? 'Got it' : 'Next'}</button>
                </div>
            </div>
        </div>
    );
}

export default Tips;
