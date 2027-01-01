import React from 'react';
import Becomes from './Becomes';
import Glide from './Glide';
import { attendanceTone, bunksText } from '../model/attendance';

// A course's four numbers in two lines: as it stands, and with exemption. They change as you press
function AttendanceLine({ entry }) {
    const { now, real, changed } = entry;
    if (!now.started) return <p className="cp-answer">Not started</p>;
    const tone = attendanceTone(now);
    const moved = (from, to) => changed && real.started && from !== to;
    return (
        <div className="cp-answers">
            <Glide className="cp-answer">
                <Becomes real={real.percent} now={now.percent} isOn={moved(real.percent, now.percent)} tone={tone} />
                <b className={`is-${tone}`}>{now.safe ? bunksText(now.bunks).toLowerCase() : `attend the next ${now.attendNext}`}</b>
                <small className="cp-held">{now.present} of {now.total}</small>
            </Glide>
            <Glide className="cp-answer is-second">
                <span>With exemption</span>
                <Becomes real={real.percentExempt} now={now.percentExempt} isOn={moved(real.percentExempt, now.percentExempt)} tone="plain" />
                <b>{bunksText(now.bunksExempt, false).toLowerCase()}</b>
            </Glide>
        </div>
    );
}

export default AttendanceLine;
