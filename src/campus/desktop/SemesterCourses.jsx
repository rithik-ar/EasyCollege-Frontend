import React, { useLayoutEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import Swap from './Swap';
import { courseKey } from '../model/cgpa';
import { plural, tidyName } from '../model/names';
import LiveFigure from '../ui/LiveFigure';

const two = (value) => (value === null ? '–' : value.toFixed(2));

// The semesters by name, for whoever doesn't think of clicking a hill, and the courses of the picked one.
// Any course can be left out.
function SemesterCourses({ student, at, onPick }) {
    const { totals, excluded, toggleExcluded } = student;
    const { semesters } = totals;
    const tabs = useRef(null);
    // one line slides to the picked semester
    useLayoutEffect(() => {
        const place = () => {
            const tab = tabs.current?.querySelector('[aria-selected=true]');
            if (tab) Object.assign(tabs.current.firstChild.style, { width: `${tab.offsetWidth - 28}px`, transform: `translateX(${tab.offsetLeft + 14}px)` });
        };
        place();
        if (!tabs.current) return undefined;
        const observer = new ResizeObserver(place);
        observer.observe(tabs.current);
        return () => observer.disconnect();
    }, [at, semesters.length]);

    if (!semesters.length) return <p className="cp-note">Each semester shows up here with its courses once results are out.</p>;
    const sem = semesters[at] || semesters.at(-1); // a page on its way out can still hold the place from before the results
    return (
        <>
            <div className="cp-semtabs" role="tablist" aria-label="Semesters" ref={tabs}>
                <i />
                {semesters.map((item, i) => (
                    <button type="button" role="tab" key={item.number} aria-selected={i === at} onClick={() => onPick(i)}>Sem {item.number}<em><LiveFigure value={item.gpa ?? 0} text={two(item.gpa)} after={120 + i * 25} /></em></button>
                ))}
            </div>
            <Swap id={sem.number}>
                <div className="cp-subjects" role="tabpanel" aria-label={`Semester ${sem.number}, ${plural(sem.subjects.length, 'course')}`}>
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
                <p className="cp-note is-small">Untick a course that shouldn&apos;t count, like fast track or an extra elective.</p>
            </Swap>
        </>
    );
}

export default SemesterCourses;
