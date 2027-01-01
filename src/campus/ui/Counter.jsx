import React from 'react';
import { useHold } from './useHold';

// − Attend 2 +   The label sits inside on a phone and is hidden where a table column already says it.
function Counter({ label, course, value, onChange }) {
    const less = useHold(() => onChange(-1), value === 0);
    const more = useHold(() => onChange(1), false);
    return (
        <div className={value > 0 ? 'cp-counter is-on' : 'cp-counter'} role="group" aria-label={`${label} ${course}`}>
            <button type="button" {...less} disabled={value === 0} aria-label={`${label} one less`}>−</button>
            <span><small>{label}</small><output>{value}</output></span>
            <button type="button" {...more} aria-label={`${label} one more`}>+</button>
        </div>
    );
}

export default Counter;
