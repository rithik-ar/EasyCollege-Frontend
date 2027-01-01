import React, { useState } from 'react';
import Segmented from './Segmented';
import { useStudent } from '../data/StudentContext';
import { useOverlay } from './OverlayContext';

// The difference in one picture: fixed steps to climb, or a curve drawn through the class
const OPTIONS = [
    { value: 'absolute', label: 'Absolute', icon: <svg viewBox="0 0 20 16" aria-hidden="true"><path pathLength="1" d="M2 13.5h4.5V10h4.5V6.5h4.5V3H18" /></svg> },
    { value: 'relative', label: 'Relative', icon: <svg viewBox="0 0 20 16" aria-hidden="true"><path pathLength="1" d="M1.5 13.5C6 13.5 6.2 3 10 3s4 10.5 8.5 10.5" /></svg> }
];

// The student's grading regulation. Asked for once, with our best guess marked, then changeable here.
function Grading({ asking }) {
    const { resources, setRegulation } = useStudent();
    const { toast } = useOverlay();
    const [asked, setAsked] = useState(false);
    const data = resources.cgpa.data;
    if (!data) return null;
    const confirmed = data.regulation_confirmed;
    if (asking && !confirmed && !asked) setAsked(true);
    if (asking && confirmed && !asked) return null;

    const save = async (regulation) => {
        if (confirmed && regulation === data.regulation) return;
        if (await setRegulation(regulation) === false) toast(confirmed ? `That didn't save. Your grading is still ${data.regulation}.` : "That didn't save. Pick it again in a moment.");
    };
    const value = confirmed ? data.regulation : '';
    if (asking) {
        return (
            <div className={confirmed ? 'cp-fold' : 'cp-fold is-open'} inert={confirmed}>
                <div>
                    <div className="cp-ask">
                        <p>Which grading are you on?{data.regulation && <small>Your grades look {data.regulation}.</small>}</p>
                        <Segmented label="Grading" options={OPTIONS} value={value} onChange={save} />
                    </div>
                </div>
            </div>
        );
    }
    return <div className="cp-setting"><span>Grading</span><Segmented label="Grading" options={OPTIONS} value={value || data.regulation} onChange={save} className="is-grading" /></div>;
}

export default Grading;
