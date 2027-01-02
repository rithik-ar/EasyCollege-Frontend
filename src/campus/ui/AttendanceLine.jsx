import React, { useRef } from 'react';
import Becomes from './Becomes';
import Glide from './Glide';
import LiveFigure from './LiveFigure';
import { attendanceTone, bunksText } from '../model/attendance';

// "5 bunks left", or "attend the next 4". The number turns when it changes, and so do the words when one becomes the other
function Bunks({ count, isSafe, left, tone }) {
    const before = useRef({ isSafe, hasTurned: false });
    if (before.current.isSafe !== isSafe) before.current = { isSafe, hasTurned: true };
    const [number, ...words] = bunksText(count, left).toLowerCase().split(' ');
    return (
        <b className={`cp-says is-${tone}`}>
            <span key={isSafe ? 'bunks' : 'attend'} className={before.current.hasTurned ? 'is-new' : undefined}>
                {isSafe ? <><LiveFigure value={count} text={number} /> {words.join(' ')}</> : <>attend the next <LiveFigure value={count} text={String(count)} /></>}
            </span>
        </b>
    );
}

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
                <Bunks count={now.safe ? now.bunks : now.attendNext} isSafe={now.safe} left tone={tone} />
                <small className="cp-held">{now.present} of {now.total}</small>
            </Glide>
            <Glide className="cp-answer is-second">
                <span>With exemption</span>
                <Becomes real={real.percentExempt} now={now.percentExempt} isOn={moved(real.percentExempt, now.percentExempt)} tone="plain" />
                <Bunks count={now.bunksExempt} isSafe left={false} tone="plain" />
            </Glide>
        </div>
    );
}

export default AttendanceLine;
