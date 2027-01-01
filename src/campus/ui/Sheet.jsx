// Every detour opens here: a sheet from the bottom on a phone, a dialog in the middle on a desktop.
import React, { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useScene } from '../shell/SceneContext';
import { useSheet } from './useSheet';

function Sheet({ title, heading, desktop, isOpen, onClose, onClosed, children }) {
    const titleId = useId();
    const { cover } = useScene();
    // On a phone a sheet hides most of the campus. It stands still while one comes up, and as long as a tall one lies there:
    // then nothing takes time away from the sheet. What has changed meanwhile is seen as the sheet goes down
    const onRest = () => { if (!desktop) cover('sheet', sheet.current.offsetHeight > sheet.current.parentNode.clientHeight * 0.6); };
    const { sheet, scrim, grab } = useSheet({ isOpen, desktop, onClose, onClosed, onRest });
    useLayoutEffect(() => {
        if (desktop || !isOpen) return undefined;
        cover('sheet', true);
        return () => cover('sheet', false);
    }, [isOpen, desktop, cover]);
    const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });

    // Focus goes back where it was. That nothing behind can be reached while this is open is the shell's business (isBehind in Shell.jsx)
    useEffect(() => {
        if (!isOpen) return undefined;
        const back = document.activeElement;
        sheet.current.focus({ preventScroll: true });
        const onKey = (event) => {
            if (event.key !== 'Escape') return;
            event.stopPropagation();
            close.current();
        };
        document.addEventListener('keydown', onKey, true);
        return () => {
            document.removeEventListener('keydown', onKey, true);
            back?.focus?.({ preventScroll: true });
        };
    }, [isOpen, sheet]);

    return (
        <>
            <div className={isOpen ? 'cp-scrim is-open' : 'cp-scrim'} ref={scrim} onClick={onClose} />
            <div className="cp-sheet" ref={sheet} data-desktop={desktop ? '1' : undefined} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
                <div className="cp-grip" {...grab} aria-hidden="true" />
                {desktop && <button type="button" className="cp-close" onClick={onClose} aria-label="Close"><X /></button>}
                <h2 id={titleId} {...grab}>{title}{heading}</h2>
                <div className="cp-sheet-body">{children}</div>
            </div>
        </>
    );
}

export default Sheet;
