import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import Stage from '../ui/Stage';
import Peek from './Peek';
import SemesterCourses from './SemesterCourses';
import Grading from '../ui/Grading';
import Estimator, { EstimateResult, Target } from '../ui/Estimator';
import LiveFigure from '../ui/LiveFigure';
import { Failed, FoldingLine, Stale, Waiting } from '../ui/PageState';
import { useKeys } from '../ui/useKeys';
import { gradeNotice } from '../model/cgpa';
import { formatMark } from '../model/marks';
import { useStudent } from '../data/StudentContext';
import { useScene } from '../shell/SceneContext';

const two = (value) => (value === null || value === undefined ? '–' : value.toFixed(2));

// What's done: the CGPA, and the courses of the semester whose hill is picked
function Results({ student, page, onSem, onEstimate }) {
    const { resources, totals, semester } = student;
    const { data } = resources.cgpa;
    const notice = gradeNotice(data);
    return (
        <>
            <div className="cp-cgpa">
                <div><small>CGPA</small><LiveFigure value={totals.cgpa ?? 0} text={totals.hasArrears ? 'RA' : two(totals.cgpa)} tone={totals.hasArrears ? 'risk' : undefined} after={40} /></div>
                <span>{totals.credits ? <><LiveFigure value={totals.credits} suffix="" after={60} /> credit{totals.credits === 1 ? '' : 's'}<br /><LiveFigure value={totals.points} text={formatMark(totals.points)} after={60} /> points</> : totals.semesters.length ? <>Tick a course<br />to count it</> : <>Starts with your<br />first results</>}</span>
                {data.regulation_confirmed && <Grading />}
                <button type="button" className="cp-button is-big is-main" onClick={onEstimate}>Estimate sem {semester}<ChevronRight /></button>
            </div>
            <Grading asking />
            <SemesterCourses student={student} at={page.at} onPick={onSem} />
            <FoldingLine text={notice} className="cp-note is-wrong" />
        </>
    );
}

// What could be: the grades of this semester, while its hill rises beside the others
function Estimate({ hasCourses, onDone }) {
    return (
        <>
            <div className="cp-if">
                <EstimateResult />
                {hasCourses && <Target />}
                <button type="button" className="cp-button is-big" onClick={onDone}><ArrowLeft />Back to results</button>
            </div>
            <Estimator columns />
        </>
    );
}

function CgpaPage({ page }) {
    const student = useStudent();
    const { hover } = useScene();
    const [, setParams] = useSearchParams();
    const { resources, totals, load } = student;
    const resource = resources.cgpa;
    const { semesters } = totals;
    const show = (index) => { if (semesters[index]) setParams({ sem: String(semesters[index].number) }, { replace: true }); };
    const estimate = () => setParams({ ...(page.sem ? { sem: String(page.sem.number) } : {}), view: 'estimate' });
    const done = () => (window.history.state?.idx > 0 ? window.history.back() : setParams(page.sem ? { sem: String(page.sem.number) } : {}, { replace: true }));
    useKeys(page.estimating ? { Escape: done } : { ArrowLeft: () => show(page.at - 1), ArrowRight: () => show(page.at + 1), e: () => resource.data && estimate() });
    useEffect(() => () => hover(null), [hover]);

    // each state waits in the layout it will have, so the campus is where it stays once the data lands
    if (!resource.data) {
        return (
            <div className="cp-full is-cgpa">
                <Stage />
                {resource.status === 'loading' ? <div className="cp-below"><Waiting rows={5} label="Checking your results" /></div>
                    : <div className="cp-column"><Failed resource={resource} name="cgpa" onRetry={() => load('cgpa')} /></div>}
            </div>
        );
    }
    const about = (id) => {
        const sem = semesters[Number(id.slice(5))];
        if (!sem || page.estimating) return null;
        return {
            title: `Semester ${sem.number}`,
            facts: [['GPA', two(sem.gpa)], ['CGPA after it', two(sem.cgpa)], ['Courses', sem.counted < sem.subjects.length ? `${sem.counted} of ${sem.subjects.length}` : sem.subjects.length]]
        };
    };
    return (
        <div className={page.estimating ? 'cp-full is-cgpa is-estimating' : 'cp-full is-cgpa'}>
            <Stage onPick={page.estimating ? undefined : id => show(Number(id.slice(5)))} />
            <div className={resource.refreshing ? 'cp-below is-busy' : 'cp-below'} style={{ '--rows': Math.max(3, ...semesters.map(sem => Math.ceil(sem.subjects.length / 3))) }}>
                <Stale resource={resource} />
                {page.estimating ? <Estimate hasCourses={student.estimated.rows.length > 0} onDone={done} /> : <Results student={student} page={page} onSem={show} onEstimate={estimate} />}
            </div>
            <Peek about={about} />
        </div>
    );
}

export default CgpaPage;
