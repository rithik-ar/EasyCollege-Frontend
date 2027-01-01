import React, { useEffect, useSyncExternalStore } from 'react';
import { barColours } from '../scene/edge';

const DARK = '(prefers-color-scheme: dark)';
const subscribe = (notify) => {
    const dark = window.matchMedia(DARK);
    dark.addEventListener('change', notify);
    window.addEventListener('resize', notify);
    return () => {
        dark.removeEventListener('change', notify);
        window.removeEventListener('resize', notify);
    };
};

// So the dark behind a sheet knows about them (base.css)
const tell = () => { document.documentElement.classList.toggle('has-bars', Boolean(document.querySelector('.cp-brow'))); };

// Where the browser paints its own bars, the page starts and ends in their colours and fades into its own, so there is
// no seam. Lies over the campus and under everything else; the profile's room has its own pair. only: 'top' or 'foot'
function Bars({ only }) {
    const colours = useSyncExternalStore(subscribe, barColours);
    useEffect(() => {
        tell();
        return tell;
    }, [colours]);
    if (!colours) return null;
    const [top, foot] = colours.split('|');
    return (
        <>
            {top && only !== 'foot' && <i className="cp-brow" style={{ '--bar': top }} aria-hidden="true" />}
            {foot && only !== 'top' && <i className="cp-foot" style={{ '--bar': foot }} aria-hidden="true" />}
        </>
    );
}

export default Bars;
