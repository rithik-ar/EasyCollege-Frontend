import { useEffect, useRef } from 'react';

const isTyping = (target) => target.closest?.('input:not([type=range]):not([type=checkbox]), textarea, select, [contenteditable]');

// keys: { ArrowDown: handler, 1: handler }. Quiet while typing, while a dialog is open, or with a modifier held.
export function useKeys(keys) {
    const latest = useRef(keys);
    useEffect(() => { latest.current = keys; });
    useEffect(() => {
        const onKey = (event) => {
            const handler = latest.current[event.key];
            if (!handler || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
            if (event.key.startsWith('Arrow') && event.target.type === 'range') return;
            if (document.querySelector('[role=dialog]')) return;
            event.preventDefault();
            handler();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);
}
