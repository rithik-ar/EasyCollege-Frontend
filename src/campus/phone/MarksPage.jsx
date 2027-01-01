import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, List } from 'lucide-react';
import Stage from '../ui/Stage';
import MarkEditor from '../ui/MarkEditor';
import FitText from '../ui/FitText';
import { widest } from '../ui/widest';
import { Parts, Result } from '../ui/MarksSummary';
import { Failed, Stale, Waiting } from '../ui/PageState';
import { useCourseWalk, useLeaveCourse } from '../ui/useCourseWalk';
import { useWalk } from './walk';
import { useStudent } from '../data/StudentContext';

function OpenCourse({ student, rows, course, page, narrow, onPart }) {
    const navigate = useNavigate();
    const { state } = useLocation();
    const leave = useLeaveCourse();
    const at = rows.indexOf(course);
    const [previous, next] = [rows[at - 1], rows[at + 1]];
    const [body, walkOff] = useWalk(course.code);
    // way goes along for the heading, which walks in the same direction (Shell.jsx)
    const go = (item) => {
        const way = rows.findIndex(row => row.code === item.code) < at ? -1 : 1;
        walkOff(way);
        navigate(`/internals?course=${item.code}`, { replace: true, state: { ...state, way } });
    };
    // Every course gets the room the longest one needs, so the campus keeps its height and never zooms on the way
    const most = Math.max(...rows.map(row => row.marks.parts.length));
    // and the same columns, so − and + stay under the thumb
    const tops = useMemo(() => widest(rows.flatMap(row => row.marks.parts.map(part => `/ ${part.max || ''}`)), '400 15px Outfit'), [rows]);
    const hasGoal = rows.some(row => student.internals[row.code].converts);
    const gestures = useCourseWalk({ previous, next, onGo: go, onOut: leave });
    // A building is the way in, so pressing the open one is a way out
    const pick = (code) => (code === course.code ? leave() : go({ code }));
    return (
        <div className="cp-one">
            <Stage onPick={pick} gestures={gestures} />
            <div className={hasGoal ? 'cp-one-body has-goal' : 'cp-one-body'} style={{ '--rows': most, '--tops': `${tops}px` }} ref={body}>
                <MarkEditor student={student} course={course} picked={page.part} onPick={onPart} narrow={narrow} />
            </div>
            <div className="cp-walk">
                <button type="button" className="cp-button" disabled={!previous} aria-label={previous ? `Previous: ${previous.name}` : 'No course before this'} onClick={() => go(previous)}><ChevronLeft /></button>
                <button type="button" className="cp-button is-out" onClick={leave}><List />All courses</button>
                <button type="button" className="cp-button" disabled={!next} aria-label={next ? `Next: ${next.name}` : 'No course after this'} onClick={() => go(next)}><ChevronRight /></button>
            </div>
        </div>
    );
}

function MarksPage({ page, narrow, onPart }) {
    const student = useStudent();
    const navigate = useNavigate();
    const { courses, internals, marks: tries, resources, load } = student;
    const resource = resources.internals;
    const rows = useMemo(() => courses.filter(course => course.marks), [courses]);
    const course = rows.find(item => item.code === page.course);
    const open = (code) => navigate(`/internals?course=${code}`, { state: { fromList: true } });

    if (course) return <OpenCourse student={student} rows={rows} course={course} page={page} narrow={narrow} onPart={onPart} />;
    const fresh = rows.length > 0 && rows.every(item => internals[item.code].none);
    return (
        <div className="cp-scroll">
            <Stage onPick={open} />
            <div className={resource.refreshing ? 'cp-body is-busy' : 'cp-body'}>
                <Stale resource={resource} />
                {resource.status === 'loading' && <Waiting rows={4} />}
                {resource.status === 'failed' && <Failed resource={resource} name="internals" onRetry={() => load('internals')} />}
                {resource.data && !rows.length && <p className="cp-note">No marks on eCampus yet. They show up here as they come in.</p>}
                {fresh && <p className="cp-note">Marks appear as they come in. Open a course to try some.</p>}
                <ol className="cp-marklist">
                    {rows.map(item => (
                        <li key={item.code}>
                            <button type="button" onClick={() => open(item.code)}>
                                <span><FitText className="cp-title">{item.short}</FitText><Parts marks={item.marks} totals={internals[item.code]} tries={tries[item.code]} /></span>
                                <Result marks={item.marks} totals={internals[item.code]} />
                                <ChevronRight />
                            </button>
                        </li>
                    ))}
                </ol>
            </div>
        </div>
    );
}

export default MarksPage;
