import React from 'react';
import { formatMark } from '../model/marks';
import { useMark } from '../ui/useMark';

function MarkBox({ part, value, isTrying, isPicked, onPick, onChange }) {
    const { less, more, field } = useMark({ part, value, isPicked, onPick, onChange });
    return (
        <li className={`cp-box${isPicked ? ' is-picked' : ''}${isTrying ? ' is-trying' : value === null ? ' is-due' : ''}`}>
            <b>{part.name}</b>
            <div role="group" aria-label={part.name}><button {...less}>−</button><input {...field} /><button {...more}>+</button></div>
            <i>{value === null ? `not out yet, of ${part.max}` : isTrying && part.value !== null ? `was ${formatMark(part.value)}` : `of ${part.max}`}</i>
        </li>
    );
}

const FixedBox = ({ part, value }) => <li className="cp-box is-fixed"><b>{part.name}</b><output>{formatMark(value)}</output><i>{part.max ? `of ${part.max}` : ''}</i></li>;

// Every mark of the open course in one row, in the order they stand on its building from the top down. A full row
// ends at the page's edge; a few marks stay beside the total.
function MarkBoxes({ student, course, picked, onPick }) {
    const { internals, marks: allTries, tryMark } = student;
    const { marks } = course;
    const totals = internals[course.code];
    const tries = allTries[course.code] || {};
    return (
        <ol className="cp-boxes" data-marks="" style={{ '--n': marks.parts.length, '--wide': marks.parts.length > 4 ? '1fr' : '156px' }}>
            {marks.parts.map((part, i) => (marks.editable ? (
                <MarkBox key={part.name + i} part={part} value={totals.values[i]} isTrying={tries[i] !== undefined} isPicked={i === picked}
                    onPick={() => onPick(i)} onChange={value => tryMark(course.code, i, value === part.value ? undefined : value)} />
            ) : <FixedBox key={part.name + i} part={part} value={totals.values[i]} />))}
        </ol>
    );
}

export default MarkBoxes;
