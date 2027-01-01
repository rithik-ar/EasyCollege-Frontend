// The new look's three questions, shown over either look: try it?, how is it?, and what put you off?
import React, { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { answerPrompt, useLookPrompt } from './look';
import { enterNewLook, isEntering, useIsHeld } from './enter';
import { useSheet } from '../campus/ui/useSheet';
import { useMedia } from '../campus/ui/useMedia';
import { noise } from '../campus/scene/motion';
import './LookPrompts.css';

const RATINGS = [['love', 'Love it'], ['okay', "It's okay"], ['no', 'Not for me']];
const PAGES = [['home', 'Home'], ['timetable', 'Timetable'], ['attendance', 'Attendance'], ['marks', 'Marks'], ['cgpa', 'CGPA'], ['none', 'None']];

async function sendFeedback(body) {
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5050';
    try {
        const response = await fetch(`${base}/api/submit-feedback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ auth_token: localStorage.getItem('auth_token'), ...body })
        });
        return response.ok;
    } catch {
        return false;
    }
}

// isOpen comes from LookPrompts: an answered question stays mounted until its sheet has left
function Dialog({ title, isOpen, onClose, onClosed, children }) {
    const id = useId();
    const desktop = useMedia('(min-width: 880px)');
    const { sheet, scrim, grab } = useSheet({ isOpen, desktop, onClose, onClosed });
    const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });
    useEffect(() => {
        if (!isOpen) return undefined;
        const back = document.activeElement;
        const box = sheet.current;
        box.focus({ preventScroll: true });
        const onKey = (event) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                close.current();
            }
            if (event.key !== 'Tab') return;
            const stops = [...box.querySelectorAll('button:not([disabled]), textarea')].filter(node => !node.closest('[inert]'));
            const at = stops.indexOf(document.activeElement);
            const next = event.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : (at + 1) % stops.length;
            event.preventDefault();
            stops[next].focus();
        };
        document.addEventListener('keydown', onKey, true);
        return () => {
            document.removeEventListener('keydown', onKey, true);
            back?.focus?.({ preventScroll: true });
        };
    }, [isOpen, sheet]);
    return (
        <div className={isOpen ? 'lk-layer' : 'lk-layer is-leaving'}>
            <div className="lk-scrim" ref={scrim} onClick={onClose} />
            <div className="lk-dialog" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={sheet} data-desktop={desktop ? '1' : undefined}>
                <div className="lk-grip" {...grab} aria-hidden="true" />
                <button type="button" className="lk-close" aria-label="Close" onClick={onClose}><X /></button>
                <h2 id={id} {...grab}>{title}</h2>
                {children}
            </div>
        </div>
    );
}

// The questions fade and the thanks takes their place, in the same space, so nothing jumps
function Asked({ isSent, thanks, children }) {
    return (
        <div className={isSent ? 'lk-asked is-sent' : 'lk-asked'}>
            <div className="lk-form" inert={isSent}>{children}</div>
            <p className="lk-thanks" role="status">{isSent ? thanks : ''}</p>
        </div>
    );
}

// One building of the picture, drawn like the real ones (campus/scene/house.js) at half their size, windows and all, so
// that nothing blurs when the picture turns into the campus
function House({ x, h, light, order }) {
    const rows = Math.ceil((2 * h - 51) / 19);
    return (
        <g transform={`translate(${x} 118)`}>
            <rect x="30" y={2 - h} width="3" height={h - 2} fill="#070b14" />
            <rect data-house="" y={-h} width="30" height={h} fill="url(#lk-wall)" />
            <rect x="-1" y={-h - 1.5} width="32" height="2" fill="#4a5e82" />
            {order % 3 === 0 && <path d={`M4 ${-h - 1.5}v-5h8v5z`} fill="#2b3b59" />}
            {order % 3 === 1 && <path d={`M17 ${-h - 1.5}v-4h9v4z`} fill="#2b3b59" />}
            {order % 3 === 2 && <path d={`M10 ${-h - 1.5}a5 5 0 0 1 10 0z`} fill="#2b3b59" />}
            {Array.from({ length: rows * 3 }, (_, k) => (
                <rect key={k} x={5 + (k % 3) * 7.5} y={-23 - Math.floor(k / 3) * 9.5} width="5" height="6" fill={noise(k * 5 + order * 31) < 0.12 ? '#060a12' : light} />
            ))}
            <path d="M8.5 -12.5h13v1.25h-13z" fill="#22304a" /><path d="M11 -10h3.7v10h-3.7zM15.3 -10h3.7v10h-3.7z" fill={light} />
        </g>
    );
}

// The campus in one small picture: roofs over and under a line, windows lit. It opens into the real one (enter.js), so
// it says which of it are buildings (data-house) and what time of day it shows
function Preview({ picture }) {
    const roofs = [[14, 46, '#f0bcbc'], [50, 58, '#ecd89b'], [86, 88, '#b9d1ee'], [122, 72, '#b9d1ee'], [158, 96, '#b9d1ee'], [194, 80, '#b9d1ee'], [230, 92, '#b9d1ee']];
    return (
        <svg className="lk-preview" ref={picture} data-minutes="540" data-sun-x=".4" data-sun-y=".66" viewBox="0 0 280 128" aria-hidden="true" preserveAspectRatio="xMidYMin slice">
            <defs>
                <linearGradient id="lk-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#060f22" /><stop offset=".5" stopColor="#24508a" /><stop offset="1" stopColor="#e8ba8e" /></linearGradient>
                <linearGradient id="lk-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b3b59" /><stop offset="1" stopColor="#1b2841" /></linearGradient>
            </defs>
            <rect width="280" height="118" fill="url(#lk-sky)" />
            <circle cx="112" cy="56" r="12" fill="#ffd688" />
            <path d="M0 96 Q50 62 104 92 T210 84 T280 92 V118 H0Z" fill="#33567f" />
            {roofs.map(([x, h, light], i) => <House key={x} x={x} h={h} light={light} order={i} />)}
            <path d="M0 60 H280" stroke="#e2ebf8" strokeDasharray="2 4" opacity=".8" />
            <rect y="118" width="280" height="10" fill="#05080f" />
        </svg>
    );
}

function Offer(sheet) {
    const picture = useRef(null);
    const later = () => { if (!isEntering()) answerPrompt('later'); };
    return (
        <Dialog {...sheet} title="We made a new look" onClose={later}>
            <Preview picture={picture} />
            <p>It's still experimental, so tell us what you think. Same eCampus data, whole new design.</p>
            <p>Not feeling it? Switch back any time from your profile.</p>
            <div className="lk-actions">
                <button type="button" className="lk-main" onClick={event => enterNewLook(event.currentTarget, picture.current)}>Try the new look</button>
                <button type="button" className="lk-quiet" onClick={later}>Not now</button>
            </div>
        </Dialog>
    );
}

function Choices({ label, options, value, onChange }) {
    return (
        <div className="lk-choices" role="group" aria-label={label}>
            {options.map(([key, text]) => (
                <button type="button" key={key} aria-pressed={value === key} onClick={() => onChange(value === key ? null : key)}>{text}</button>
            ))}
        </div>
    );
}

function useSend() {
    const [state, setState] = useState('');
    const send = async (body) => {
        setState('sending');
        setState(await sendFeedback(body) ? 'sent' : 'failed');
    };
    useEffect(() => {
        if (state !== 'sent') return undefined;
        const timer = setTimeout(() => answerPrompt(), 1600);
        return () => clearTimeout(timer);
    }, [state]);
    return [state, send];
}

function Feedback(sheet) {
    const [rating, setRating] = useState(null);
    const [page, setPage] = useState(null);
    const [message, setMessage] = useState('');
    const [state, send] = useSend();
    const later = () => answerPrompt(state === 'sent' ? undefined : 'feedback_dismissed');
    return (
        <Dialog {...sheet} title="So, how's the new look?" onClose={later}>
            <Asked isSent={state === 'sent'} thanks="Thanks, that really helps!">
                    <Choices label="Rating" options={RATINGS} value={rating} onChange={setRating} />
                    <h3>Which page needs more work?</h3>
                    <Choices label="Page that needs work" options={PAGES} value={page} onChange={setPage} />
                    <label className="lk-label" htmlFor="lk-message">Anything bugging you? (optional)</label>
                    <textarea id="lk-message" value={message} maxLength={2000} onChange={event => setMessage(event.target.value)} />
                    {state === 'failed' && <p className="lk-error" role="alert">That didn't send. Please try again.</p>}
                    <div className="lk-actions">
                        <button type="button" className="lk-main" disabled={!rating || state === 'sending'}
                            onClick={() => send({ type: 'New look', rating, page, message })}>{state === 'sending' ? 'Sending…' : 'Send'}</button>
                        <button type="button" className="lk-quiet" onClick={later}>Not now</button>
                    </div>
            </Asked>
        </Dialog>
    );
}

function WentBack(sheet) {
    const [message, setMessage] = useState('');
    const [state, send] = useSend();
    const skip = () => answerPrompt();
    return (
        <Dialog {...sheet} title="And we're back" onClose={skip}>
            <Asked isSent={state === 'sent'} thanks="Fair enough. Thanks for telling us!">
                    <label className="lk-label" htmlFor="lk-message">What put you off? Be honest (optional)</label>
                    <textarea id="lk-message" value={message} maxLength={2000} onChange={event => setMessage(event.target.value)} />
                    {state === 'failed' && <p className="lk-error" role="alert">That didn't send. Please try again.</p>}
                    <div className="lk-actions">
                        <button type="button" className="lk-main" disabled={!message.trim() || state === 'sending'}
                            onClick={() => send({ type: 'Went back to the old look', message })}>{state === 'sending' ? 'Sending…' : 'Send'}</button>
                        <button type="button" className="lk-quiet" onClick={skip}>Skip</button>
                    </div>
            </Asked>
        </Dialog>
    );
}

const DIALOGS = { offer: Offer, feedback: Feedback, back: WentBack };
const BELONGS_TO = { offer: 'old', feedback: 'new', back: 'old' };

// look: the one on screen, or null while one is giving way to the other
function LookPrompts({ look }) {
    const prompt = useLookPrompt();
    const isHeld = useIsHeld();
    const wanted = prompt && BELONGS_TO[prompt] === look ? prompt : null;
    const [shown, setShown] = useState(wanted);
    if (!shown && wanted) setShown(wanted);
    const Question = DIALOGS[shown];
    return Question ? <Question key={shown} isOpen={wanted === shown || isHeld} onClosed={() => setShown(null)} /> : null;
}

export default LookPrompts;
