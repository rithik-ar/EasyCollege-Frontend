import React from 'react';
import { ChevronRight } from 'lucide-react';
import Stage from '../ui/Stage';
import Semesters from '../ui/Semesters';
import Grading from '../ui/Grading';
import LiveFigure from '../ui/LiveFigure';
import { Change } from '../ui/Estimator';
import { Failed, FoldingLine, Stale, Waiting } from '../ui/PageState';
import { gradeNotice } from '../model/cgpa';
import { formatMark } from '../model/marks';
import { useStudent } from '../data/StudentContext';
import { useOverlay } from '../ui/OverlayContext';

// What the CGPA rests on, on the line above it
function Basis({ totals }) {
    if (!totals.credits) return totals.semesters.length ? 'tick a course to count it' : 'starts with your first results';
    return <><LiveFigure value={totals.credits} suffix="" after={40} /> credit{totals.credits === 1 ? '' : 's'}, <LiveFigure value={totals.points} text={formatMark(totals.points)} after={40} /> points</>;
}

function CgpaPage() {
    const { resources, totals, estimated, semester, load } = useStudent();
    const student = useStudent();
    const { open } = useOverlay();
    const resource = resources.cgpa;
    const notice = resource.data && gradeNotice(resource.data);
    const { guess } = estimated;
    return (
        <div className="cp-scroll">
            <Stage className="is-hills" />
            <div className={resource.refreshing ? 'cp-body is-busy' : 'cp-body'}>
                {resource.status === 'loading' && <Waiting rows={5} />}
                {resource.status === 'failed' && <Failed resource={resource} name="cgpa" onRetry={() => load('cgpa')} />}
                {resource.data && (
                    <>
                        <div className="cp-cgpa">
                            <div>
                                <small>CGPA<span><Basis totals={totals} /></span></small>
                                <LiveFigure value={totals.cgpa ?? 0} text={totals.hasArrears ? 'RA' : totals.cgpa ? totals.cgpa.toFixed(2) : '–'} tone={totals.hasArrears ? 'risk' : undefined} after={60} />
                            </div>
                            <button type="button" className={guess ? 'cp-estimate is-trying' : 'cp-estimate'} onClick={() => open('estimate')}>
                                {guess ? <span><small>After sem {semester}</small><b>{guess.cgpa.toFixed(2)}<Change value={guess.cgpa} from={totals.cgpa} /></b></span> : <b>Estimate sem {semester}</b>}
                                <ChevronRight />
                            </button>
                        </div>
                        <Stale resource={resource} />
                        <Grading asking />
                        {resource.data.regulation_confirmed && <Grading />}
                        <FoldingLine text={notice} className="cp-note is-wrong" />
                        <Semesters student={student} />
                    </>
                )}
            </div>
        </div>
    );
}

export default CgpaPage;
