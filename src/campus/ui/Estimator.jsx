// What this semester could do to the CGPA: pick the grades you expect, or start from a target.
import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeftRight, ChevronDown } from 'lucide-react';
import { changeFromCurrent } from '../../utils/cgpaEstimate';
import { useStudent } from '../data/StudentContext';
import { plural } from '../model/names';
import LiveFigure from './LiveFigure';
import { passThrough } from './passThrough';
import { useFolds } from './useFolds';
import { useHold } from './useHold';

const two = (value) => (value === null || value === undefined ? '–' : value.toFixed(2));

export function Change({ value, from }) {
    const change = changeFromCurrent(from, value);
    if (!change) return null;
    return <i className={change > 0 ? 'cp-change is-up' : 'cp-change is-down'}>{change > 0 ? '+' : '−'}{Math.abs(change).toFixed(2)}</i>;
}

export function EstimateResult() {
    const { estimated, semester, totals } = useStudent();
    if (!estimated.rows.length) return null;
    return (
        <span className="cp-result-pair">
            <span><small>CGPA after sem {semester}</small><LiveFigure value={estimated.picked.cgpa ?? 0} text={two(estimated.picked.cgpa)} after={0} /><Change value={estimated.picked.cgpa} from={totals.cgpa} /></span>
            <span><small>Sem GPA</small><LiveFigure value={estimated.picked.semGpa ?? 0} text={two(estimated.picked.semGpa)} after={0} /></span>
        </span>
    );
}

// Start from a target, or the other way round from a sem GPA. What is set stands on the left, what comes of it on the
// right, and ⇄ between them makes the two trade places. Laid out like the grades below it: its name, and its own way back
export function Target() {
    const { estimate, estimated, setEstimate, resetTarget, totals, semester } = useStudent();
    const name = useRef(null);
    const input = useRef(null);
    const result = useRef(null);
    const isSem = estimate.mode === 'sem';
    const text = estimate[estimate.mode];
    const { answer, typed, semCredits, picked } = estimated;

    let label = isSem ? `CGPA after sem ${semester}` : 'Sem GPA needed';
    let value = null;
    let words = '';
    let tone = '';
    let note = '';
    if (text !== '' && typed === null) note = `Enter a ${isSem ? 'GPA' : 'CGPA'} up to 10`;
    else if (!semCredits) note = 'Count at least one course first';
    else if (answer?.kind === 'cgpa') value = answer.value;
    else if (answer?.status === 'unreachable') {
        label = 'Best you can reach';
        value = answer.bestCgpa;
        tone = 'is-risk';
    } else if (answer?.status === 'secured') {
        words = 'Any pass';
        tone = 'is-good';
    } else if (answer) value = answer.neededGpa;

    const write = (next) => setEstimate({ [estimate.mode]: next });
    // steps of 0.05, starting from the number the student would compare with
    const step = (direction) => {
        const from = typed ?? (isSem ? picked.semGpa : totals.cgpa ?? picked.cgpa) ?? 8;
        const units = from / 0.05;
        const next = direction > 0 ? Math.floor(units + 1e-6) + 1 : Math.ceil(units - 1e-6) - 1;
        write(Math.min(10, Math.max(0.05, next * 0.05)).toFixed(2));
    };
    const less = useHold(() => step(-1), typed !== null && typed <= 0.05);
    const more = useHold(() => step(1), typed !== null && typed >= 10);
    const turnRound = () => passThrough([
        { node: name.current, toSwitch: 1 },
        { node: input.current, toSwitch: 1 },
        { node: result.current, toSwitch: -1 }
    ], () => flushSync(() => setEstimate({ mode: isSem ? 'target' : 'sem' })));

    const what = isSem ? 'sem GPA' : 'target CGPA';
    return (
        <div className="cp-target">
            <div className="cp-target-head">
                <label htmlFor="cp-target" ref={name}>{isSem ? 'If sem GPA is' : 'Target CGPA'}</label>
                <button type="button" className="cp-link" disabled={!text} aria-label={`Reset the ${what}`} onClick={resetTarget}>Reset</button>
            </div>
            <div className={text ? 'cp-target-row is-trying' : 'cp-target-row'}>
                <div className="cp-step" role="group" aria-label={what}>
                    <button type="button" {...less} disabled={typed !== null && typed <= 0.05} aria-label={`Lower the ${what}`}>−</button>
                    <input id="cp-target" ref={input} inputMode="decimal" enterKeyHint="done" autoComplete="off" placeholder="Set" value={text}
                        onFocus={event => event.target.select()} onKeyDown={event => { if (event.key === 'Enter') event.target.blur(); }}
                        onChange={event => write(event.target.value.replace(',', '.').replace(/[^\d.]/g, '').slice(0, 5))} />
                    <button type="button" {...more} disabled={typed !== null && typed >= 10} aria-label={`Raise the ${what}`}>+</button>
                </div>
                <button type="button" className={isSem ? 'cp-turn is-turned' : 'cp-turn'} aria-label={isSem ? 'Start from a target CGPA instead' : 'Start from a sem GPA instead'} onClick={turnRound}><ArrowLeftRight /></button>
                <div className="cp-target-answer" aria-live="polite" ref={result}>
                    {note ? <p key="note">{note}</p> : (
                        <React.Fragment key={estimate.mode}>
                            <span>{label}</span>
                            <div className={tone || undefined}>{answer?.kind === 'cgpa' && <Change value={value} from={totals.cgpa} />}<LiveFigure value={value ?? 0} text={words || two(value)} /></div>
                        </React.Fragment>
                    )}
                </div>
            </div>
        </div>
    );
}

// columns: on a desktop every grade is out in the open, and the target stands above them (CgpaPage); on a phone a course opens to show them
function Estimator({ columns }) {
    const { estimated, setEstimate, resetGrades, resources, totals } = useStudent();
    const [open, setOpen] = useState(null);
    const list = useRef(null);
    const fold = useFolds(list);
    const later = useRef(0);
    useEffect(() => () => clearTimeout(later.current), []);

    if (!resources.cgpa.data) return null;
    if (!estimated.rows.length) return <p className="cp-note">This sem's courses aren't on eCampus yet. Come back once they are listed.</p>;

    const choose = (code, letter) => {
        setEstimate(prev => ({ grades: { ...prev.grades, [code]: letter }, leftOut: prev.leftOut.filter(item => item !== code) }));
        // the grade lights up under the finger first, then its row closes
        clearTimeout(later.current);
        if (!columns) later.current = setTimeout(() => fold(() => setOpen(null)), 220);
    };
    const press = (code) => {
        clearTimeout(later.current);
        fold(() => setOpen(code), { reveal: true });
    };
    const leave = (code) => setEstimate(prev => ({
        leftOut: prev.leftOut.includes(code) ? prev.leftOut.filter(item => item !== code) : [...prev.leftOut, code]
    }));
    return (
        <>
            {!columns && <Target />}
            <div className="cp-expect-head"><h3>Grades you expect</h3><button type="button" className="cp-link" disabled={estimated.isUntouched} aria-label="Reset the grades" onClick={resetGrades}>Reset</button></div>
            {totals.hasArrears && <p className="cp-note is-small">Arrears aren't included in this estimate.</p>}
            <div className={columns ? 'cp-expects is-table' : 'cp-expects'} ref={list}>
                {estimated.rows.map(({ course, letter, counted, chosen, points }) => {
                    const grades = (
                        <div className="cp-grades" role="group" aria-label={`Expected grade for ${course.name}`} style={{ '--n': estimated.scale.length }}>
                            {[...estimated.scale].reverse().map(entry => (
                                <button type="button" key={entry.letter} aria-pressed={counted && entry.letter === letter} aria-label={`${entry.letter}, ${entry.points} points`}
                                    onClick={() => choose(course.code, entry.letter)}><b>{entry.letter}</b><small>{entry.points}</small></button>
                            ))}
                        </div>
                    );
                    const isOpen = open === course.code;
                    const state = `cp-expect${counted ? '' : ' is-out'}${chosen && counted ? ' is-trying' : ''}`;
                    const leaveButton = <button type="button" className="cp-link" onClick={() => leave(course.code)}>{counted ? (columns ? 'Leave out' : 'Leave this course out') : (columns ? 'Count' : 'Count this course')}</button>;
                    if (columns) {
                        return (
                            <div className={state} key={course.code} data-id={course.code}>
                                <span><b>{course.short}</b><small>{plural(course.credits, 'credit')}</small></span>
                                {grades}{leaveButton}
                            </div>
                        );
                    }
                    return (
                        <div className={isOpen ? `${state} is-open` : state} key={course.code}>
                            <button type="button" className="cp-expect-name" aria-expanded={isOpen} onClick={() => press(isOpen ? null : course.code)}>
                                <span><b>{course.name}</b><small>{plural(course.credits, 'credit')}</small></span>
                                <em><LiveFigure value={counted ? points : 0} text={counted ? letter : 'Not counted'} /></em><ChevronDown />
                            </button>
                            <div className={isOpen ? 'cp-drawer is-open' : 'cp-drawer'}>{grades}{leaveButton}</div>
                        </div>
                    );
                })}
            </div>
        </>
    );
}

export default Estimator;
