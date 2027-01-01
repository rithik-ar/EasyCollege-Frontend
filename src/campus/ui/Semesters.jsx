import React, { useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { courseKey } from '../model/cgpa';
import { plural, tidyName } from '../model/names';
import LiveFigure from './LiveFigure';
import { useFolds } from './useFolds';

const figure = (value, row) => <em><LiveFigure value={value ?? 0} text={value === null ? '–' : value.toFixed(2)} after={140 + row * 35} /></em>;

// Every semester with its GPA and the CGPA up to it, latest first, opening into its courses.
// Any course can be left out.
function Semesters({ student }) {
    const { totals, excluded, toggleExcluded } = student;
    const { semesters } = totals;
    const [open, setOpen] = useState(() => new Set(semesters.length ? [semesters.at(-1).number] : []));
    const list = useRef(null);
    const fold = useFolds(list);
    const toggle = (number) => fold(() => setOpen(prev => {
        const next = new Set(prev);
        if (!next.delete(number)) next.add(number);
        return next;
    }));
    if (!semesters.length) return <p className="cp-note">Each semester shows up here with its courses once results are out.</p>;
    return (
        <>
            <div className="cp-sem-head"><h2>Every course so far</h2><span>GPA</span><span>CGPA</span><i /></div>
            <ol className="cp-sems" ref={list}>
                {[...semesters].reverse().map((sem, row) => {
                    const isOpen = open.has(sem.number);
                    const all = sem.subjects.length;
                    return (
                        <li key={sem.number}>
                            <button type="button" className="cp-sem" aria-expanded={isOpen} onClick={() => toggle(sem.number)}>
                                <span><b>Sem {sem.number}</b><small>{sem.counted < all ? `${sem.counted} of ${plural(all, 'course')}` : plural(all, 'course')}</small></span>
                                {figure(sem.gpa, row)}{figure(sem.cgpa, row)}<ChevronDown />
                            </button>
                            <div className={isOpen ? 'cp-drawer is-open' : 'cp-drawer'}>
                                {sem.subjects.map(subject => {
                                    const key = courseKey(subject);
                                    return (
                                        <button type="button" key={key} className="cp-subject" role="checkbox" aria-checked={!excluded.has(key)} onClick={() => toggleExcluded(key)}>
                                            <i><Check /></i>
                                            <span>{tidyName(subject.title)}<small>{subject.course}, {subject.credits ? plural(Number(subject.credits), 'credit') : 'no credits'}</small></span>
                                            <span>{subject.grade}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </li>
                    );
                })}
            </ol>
            <p className="cp-note is-small">Untick a course that shouldn't count, like fast track or an extra elective.</p>
        </>
    );
}

export default Semesters;
