import { useEffect, useRef, useState } from 'react';
import { formatMark } from '../model/marks';
import { useHold } from './useHold';

const round = (value) => Math.round(value * 100) / 100;

// One mark that can be tried out: type it, press − or + (hold to run), or use the up and down arrows.
// Returns the props of its three parts. onChange(undefined): back to the real mark
export function useMark({ part, value, isPicked, onPick, onChange }) {
    const [typing, setTyping] = useState(null);
    const input = useRef(null);
    useEffect(() => setTyping(null), [part]);

    const step = part.max >= 25 ? 1 : 0.5;
    // to the next whole step, so 33.5 goes to 34 and not to 34.5
    const nudge = (way) => {
        const from = value ?? 0;
        const next = way > 0 ? Math.floor(from / step + 1e-6) + 1 : Math.ceil(from / step - 1e-6) - 1;
        setTyping(null);
        onPick();
        onChange(Math.min(part.max, Math.max(0, round(next * step))));
    };
    const isMost = value !== null && value >= part.max;
    const less = useHold(() => nudge(-1), !value, { isLong: true });
    const more = useHold(() => nudge(1), isMost, { isLong: true });

    // picked on the building while another one is being typed: ready to type here
    useEffect(() => {
        const at = document.activeElement;
        if (isPicked && at !== input.current && at?.closest?.('[data-marks]') && at.matches('input')) input.current?.focus({ preventScroll: true });
    }, [isPicked]);

    const type = (text) => {
        setTyping(text);
        const cleaned = text.trim().replace(',', '.');
        if (cleaned === '') onChange(undefined);
        else if (Number.isFinite(Number(cleaned))) onChange(Math.min(part.max, Math.max(0, round(Number(cleaned)))));
    };
    return {
        less: { ...less, type: 'button', tabIndex: -1, disabled: !value, 'aria-label': `${part.name}, less` },
        more: { ...more, type: 'button', tabIndex: -1, disabled: isMost, 'aria-label': `${part.name}, more` },
        field: {
            ref: input, inputMode: 'decimal', enterKeyHint: 'done', autoComplete: 'off', placeholder: '–', 'aria-label': `${part.name}, out of ${part.max}`,
            value: typing ?? (value === null ? '' : formatMark(value)),
            onFocus: (event) => {
                onPick();
                event.target.select();
            },
            onChange: event => type(event.target.value),
            onBlur: () => setTyping(null),
            onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === 'Escape') event.target.blur();
                if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                event.preventDefault();
                nudge(event.key === 'ArrowUp' ? 1 : -1);
                requestAnimationFrame(() => input.current?.select()); // typing next replaces it
            }
        }
    };
}
