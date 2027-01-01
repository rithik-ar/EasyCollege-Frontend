// One course opened up on a phone: what it comes to, and every mark with − and + around it.
import React, { useState } from 'react';
import Becomes from './Becomes';
import Glide from './Glide';
import Was from './Was';
import { bestNextMark, formatMark, marksTone, resultOf } from '../model/marks';
import { useMark } from './useMark';

const stateOf = (isPicked, isTrying, value) => `cp-mark${isPicked ? ' is-picked' : ''}${isTrying ? ' is-trying' : value === null ? ' is-due' : ''}`;

// at: which row it is. Rows and their words keep their names from course to course, see phone/walk.js
function MarkRow({ at, part, value, isTrying, isPicked, onPick, onChange }) {
    const { less, more, field } = useMark({ part, value, isPicked, onPick, onChange });
    return (
        <li className={stateOf(isPicked, isTrying, value)} data-walk-row="">
            <b data-walk={`row-${at}-name`}>{part.name}</b>
            {part.value !== null && <Was key={part.value} value={formatMark(part.value)} isOn={isTrying} walk={`was-${at}`} />}
            <div className="cp-step" role="group" aria-label={part.name}>
                <button {...less}>−</button><input data-walk={`row-${at}-typed`} {...field} /><button {...more}>+</button>
            </div>
            <i data-walk={`row-${at}-of`}>/ {part.max}</i>
        </li>
    );
}

const FixedRow = ({ at, part, value, isPicked, onPick }) => (
    <li className={stateOf(isPicked, false, value)} onClick={onPick} data-walk-row="">
        <b data-walk={`row-${at}-name`}>{part.name}</b>
        <output data-walk={`row-${at}-mark`}>{formatMark(value)}</output>
        <i data-walk={`row-${at}-of`}>{part.max ? `/ ${part.max}` : ''}</i>
    </li>
);

function MarkEditor({ student, course, picked, onPick, narrow }) {
    const { internals, marks: allTries, tryMark, resetMarks } = student;
    const { marks } = course;
    const totals = internals[course.code];
    const tries = allTries[course.code] || {};
    const tone = marksTone(marks, totals);
    const empty = totals.total === null || (totals.none && !totals.trying);
    const soFar = totals.due.length && !empty && !(totals.trying && narrow) ? ' so far' : '';
    const next = bestNextMark(marks, totals, picked);

    const change = (index, value) => tryMark(course.code, index, value === marks.parts[index].value ? undefined : value);

    let note = '';
    if (!marks.editable) note = totals.total === null ? "eCampus doesn't say how these add up, so there's nothing to try here." : 'As eCampus shows it';
    else if (empty) note = 'No marks yet. Try some.';

    const goal = next ? `${formatMark(next.value)} in ${marks.parts[next.index].name} makes it ${next.converted} / ${marks.convertedTo}` : '';
    const [lastGoal, setLastGoal] = useState(goal); // keeps its words while it fades
    if (goal && goal !== lastGoal) setLastGoal(goal);

    return (
        <>
            <Glide as="div" id={course.code} className="cp-sum" mustFit>
                <div className="cp-total">
                    <small data-walk="label">{totals.converts ? 'Converted' : 'Total'}{soFar}</small>
                    <b data-walk="figure">
                        <Becomes key={course.code} {...resultOf(marks, totals)} tone={tone} />
                    </b>
                </div>
                {totals.converts && !empty && (
                    <div className="cp-total is-small"><small data-walk="label-2">Total</small><b data-walk="figure-2">{formatMark(totals.total)}<i> / {marks.outOf}</i></b></div>
                )}
                {note && <p data-walk="note">{note}</p>}
                {marks.editable && <button type="button" className="cp-link" disabled={!totals.trying} aria-label={`Reset ${course.name}`} onClick={() => resetMarks(course.code)}>Reset</button>}
            </Glide>
            {totals.converts && (
                <button type="button" className="cp-goal" data-walk="goal" disabled={!next}
                    onClick={() => { onPick(next.index); change(next.index, next.value); }}>
                    {lastGoal || '–'}
                </button>
            )}
            <ol className="cp-marks" data-marks="">
                {marks.parts.map((part, i) => (marks.editable ? (
                    <MarkRow key={i} at={i} part={part} value={totals.values[i]} isTrying={tries[i] !== undefined} isPicked={i === picked}
                        onPick={() => onPick(i)} onChange={value => change(i, value)} />
                ) : <FixedRow key={i} at={i} part={part} value={totals.values[i]} isPicked={i === picked} onPick={() => onPick(i)} />))}
            </ol>
        </>
    );
}

export default MarkEditor;
