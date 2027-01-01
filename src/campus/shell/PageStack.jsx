import React, { useEffect, useRef, useState } from 'react';

const LEAVE = 150; // the old page only fades where it stands, then it's gone

// Shows one page at a time and lets the previous one fade out before it is removed
function PageStack({ id, children }) {
    const [leaving, setLeaving] = useState(null);
    const current = useRef({ id, children });

    if (current.current.id !== id) {
        const old = current.current;
        current.current = { id, children };
        if (leaving?.id !== old.id) setLeaving(old);
    } else {
        current.current.children = children;
    }

    useEffect(() => {
        if (!leaving) return undefined;
        const timer = setTimeout(() => setLeaving(null), LEAVE);
        return () => clearTimeout(timer);
    }, [leaving]);

    const pages = leaving && leaving.id !== id ? [leaving, { id, children }] : [{ id, children }];
    return pages.map(page => {
        const gone = page.id !== id;
        return (
            <div key={page.id} className={gone ? 'cp-page is-leaving' : 'cp-page'} data-page={page.id}
                data-leaving={gone ? '' : undefined} inert={gone} aria-hidden={gone || undefined}>
                {page.children}
            </div>
        );
    });
}

export default PageStack;
