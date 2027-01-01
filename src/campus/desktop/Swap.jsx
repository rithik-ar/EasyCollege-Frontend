import React, { useLayoutEffect, useRef } from 'react';
import { prefersStill } from '../ui/prefersStill';

// Contents that belong to one thing at a time: when `id` changes, the old ones fade where they stand while the new
// ones arrive, so there is never an empty moment in between.
function Swap({ id, className, children }) {
    const box = useRef(null);
    const last = useRef({ id, node: null });
    useLayoutEffect(() => {
        const node = box.current.firstChild;
        const { id: before, node: old } = last.current;
        last.current = { id, node };
        if (before === id || !old || old === node || prefersStill()) return;
        // React has let go of the old one, so it can stay a moment longer as a picture of itself
        old.inert = true;
        old.setAttribute('aria-hidden', 'true');
        Object.assign(old.style, { position: 'absolute', inset: '0 0 auto' });
        box.current.append(old);
        old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'ease-out', fill: 'forwards' }).onfinish = () => old.remove();
        node.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 280, delay: 50, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'backwards' });
    }, [id]);
    return <div className="cp-swap" ref={box}><div key={id} className={className}>{children}</div></div>;
}

export default Swap;
