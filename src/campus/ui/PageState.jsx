import React, { useState } from 'react';
import { friendlyError } from '../../utils/friendlyError';

// What a page says when it has nothing to show: still loading, failed (with a retry), or simply empty
// eCampus leaves a table out both when it's struggling and when there is nothing to list, and the API can't tell
// which. Only for that answer: what else it could be.
const HINTS = {
    timetable: "If your semester has only just started, it may not be out yet.",
    attendance: 'If your semester has only just started, there may be none yet.',
    internals: 'If your semester has only just started, there may be none yet.',
    cgpa: "If you're in your first semester, there are no results to show yet."
};

export function Failed({ resource, name, onRetry }) {
    const hint = /(unavailable|not available)\.$/.test(resource.error) && HINTS[name];
    return (
        <div className="cp-empty" role="alert">
            <p>{friendlyError(resource.error)}{hint && <small>{hint}</small>}</p>
            <button type="button" className="cp-button is-main" onClick={onRetry} disabled={resource.status === 'loading'}>Try again</button>
        </div>
    );
}

export function Waiting({ rows = 4, label = 'Checking eCampus' }) {
    return (
        <div className="cp-waiting" role="status" aria-label={label}>
            {Array.from({ length: rows }, (_, i) => <i key={i} style={{ '--i': i }} />)}
        </div>
    );
}

// The week before anything is known about it: five empty days
export function WaitingWeek() {
    return <div className="cp-weekwait" role="status" aria-label="Checking your timetable">{Array.from({ length: 40 }, (_, i) => <i key={i} style={{ '--i': (i % 5) + Math.floor(i / 5) }} />)}</div>;
}

// A line that isn't always there: it opens a gap for itself, and closes it again with its words still in it
export function FoldingLine({ text, className, role = 'status', foldClass = '' }) {
    const [last, setLast] = useState(text);
    if (text && text !== last) setLast(text);
    return <div className={`cp-fold ${foldClass}${text ? ' is-open' : ''}`}><div>{last && <p className={className} role={role}>{last}</p>}</div></div>;
}

// Opens above what's on screen when a refresh fails, and folds away again
export function Stale({ resource }) {
    const text = resource.error && resource.data ? `Couldn't refresh. ${friendlyError(resource.error)}` : '';
    return <FoldingLine text={text} className="cp-stale" role="alert" foldClass="cp-stale-fold" />;
}
