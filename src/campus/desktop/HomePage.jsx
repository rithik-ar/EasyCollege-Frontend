import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import Stage from '../ui/Stage';
import FitText from '../ui/FitText';
import TodayList from '../ui/TodayList';
import { Waiting } from '../ui/PageState';
import { Result } from '../ui/MarksSummary';
import { attendanceTone, shortAnswer } from '../model/attendance';
import { homeAnswers } from '../model/home';
import { useStudent } from '../data/StudentContext';
import { useOverlay } from '../ui/OverlayContext';
import { useScene } from '../shell/SceneContext';

const MOST = 4;

function Watch({ student, onHover }) {
    const navigate = useNavigate();
    const { courses, attendance, resources } = student;
    const { status, code, data } = resources.attendance;
    const rows = courses.filter(course => attendance[course.code]?.now.started);
    const close = rows.filter(course => attendanceTone(attendance[course.code].now) !== 'safe');
    const shown = (close.length ? close : rows).slice(0, MOST);
    let note = '';
    if (code === 'attendance_paused') note = 'eCampus has taken attendance down for now.';
    else if (status === 'failed') note = "Couldn't load your attendance.";
    else if (data && !rows.length) note = 'Nothing here until your classes start.';
    return (
        <section>
            <h2>{close.length || !rows.length ? 'Keep an eye on' : 'All safe. Closest to the line'}</h2>
            {status === 'loading' && <Waiting rows={3} />}
            {note && <p className="cp-note">{note}</p>}
            <ol className="cp-dashlist">
                {shown.map(course => {
                    const { now } = attendance[course.code];
                    return (
                        <li key={course.code} onPointerEnter={() => onHover(course.code)} onPointerLeave={() => onHover(null)}>
                            <button type="button" onClick={() => navigate('/attendance')}>
                                <b><FitText smallest={14.5}>{course.short}</FitText></b>
                                <span>{now.percent}%</span>
                                <em className={`is-${attendanceTone(now)}`}>{shortAnswer(now)}</em>
                            </button>
                        </li>
                    );
                })}
            </ol>
            {close.length > MOST && <button type="button" className="cp-link" onClick={() => navigate('/attendance')}>{close.length - MOST} more</button>}
        </section>
    );
}

function Results({ student, onHover }) {
    const navigate = useNavigate();
    const { open } = useOverlay();
    const { courses, internals, resources, totals } = student;
    const answers = homeAnswers(student, false);
    // the courses with marks still to come and the least room for it
    const rows = courses.filter(course => internals[course.code] && internals[course.code].total !== null && !internals[course.code].none && !course.marks.isTally)
        .sort((a, b) => (internals[b.code].due.length > 0) - (internals[a.code].due.length > 0) || internals[a.code].share - internals[b.code].share)
        .slice(0, 2);
    return (
        <section>
            <h2>Marks and CGPA</h2>
            <ol className="cp-dashlist">
                <li>
                    <button type="button" onClick={() => navigate('/cgpa')}>
                        <b>CGPA</b><span />
                        {totals.cgpa ? <strong>{totals.cgpa.toFixed(2)}</strong> : <em className="is-plain">{answers.cgpa.text}</em>}
                    </button>
                </li>
                <li>
                    <button type="button" onClick={() => navigate('/internals')}><b>Marks</b><span /><em className="is-plain">{answers.marks.text}</em></button>
                </li>
                {resources.internals.data && rows.map(course => (
                    <li key={course.code} onPointerEnter={() => onHover(course.code)} onPointerLeave={() => onHover(null)}>
                        <button type="button" onClick={() => navigate(`/internals?course=${course.code}`)}>
                            <b><FitText smallest={14.5}>{course.short}</FitText></b><span /><Result marks={course.marks} totals={internals[course.code]} />
                        </button>
                    </li>
                ))}
            </ol>
            <button type="button" className="cp-wide-link" onClick={() => open('form')}><b>Automated feedback form</b><ChevronRight /></button>
        </section>
    );
}

function HomePage() {
    const student = useStudent();
    const navigate = useNavigate();
    const { hover } = useScene();
    useEffect(() => () => hover(null), [hover]);
    return (
        <div className="cp-full">
            <Stage onPick={() => navigate('/attendance')} />
            <div className="cp-dash">
                <TodayList student={student} most={5} onPick={(item, rest) => navigate(`/timetable?class=${item.id}`, { state: rest && { show: rest.map(one => one.id) } })} onHover={hover} />
                <Watch student={student} onHover={hover} />
                <Results student={student} onHover={hover} />
            </div>
        </div>
    );
}

export default HomePage;
