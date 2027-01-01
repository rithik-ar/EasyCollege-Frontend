import React, { useLayoutEffect, useRef } from 'react';
import { enterView, leaveView } from './fold';
import Views from './Views';
import { attendanceTone } from '../model/attendance';
import { useSearchParams } from 'react-router-dom';
import Stage from '../ui/Stage';
import DayList from '../ui/DayList';
import WeekGrid from '../ui/WeekGrid';
import FitText from '../ui/FitText';
import { Failed, Stale, Waiting } from '../ui/PageState';
import { adviceFor } from '../model/advice';
import { DAY_NAMES, classesOn, countedOn, restOf } from '../model/timetable';
import { useStudent } from '../data/StudentContext';
import { prefersStill } from '../ui/prefersStill';
import { usePointOut } from '../ui/usePointOut';

const ROW = 62;
const FREE = 31;
const REST = 45; // the line with "Bunk the rest"

// The tallest day decides how much room the list gets, so the campus stays put from day to day
function tallestDay(week, today, attendance) {
    return Math.max(...week.days.map((_, day) => classesOn(week, day).reduce((sum, item, i, all) => (
        sum + ROW + (i && item.start - all[i - 1].end >= 50 ? FREE : 0)), restOf(week, today, day, attendance).length ? REST : 0)));
}

function TimetablePage({ page, narrow }) {
    const student = useStudent();
    const [, setParams] = useSearchParams();
    const { week, today, attendance, planned, togglePlanned, resources } = student;
    const { picked, day } = page;
    const scroller = useRef(null);
    const root = useRef(null);
    // the same colours the week's cells have
    const toneOf = (id) => {
        const item = week.classes.find(one => one.id === id);
        const entry = item && attendance[item.code];
        const tone = !item?.course ? 'none' : entry?.now.started ? attendanceTone(entry.now) : 'safe';
        return `var(--cp-cell-${tone}-open)`;
    };
    const arrive = useRef(null);
    useLayoutEffect(() => { arrive.current = () => (root.current ? enterView(root.current, Boolean(page.week), toneOf) : undefined); });
    useLayoutEffect(() => arrive.current(), []);
    usePointOut(root);
    const go = (item, view) => setParams({ class: item.id, ...(view === 'week' ? { view } : {}) }, { replace: true });

    if (!picked) {
        return (
            <div className="cp-scroll">
                <Stage />
                <div className="cp-body">
                    {resources.timetable.status === 'loading' && <Waiting rows={5} />}
                    {resources.timetable.status === 'failed' && <Failed resource={resources.timetable} name="timetable" onRetry={() => student.load('timetable')} />}
                    {resources.timetable.data && <p className="cp-note">eCampus has no timetable for you yet. It shows up here once your classes are published.</p>}
                </div>
            </div>
        );
    }

    const items = countedOn(week, day).filter(item => attendance[item.code]);
    const allOff = items.length > 0 && items.every(item => planned.has(item.id));
    // a day that has a bunk is lit on every other day too: its classes are why the figures there have moved
    const tried = new Set(week.classes.filter(item => planned.has(item.id)).map(item => item.day));
    const bunkDay = () => {
        togglePlanned(items.map(item => item.id), !allOff);
        // asked about the whole day, so the answer is the whole campus: go back up to it
        scroller.current?.scrollTo({ top: 0, behavior: prefersStill() ? 'auto' : 'smooth' });
    };
    const pickDay = (next) => {
        const first = today.opensOn?.day === next ? today.opensOn : countedOn(week, next)[0] || classesOn(week, next)[0];
        if (first) go(first, page.week ? 'week' : 'day');
    };
    const views = <Views value={page.week ? 'week' : 'day'} onChange={view => {
        leaveView(root.current, view, day);
        go(picked, view);
    }} />;

    if (page.week) {
        const isPlanned = planned.has(picked.id);
        const entry = attendance[picked.code];
        const dayName = week.days[day][0] + week.days[day].slice(1).toLowerCase();
        return (
            <div className="cp-weekpage" ref={root}>
                <Stage className="is-behind" />
                <WeekGrid week={week} today={today} attendance={attendance} planned={planned} picked={picked.id}
                    onPick={item => go(item, 'week')} onDay={pickDay} />
                <div className="cp-weekpanel">
                    <div className="cp-line"><FitText className="cp-title cp-said" key={picked.id}>{picked.short}</FitText>{views}</div>
                    <p aria-live="polite"><span className="cp-said" key={`${picked.id}${isPlanned}`}>{adviceFor(picked, entry, isPlanned, resources.attendance)}</span></p>
                    <div className="cp-actions">
                        <button type="button" className="cp-button is-big is-main" aria-pressed={isPlanned} disabled={!entry} onClick={() => togglePlanned([picked.id])}>
                            {isPlanned ? 'Undo bunk' : picked.hours > 1 ? `Bunk ${picked.hours} hours` : 'Bunk this class'}
                        </button>
                        <button type="button" className="cp-button is-big" aria-pressed={allOff} disabled={!items.length} onClick={bunkDay}>
                            {allOff ? 'Undo' : 'Bunk'} all of {dayName}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="cp-scroll" ref={scroller}>
            <Stage />
            <div className="cp-body" ref={root} style={{ minHeight: tallestDay(week, today, attendance) + 112 }}>
                <div className="cp-sticky">
                    <div className="cp-days" role="group" aria-label="Day" style={{ '--days': week.days.length, '--day': day }}>
                        <i className={tried.has(day) ? 'is-tried' : undefined} />
                        {week.days.map((name, i) => (
                            <button type="button" key={name} disabled={!classesOn(week, i).length} aria-current={i === day || undefined}
                                className={`${today.isToday(i) ? 'is-today' : ''}${tried.has(i) ? ' is-tried' : ''}`}
                                aria-label={`${DAY_NAMES[name]}${today.isToday(i) ? ', today' : ''}${tried.has(i) ? ', has bunks' : ''}`} onClick={() => pickDay(i)}>
                                <span className="cp-daylit">{name[0] + name.slice(1).toLowerCase()}</span>
                            </button>
                        ))}
                    </div>
                    <div className="cp-line">
                        <button type="button" className="cp-link" disabled={!items.length} onClick={bunkDay}>{allOff ? 'Undo' : 'Bunk'} the whole day</button>
                        {views}
                    </div>
                    <Stale resource={resources.timetable} />
                </div>
                <DayList student={student} day={day} tight={narrow} />
            </div>
        </div>
    );
}

export default TimetablePage;
