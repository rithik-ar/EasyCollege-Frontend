import React from 'react';
import { formatMark, marksTone, resultOf, tinyPartName } from '../model/marks';

export function Parts({ marks, totals, tries = {} }) {
    return (
        <span className="cp-parts">
            {marks.parts.map((part, i) => (
                <span key={part.name + i} className={tries[i] !== undefined ? 'is-trying' : undefined}>
                    <i>{tinyPartName(part.name)}</i>{' '}
                    <b className={totals.values[i] === null ? 'is-due' : undefined}>{formatMark(totals.values[i])}</b>
                </span>
            ))}
        </span>
    );
}

export function Result({ marks, totals }) {
    if (totals.none || totals.total === null) return <span className="cp-result is-none">–</span>;
    const { real, now, isOn, unit } = resultOf(marks, totals);
    return (
        <span className={`cp-result is-${marksTone(marks, totals)}`}>
            {now}<i>{unit.replaceAll(' ', '')}</i>
            <small>{isOn ? `was ${real}` : totals.converts ? 'converted' : 'total'}</small>
        </span>
    );
}
