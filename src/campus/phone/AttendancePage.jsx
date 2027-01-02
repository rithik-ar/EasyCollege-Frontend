import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Stage from '../ui/Stage';
import TableTop, { PressedCampus } from './TableTop';
import Counter from '../ui/Counter';
import AttendanceLine from '../ui/AttendanceLine';
import FitText from '../ui/FitText';
import { Failed, Stale, Waiting } from '../ui/PageState';
import { useStudent } from '../data/StudentContext';
import { useScene } from '../shell/SceneContext';
import { prefersStill } from '../ui/prefersStill';
import { useFolds } from '../ui/useFolds';

const KINDS = [{ key: 'attend', label: 'Attend' }, { key: 'bunk', label: 'Bunk' }, { key: 'exemption', label: 'Exempt' }];

function CourseRow({ course, entry, isOpen, onOpen, onChange, onReset }) {
    const { now, counts, changed } = entry;
    return (
        <li data-course={course.code}>
            <div className="cp-course">
                <button type="button" className="cp-name" aria-expanded={isOpen} onClick={onOpen}>
                    <FitText>{course.short}</FitText><ChevronDown />
                </button>
                <button type="button" className="cp-link" disabled={!changed} onClick={onReset} aria-label={`Reset ${course.name}`}>Reset</button>
            </div>
            <AttendanceLine entry={entry} />
            <div className={isOpen ? 'cp-drawer is-open' : 'cp-drawer'}>
                <p className="cp-facts">
                    <span>Present <b>{now.present}</b></span><span>Absent <b>{now.absent}</b></span><span>Exempt <b>{now.exempt}</b></span>
                </p>
            </div>
            {now.canTry && (
                <div className="cp-counters">
                    {KINDS.map(({ key, label }) => (
                        <Counter key={key} label={label} course={course.name} value={counts[key]} onChange={delta => onChange(key, delta)} />
                    ))}
                </div>
            )}
        </li>
    );
}

function AttendancePage() {
    const student = useStudent();
    const { hover } = useScene();
    const { courses, week, attendance, resources, changeCount, resetAttendance, load } = student;
    const [open, setOpen] = useState(() => new Set());
    const list = useRef(null);
    const layers = useRef({});
    const fold = useFolds(list);
    const resource = resources.attendance;
    const rows = courses.filter(course => attendance[course.code]);
    const changed = rows.some(course => attendance[course.code].changed);

    const toggle = (code) => setOpen(prev => {
        const next = new Set(prev);
        if (!next.delete(code)) next.add(code);
        return next;
    });
    // A pressed building brings its row up to just under the table
    const show = useCallback((code) => {
        hover(code);
        const row = list.current?.querySelector(`[data-course="${code}"]`);
        const page = row?.closest('.cp-scroll');
        const table = page?.querySelector('.cp-tabletop');
        if (page) page.scrollTo({ top: row.offsetTop + list.current.parentNode.offsetTop - 6 - (getComputedStyle(table).position === 'sticky' ? table.offsetHeight : 0), behavior: prefersStill() ? 'auto' : 'smooth' });
    }, [hover]);
    useEffect(() => () => hover(null), [hover]);

    if (resource.code === 'attendance_paused') {
        return (
            <div className="cp-scroll">
                <Stage />
                <div className="cp-body cp-paused">
                    <h2>eCampus has taken attendance down for now.</h2>
                    <p>This usually happens when a semester ends. Your timetable, marks and CGPA still work.</p>
                    <button type="button" className="cp-button is-main is-big" onClick={() => load('attendance', true)}>Check again</button>
                </div>
            </div>
        );
    }
    return (
        <>
            <PressedCampus layers={layers} />
            <div className="cp-scroll">
                <Stage className={rows.length || resource.status === 'loading' ? 'is-figures' : ''} onPick={show} />
                <TableTop layers={layers} onPick={show} />
                <div className={resource.refreshing ? 'cp-body is-busy' : 'cp-body'}>
                    {rows.length > 0 && (
                        <div className="cp-sticky cp-line">
                            <p>Press + to try classes ahead</p>
                            <button type="button" className="cp-link" disabled={!changed} onClick={() => resetAttendance()}>Clear all</button>
                        </div>
                    )}
                    <Stale resource={resource} />
                    {resource.status === 'loading' && <Waiting rows={4} />}
                    {resource.status === 'failed' && <Failed resource={resource} name="attendance" onRetry={() => load('attendance')} />}
                    {resource.data && !rows.length && <p className="cp-note">No attendance on eCampus yet. It shows up here once your classes start.</p>}
                    <ol className="cp-courses" ref={list}>
                        {rows.map(course => (
                            <CourseRow key={course.code} course={course} entry={attendance[course.code]} isOpen={open.has(course.code)}
                                onOpen={() => fold(() => toggle(course.code))} onChange={(kind, delta) => changeCount(course.code, kind, delta)}
                                onReset={() => resetAttendance(course.code, week.classes.filter(item => item.code === course.code).map(item => item.id))} />
                        ))}
                    </ol>
                </div>
            </div>
        </>
    );
}

export default AttendancePage;
