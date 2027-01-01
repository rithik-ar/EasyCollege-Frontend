import React, { useLayoutEffect, useRef } from 'react';

// One line that gets a little smaller before it is ever cut off
function FitText({ children, className = '', smallest = 14 }) {
    const ref = useRef(null);
    useLayoutEffect(() => {
        const node = ref.current;
        const fit = () => {
            if (node.style.fontSize) node.style.fontSize = ''; // writing it makes the browser lay the page out again
            if (!node.clientWidth) return;
            let size = parseFloat(getComputedStyle(node).fontSize);
            while (node.scrollWidth > node.clientWidth && size > smallest) {
                size -= 0.5;
                node.style.fontSize = `${size}px`;
            }
        };
        fit();
        let width = node.clientWidth;
        const observer = new ResizeObserver(() => {
            if (node.clientWidth === width) return;
            width = node.clientWidth;
            fit();
        });
        observer.observe(node);
        let here = true;
        // the real font is wider or narrower than the stand-in
        if (document.fonts?.status === 'loading') document.fonts.ready.then(() => { if (here) fit(); });
        return () => {
            here = false;
            observer.disconnect();
        };
    }, [children, smallest]);
    return <span ref={ref} className={`cp-fit ${className}`}>{children}</span>;
}

export default FitText;
