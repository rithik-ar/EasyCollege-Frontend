import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Stage from '../ui/Stage';
import FitText from '../ui/FitText';
import Peek from './Peek';
import MarkBoxes from './MarkBoxes';
import Becomes from '../ui/Becomes';
import LiveFigure from '../ui/LiveFigure';
import Swap from './Swap';
import { Failed, Stale, Waiting } from '../ui/PageState';
import { useKeys } from '../ui/useKeys';
import { bestNextMark, formatMark, marksTone, resultOf } from '../model/marks';
import { useStudent } from '../data/StudentContext';
import { useScene } from '../shell/SceneContext';

// The buildings are the list. The open one shows its marks floor by floor where it stands, and below it they can
// be changed.
function Totals({ marks, totals }) {
    const empty = totals.total === null || (totals.none && !totals.trying);
    const soFar = totals.due.length && !empty ? ' so far' : '';
    const result = resultOf(marks, totals);
    const sum = resultOf(marks, totals, { isSum: true });
    const tone = marksTone(marks, totals);
    // What a converted mark would become reaches over the sum beside it, which goes down a line meanwhile. A sum alone, 24.75 of 60,
    // is too long for that: what it was stands under it. Either way the boxes never move
    return (
        <div className={result.isOn ? 'cp-sum is-tried' : 'cp-sum'}>
            <div className="cp-total">
                <small>{totals.converts ? 'Converted' : 'Total'}{soFar}</small>
                <b>{totals.converts ? <Becomes {...result} tone={tone} /> : <><LiveFigure value={Number(result.now)} text={result.now} tone={tone} /><i>{result.unit}</i></>}</b>
            </div>
            {totals.converts && !empty && <div className="cp-total is-small"><small>Total</small><b>{sum.now}<i>{sum.unit}</i></b></div>}
            <p className="cp-sum-under" aria-hidden={!result.isOn}>{totals.converts ? <>Total {sum.real}<i className="cp-to">→</i>{sum.now}{sum.unit}</> : `was ${result.real}`}</p>
        </div>
    );
}

function MarksPage({ page, onPart }) {
    const student = useStudent();
    const { hover, partAt } = useScene();
    const [, setParams] = useSearchParams();
    const { courses, internals, resources, load, resetMarks, tryMark } = student;
    const resource = resources.internals;
    const rows = courses.filter(course => course.marks);
    const at = rows.findIndex(course => course.code === page.course);
    const course = rows[at];
    const open = (code) => setParams({ course: code }, { replace: true });
    const move = (by) => () => { if (rows[at + by]) open(rows[at + by].code); };
    useKeys({ ArrowRight: move(1), ArrowLeft: move(-1) });
    useEffect(() => () => hover(null), [hover]);

    const totals = course && internals[course.code];
    const next = course ? bestNextMark(course.marks, totals, page.part) : null;
    const goal = next ? `${formatMark(next.value)} in ${course.marks.parts[next.index].name} makes it ${next.converted} / ${course.marks.convertedTo}` : '';
    const [lastGoal, setLastGoal] = useState(goal); // keeps its words while it fades
    if (goal && goal !== lastGoal) setLastGoal(goal);

    if (!course) {
        return (
            <div className="cp-full is-marks">
                <Stage />
                {resource.status === 'loading' ? <div className="cp-below"><Waiting rows={3} label="Checking your marks" /></div> : (
                    <div className="cp-column">
                        {resource.status === 'failed' && <Failed resource={resource} name="internals" onRetry={() => load('internals')} />}
                        {resource.data && <p className="cp-note">No marks on eCampus yet. They show up here as they come in.</p>}
                    </div>
                )}
            </div>
        );
    }
    const pick = (code, event) => {
        if (code !== course.code) return open(code);
        const part = event && partAt(event);
        return part === null || part === undefined ? undefined : onPart(part);
    };
    const about = (code) => {
        const item = rows.find(row => row.code === code);
        if (!item || code === course.code) return null;
        const values = internals[code].values;
        return { title: item.name, facts: item.marks.parts.map((part, i) => [part.name, `${formatMark(values[i])}${part.max ? ` / ${part.max}` : ''}`]) };
    };
    const { marks } = course;
    let note = '';
    if (!marks.editable) note = totals.total === null ? "eCampus doesn't say how these add up, so there's nothing to try here." : 'As eCampus shows it.';
    else if (totals.none && !totals.trying) note = 'No marks yet. Try some.';
    return (
        <div className="cp-full is-marks">
            <Stage onPick={pick} />
            <nav className="cp-unseen" aria-label="Courses">
                {rows.map(item => (
                    <button type="button" key={item.code} aria-current={item.code === course.code || undefined} onFocus={() => hover(item.code)} onBlur={() => hover(null)} onClick={() => open(item.code)}>{item.name}</button>
                ))}
            </nav>
            <section className={resource.refreshing ? 'cp-below is-busy' : 'cp-below'} aria-label={course.name}>
                <Stale resource={resource} />
                <Swap className="cp-course-now" id={course.code}>
                    <header>
                        <FitText className="cp-title">{course.name}</FitText>
                        {note && <p>{note}</p>}
                        {marks.editable && <button type="button" className="cp-link" disabled={!totals.trying} aria-label={`Reset ${course.name}`} onClick={() => resetMarks(course.code)}>Reset</button>}
                        {totals.converts && (
                            <button type="button" className="cp-goal" disabled={!next} onClick={() => { onPart(next.index); tryMark(course.code, next.index, next.value === marks.parts[next.index].value ? undefined : next.value); }}>{lastGoal || '–'}</button>
                        )}
                    </header>
                    <Totals marks={marks} totals={totals} />
                    <MarkBoxes student={student} course={course} picked={page.part} onPick={onPart} />
                </Swap>
            </section>
            <Peek about={about} />
        </div>
    );
}

export default MarksPage;
