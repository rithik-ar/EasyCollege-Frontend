import React from 'react';
import Becomes from './Becomes';
import Glide from './Glide';
import { attendanceTone, shortAnswer } from '../model/attendance';
import { clock } from '../model/timetable';

// One class of a day: when, what, whether it can be skipped, and the button to try it
function ClassRow({ item, entry, missing, isPlanned, isOver, isRunning, isNext, startsIn, onToggle, tight }) {
    const now = entry?.now;
    const changed = entry && entry.real.started && now.percent !== entry.real.percent;
    const takes = item.hours > 1 && !isPlanned && now?.started && now.safe ? `, this takes ${item.hours}` : '';
    return (
        <li className={`cp-row${isOver ? ' is-over' : ''}${isRunning ? ' is-now' : ''}${isPlanned ? ' is-off' : ''}`} data-id={item.code} data-class={item.id} data-day={item.day}>
            <span className="cp-when"><b>{clock(item.start)}</b>{clock(item.end)}</span>
            <span className="cp-what">
                <b>{item.short}</b>
                <Glide as="span">
                    {startsIn > 0 && !tight && !changed && <span>In {startsIn} min.</span>}
                    {!item.counts && 'Not counted in attendance'}
                    {item.counts && !now && missing}
                    {now && !now.started && <em className="is-none">First class</em>}
                    {now?.started && (
                        <>
                            <Becomes real={entry.real.percent} now={now.percent} isOn={changed} tone={attendanceTone(now)} />
                            <span>{shortAnswer(now, { left: !(tight && takes) }).toLowerCase()}{takes}</span>
                        </>
                    )}
                </Glide>
            </span>
            {item.course && now && (
                <button type="button" className={isNext ? 'cp-button is-main' : 'cp-button'} disabled={isOver || isRunning} aria-pressed={isPlanned}
                    aria-label={`${isPlanned ? 'Undo bunk of' : 'Bunk'} ${item.name}, ${clock(item.start)}`} onClick={() => onToggle(item)}>
                    {isOver ? 'Over' : isRunning ? 'Now' : isPlanned ? 'Undo' : 'Bunk'}
                </button>
            )}
        </li>
    );
}

export default ClassRow;
