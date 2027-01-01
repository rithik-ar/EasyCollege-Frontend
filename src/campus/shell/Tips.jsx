// Three short tips on the real home page, the first time someone uses the new look in this browser.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { markTipsSeen } from './tipsSeen';

const TIPS = [
    { at: '[data-stage]', text: 'Each building is one of your courses. The taller it is, the better your attendance.' },
    { at: '[data-tip=fast]', text: 'Fast Mode keeps a copy of your results so pages open faster. Your profile is right next to it.' },
    { at: '[data-tip=profile]', text: "Don't like the new look? You can switch back any time from your profile." }
];

function Tips({ onDone, isLeaving }) {
    const [step, setStep] = useState(0);
    const [spot, setSpot] = useState(null);
    const card = useRef(null);
    const last = step === TIPS.length - 1;
    // isWhole: read to the end, not skipped
    const done = (isWhole) => {
        markTipsSeen();
        onDone(isWhole);
    };
    const finish = useRef(done);
    useEffect(() => { finish.current = done; });

    useLayoutEffect(() => {
        const app = card.current.closest('.cp-app');
        const place = () => {
            const target = app.querySelector(`[data-page]:not([data-leaving]) ${TIPS[step].at}`) || app.querySelector(TIPS[step].at);
            if (!target) return;
            const box = target.getBoundingClientRect();
            const root = app.getBoundingClientRect();
            const width = Math.min(340, root.width - 40);
            const middle = step === 0 ? root.width / 2 : box.left - root.left + box.width / 2;
            const left = Math.min(root.width - width - 20, Math.max(20, middle - width / 2));
            // under the pill for the last two; just below the campus for the first
            const top = step === 0 ? Math.min(box.bottom - root.top + 10, root.height - 190) : box.bottom - root.top + 14;
            // the thing the tip is about stays lit while the rest dims
            const pad = step === 0 ? 0 : 4;
            const light = {
                left: box.left - root.left - pad, top: step === 0 ? 0 : box.top - root.top - pad,
                width: box.width + 2 * pad, height: step === 0 ? box.bottom - root.top : box.height + 2 * pad, borderRadius: step === 0 ? 0 : 24
            };
            setSpot({ left, top, width, light, arrow: Math.min(width - 24, Math.max(24, middle - left)) });
        };
        place();
        window.addEventListener('resize', place);
        return () => window.removeEventListener('resize', place);
    }, [step]);
    useEffect(() => { card.current.querySelector('.is-main').focus({ preventScroll: true }); }, [step]);
    useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') finish.current(false); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    return (
        <div className={isLeaving ? 'cp-tips is-leaving' : 'cp-tips'} inert={isLeaving}>
            {spot && <i className="cp-light" style={spot.light} />}
            <div className="cp-tip" role="dialog" aria-label={`Tip ${step + 1} of ${TIPS.length}`} ref={card}
                style={spot ? { left: spot.left, top: spot.top, width: spot.width, '--arrow': `${spot.arrow}px` } : { visibility: 'hidden' }}>
                <p aria-live="polite" key={step}>{TIPS[step].text}</p>
                <div>
                    <span>{step + 1} of {TIPS.length}</span>
                    {!last && <button type="button" className="cp-link" onClick={() => done(false)}>Skip</button>}
                    <button type="button" className="cp-button is-main" onClick={() => (last ? done(true) : setStep(step + 1))}>{last ? 'Got it' : 'Next'}</button>
                </div>
            </div>
        </div>
    );
}

export default Tips;
