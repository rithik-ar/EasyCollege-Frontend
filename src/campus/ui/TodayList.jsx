import React from 'react';
import { attendanceTone, shortAnswer } from '../model/attendance';
import { clock, dayTitle, upcoming } from '../model/timetable';
import { Waiting } from './PageState';

// What's left today. A packed day shows what's next and folds the rest into one row, so it opens up as
// classes end. onPick(item, rest): rest are the classes that had no room here, if it was their row that was pressed
function TodayList({ student, most, narrow, onPick, onHover }) {
    const { week, today, attendance, resources } = student;
    const items = upcoming(week, today);
    const cut = items.length > most ? most - 1 : items.length;
    const rest = items.slice(cut);
    const restAtRisk = rest.filter(item => attendance[item.code] && !attendance[item.code].now.safe).length;
    const isToday = today.isToday(today.homeDay);

    let title = 'No classes on your timetable yet';
    if (resources.timetable.status === 'failed') title = "Couldn't load your timetable";
    else if (resources.timetable.status === 'loading') title = 'Today';
    else if (today.homeDay >= 0) {
        const name = dayTitle(week, today, today.homeDay);
        title = isToday || name === 'Tomorrow' ? name : `Next up, ${name}`;
        const wait = isToday ? items.map(item => item.start - today.mins).find(mins => mins > 0) : 0;
        if (wait < 60 && wait > 0) title += `, next in ${wait} min`;
    }
    return (
        <section className="cp-today">
            <h2>{title}</h2>
            {resources.timetable.status === 'loading' && <Waiting rows={3} label="Checking your timetable" />}
            {resources.timetable.status === 'failed' && <button type="button" className="cp-link" onClick={() => student.load('timetable')}>Try again</button>}
            <ol>
                {items.slice(0, cut).map(item => {
                    const now = attendance[item.code]?.now;
                    const running = isToday && item.start <= today.mins;
                    const wait = isToday ? item.start - today.mins : 0;
                    const soon = wait > 0 && wait < 60;
                    return (
                        <li key={item.id} data-id={item.code} onPointerEnter={onHover ? () => onHover(item.code) : undefined} onPointerLeave={onHover ? () => onHover(null) : undefined}>
                            <button type="button" className={running || soon ? 'is-next' : undefined} onClick={() => onPick(item)}>
                                <span className={`cp-at${running ? ' is-now' : ''}`}>{running ? 'Now' : clock(item.start)}</span>
                                <b>{item.short}</b>
                                {now && <em className={`is-${attendanceTone(now)}`}>{shortAnswer(now, { left: !narrow })}</em>}
                            </button>
                        </li>
                    );
                })}
                {rest.length > 0 && (
                    <li>
                        <button type="button" onClick={() => onPick(rest[0], rest)}>
                            <span className="cp-at">{clock(rest[0].start)}</span>
                            <b className="is-more">{rest.length} more, till {clock(Math.max(...rest.map(item => item.end)))}</b>
                            <em className={restAtRisk ? 'is-risk' : 'is-safe'}>{restAtRisk ? `${restAtRisk} at risk` : 'See all'}</em>
                        </button>
                    </li>
                )}
            </ol>
        </section>
    );
}

export default TodayList;
