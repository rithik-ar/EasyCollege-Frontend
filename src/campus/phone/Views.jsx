import React, { useLayoutEffect, useRef } from 'react';
import { lineUnder } from './fold';

const VIEWS = [['day', 'Day'], ['week', 'Week']];

// The way between the timetable's day and week: two words, and a line under the one that's open.
// Each view has its own; fold.js carries the line across.
function Views({ value, onChange }) {
    const box = useRef(null);
    useLayoutEffect(() => {
        const place = () => {
            const { x, width } = lineUnder(box.current, value);
            Object.assign(box.current.firstChild.style, { width: `${width}px`, transform: `translateX(${x}px)` });
        };
        place();
        const observer = new ResizeObserver(place); // the font can arrive late
        observer.observe(box.current);
        return () => observer.disconnect();
    }, [value]);
    return (
        <div className="cp-views" role="group" aria-label="View" ref={box}>
            <i />
            {VIEWS.map(([view, label]) => (
                <button type="button" key={view} data-view={view} aria-pressed={view === value} onClick={() => view !== value && onChange(view)}><span>{label}</span></button>
            ))}
        </div>
    );
}

export default Views;
