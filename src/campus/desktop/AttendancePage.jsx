import React, { useCallback, useEffect, useRef, useState } from 'react';
import Stage from '../ui/Stage';
import Counter from '../ui/Counter';
import LiveFigure from '../ui/LiveFigure';
import Was from '../ui/Was';
import FitText from '../ui/FitText';
import { Failed, Stale, Waiting } from '../ui/PageState';
import { useKeys } from '../ui/useKeys';
import { attendanceTone } from '../model/attendance';
import { useStudent } from '../data/StudentContext';
import { useScene, useSceneHover } from '../shell/SceneContext';

const KINDS = [{ key: 'attend', label: 'Attend' }, { key: 'bunk', label: 'Bunk' }, { key: 'exemption', label: 'Exempt' }];

// How it stands on bunks, as one figure: 5, or "Go 4". Fewer is worse all the way down
const bunksOf = (att) => (att.safe ? { value: att.bunks, text: String(att.bunks) } : { value: -att.attendNext, text: `Go ${att.attendNext}` });
const percentOf = (value) => ({ value, text: `${value}%` });

// was, now: { value, text }. The new figure stays right under its label, what it was steps aside
function Cell({ was, now, tone = 'plain', isOn }) {
    return <td><span className="cp-spot"><Was value={was.text.replace('%', '')} isOn={isOn && was.text !== now.text} /><LiveFigure {...now} tone={tone} /></span></td>;
}

function AttendancePage() {
    const student = useStudent();
    const { hover } = useScene();
    const { courses, week, attendance, resources, changeCount, resetAttendance, load } = student;
    const resource = resources.attendance;
    const rows = courses.filter(course => attendance[course.code]);
    const changed = rows.some(course => attendance[course.code].changed);
    const [lit, setLit] = useState(null);
    const table = useRef(null);
    const latest = useRef(null); // two quick key presses can come before the next render
    useSceneHover(useCallback(id => {
        latest.current = id;
        setLit(id);
    }, []));
    useEffect(() => () => hover(null), [hover]);

    const focus = (code) => {
        hover(code);
        table.current?.querySelector(`[data-course="${code}"]`)?.scrollIntoView({ block: 'nearest' });
    };
    const move = (by) => () => {
        if (!rows.length) return;
        const at = rows.findIndex(course => course.code === latest.current);
        focus(rows[at < 0 ? (by > 0 ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, at + by))].code);
    };
    useKeys({ ArrowDown: move(1), ArrowUp: move(-1) });

    if (resource.code === 'attendance_paused') {
        return (
            <div className="cp-full">
                <Stage />
                <div className="cp-column cp-paused">
                    <h2>eCampus has taken attendance down for now.</h2>
                    <p>This usually happens when a semester ends. Your timetable, marks and CGPA still work.</p>
                    <button type="button" className="cp-button is-main is-big" onClick={() => load('attendance', true)}>Check again</button>
                </div>
            </div>
        );
    }
    return (
        <div className="cp-full is-table">
            <Stage onPick={focus} rise={44} />
            <div className={`cp-tablewrap${resource.refreshing ? ' is-busy' : ''}${resource.status === 'loading' ? ' is-waiting' : ''}`}>
                {resource.status === 'loading' && <Waiting rows={9} />}
                {resource.status === 'failed' && <Failed resource={resource} name="attendance" onRetry={() => load('attendance')} />}
                {resource.data && !rows.length && <p className="cp-note">No attendance on eCampus yet. It shows up here once your classes start.</p>}
                <Stale resource={resource} />
                {rows.length > 0 && (
                    <table className="cp-table" ref={table}>
                        <thead>
                            <tr>
                                <th scope="col">Course</th><th scope="col">Attendance</th><th scope="col">With exemption</th>
                                <th scope="col">Bunks left</th><th scope="col">Bunks with<br />exemption</th><th scope="col">Held</th>
                                {KINDS.map(kind => <th scope="col" key={kind.key} className="is-centre">{kind.label}</th>)}
                                <th className="is-end"><button type="button" className="cp-link" disabled={!changed} onClick={() => resetAttendance()}>Clear all</button></th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map(course => {
                                const { now, real, counts, changed: touched } = attendance[course.code];
                                const tone = attendanceTone(now);
                                const isOn = touched && real.started;
                                return (
                                    <tr key={course.code} data-course={course.code} className={lit === course.code ? 'is-lit' : undefined}
                                        onPointerEnter={() => hover(course.code)} onPointerLeave={() => hover(null)}>
                                        <th scope="row"><FitText>{course.short}</FitText></th>
                                        {now.started ? (
                                            <>
                                                <Cell was={percentOf(real.percent)} now={percentOf(now.percent)} tone={tone} isOn={isOn} />
                                                <Cell was={percentOf(real.percentExempt)} now={percentOf(now.percentExempt)} isOn={isOn} />
                                                <Cell was={bunksOf(real)} now={bunksOf(now)} tone={tone} isOn={isOn} />
                                                <Cell was={{ text: String(real.bunksExempt) }} now={{ value: now.bunksExempt, text: String(now.bunksExempt) }} isOn={isOn} />
                                                <td className="is-soft">{now.present} of {now.total}</td>
                                            </>
                                        ) : <td colSpan={5} className="is-soft">Not started</td>}
                                        {KINDS.map(kind => (
                                            <td key={kind.key}>{now.canTry && <Counter label={kind.label} course={course.name} value={counts[kind.key]} onChange={delta => changeCount(course.code, kind.key, delta)} />}</td>
                                        ))}
                                        <td className="is-end">
                                            <button type="button" className="cp-link" disabled={!touched} aria-label={`Reset ${course.name}`}
                                                onClick={() => resetAttendance(course.code, week.classes.filter(item => item.code === course.code).map(item => item.id))}>Reset</button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}

export default AttendancePage;
