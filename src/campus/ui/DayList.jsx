import React from 'react';
import ClassRow from './ClassRow';
import { classesOn, clock, restOf } from '../model/timetable';
import { whyMissing } from '../model/attendance';

const GAP = 50;

// Every class of a day in order, free time included. Between what's over and what's still to come sits the
// button for the rest of the day. It leaves the page where it is: what it changed is right below it.
function DayList({ student, day, tight }) {
    const { week, today, attendance, planned, togglePlanned, resources } = student;
    const items = classesOn(week, day);
    const rest = restOf(week, today, day, attendance);
    const isRestOff = rest.length > 0 && rest.every(item => planned.has(item.id));
    const bunkRest = () => togglePlanned(rest.map(item => item.id), !isRestOff);
    return (
        <ol className="cp-rows" key={day}>
            {items.map((item, i) => {
                const free = i > 0 && item.start - items[i - 1].end >= GAP;
                const wait = today.isToday(day) ? item.start - today.mins : 0;
                const isNext = item.id === today.next?.id;
                return (
                    <React.Fragment key={item.id}>
                        {item.id === rest[0]?.id ? (
                            <li className="cp-free is-rest">
                                <span>{free ? `Free until ${clock(item.start)}` : 'Still to come'}</span>
                                <button type="button" className="cp-link" onClick={bunkRest}>{isRestOff ? 'Undo' : 'Bunk'} the rest</button>
                            </li>
                        ) : free && <li className="cp-free">Free until {clock(item.start)}</li>}
                        <ClassRow item={item} entry={attendance[item.code]} missing={whyMissing(resources.attendance)} isPlanned={planned.has(item.id)} tight={tight}
                            isOver={today.isToday(day) && item.end <= today.mins} isRunning={today.isToday(day) && item.start <= today.mins && item.end > today.mins} isNext={isNext}
                            startsIn={isNext && wait > 0 && wait < 60 ? wait : 0} onToggle={() => togglePlanned([item.id])} />
                    </React.Fragment>
                );
            })}
        </ol>
    );
}

export default DayList;
