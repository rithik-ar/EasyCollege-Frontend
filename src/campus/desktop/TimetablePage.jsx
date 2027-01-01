import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Stage from '../ui/Stage';
import WeekGrid from '../ui/WeekGrid';
import Peek from './Peek';
import { Failed, Stale, WaitingWeek } from '../ui/PageState';
import { useKeys } from '../ui/useKeys';
import { usePointOut } from '../ui/usePointOut';
import { usePresence } from '../ui/usePresence';
import { attendanceTone } from '../model/attendance';
import { plural } from '../model/names';
import { classesOn, countedOn } from '../model/timetable';
import { useStudent } from '../data/StudentContext';
import { useScene, useSceneHover } from '../shell/SceneContext';

// Bunking is also on the class itself; from here there is a way to the course's other pages too
function ClassMenu({ at, item, isPlanned, canBunk, isLeaving, onToggle, onClose }) {
    const navigate = useNavigate();
    const menu = useRef(null);
    useEffect(() => {
        menu.current.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
        const away = (event) => { if (!menu.current?.contains(event.target)) onClose(); };
        const onKey = (event) => {
            if (event.key === 'Escape') return onClose();
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return undefined;
            event.preventDefault();
            event.stopPropagation();
            const stops = [...menu.current.querySelectorAll('button:not([disabled])')];
            const next = stops.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1);
            return stops[(next + stops.length) % stops.length].focus();
        };
        document.addEventListener('pointerdown', away, true);
        document.addEventListener('keydown', onKey, true);
        window.addEventListener('blur', onClose);
        return () => {
            document.removeEventListener('pointerdown', away, true);
            document.removeEventListener('keydown', onKey, true);
            window.removeEventListener('blur', onClose);
        };
    }, [onClose]);
    const pick = (action) => () => {
        onClose();
        action();
    };
    return (
        <div className={isLeaving ? 'cp-menu is-leaving' : 'cp-menu'} inert={isLeaving} role="menu" aria-label={item.name} ref={menu} style={{ left: Math.min(at.x, window.innerWidth - 236), top: Math.min(at.y, window.innerHeight - 170) }}>
            <button type="button" role="menuitem" disabled={!canBunk} onClick={pick(onToggle)}>{isPlanned ? 'Undo bunk' : 'Bunk this class'}</button>
            <button type="button" role="menuitem" disabled={!item.course?.attendance} onClick={pick(() => navigate('/attendance'))}>See attendance</button>
            <button type="button" role="menuitem" disabled={!item.course?.marks} onClick={pick(() => navigate(`/internals?course=${item.code}`))}>See marks</button>
        </div>
    );
}

function TimetablePage({ page }) {
    const student = useStudent();
    const { hover } = useScene();
    const [, setParams] = useSearchParams();
    const { week, today, attendance, planned, togglePlanned, resources } = student;
    const { picked, day } = page;
    const [menu, setMenu] = useState(null);
    const [lit, setLit] = useState(null);
    const drag = useRef(null);
    const root = useRef(null);
    usePointOut(root);
    const closeMenu = useRef(() => setMenu(prev => prev && { ...prev, isOpen: false })).current;
    const [hasMenu, menuLeaving] = usePresence(Boolean(menu?.isOpen), 130);
    // a building pointed at lights up its classes, and the other way round
    useSceneHover(useCallback((code, byPointer) => setLit(byPointer ? code : null), []));
    useEffect(() => () => hover(null), [hover]);

    const pick = (item) => setParams({ class: item.id }, { replace: true });
    const openDay = (index) => {
        const first = today.opensOn?.day === index ? today.opensOn : countedOn(week, index)[0] || classesOn(week, index)[0];
        if (first) pick(first);
    };
    // each press on a building goes to the next class of that course
    const pickCourse = (code) => {
        const own = week.classes.filter(item => item.code === code);
        if (own.length) pick(own[(own.findIndex(item => item.id === picked?.id) + 1) % own.length]);
    };
    const step = (days, periods) => () => {
        if (!picked) return;
        const others = week.classes.filter(item => (days ? Math.sign(item.day - picked.day) === days : item.day === picked.day && Math.sign(item.period - picked.period) === periods));
        others.sort((a, b) => Math.abs(a.day - picked.day) * 100 + Math.abs(a.period - picked.period) - Math.abs(b.day - picked.day) * 100 - Math.abs(b.period - picked.period));
        if (others[0]) pick(others[0]);
    };
    const canBunk = (item) => Boolean(attendance[item.code]);
    const toggle = (item) => togglePlanned([item.id]);
    const bunkPicked = () => { if (picked && canBunk(picked)) toggle(picked); };
    useKeys({ ArrowLeft: step(-1, 0), ArrowRight: step(1, 0), ArrowUp: step(0, -1), ArrowDown: step(0, 1), b: bunkPicked, B: bunkPicked });

    if (!picked) {
        const isLoading = resources.timetable.status === 'loading';
        return (
            <div className="cp-full is-week">
                <Stage rise={44} />
                {isLoading ? <div className="cp-weekroom"><WaitingWeek /></div> : (
                    <div className="cp-column">
                        {resources.timetable.status === 'failed' && <Failed resource={resources.timetable} name="timetable" onRetry={() => student.load('timetable')} />}
                        {resources.timetable.data && <p className="cp-note">eCampus has no timetable for you yet. It shows up here once your classes are published.</p>}
                    </div>
                )}
            </div>
        );
    }

    const cellAt = (event) => {
        const id = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-class]')?.dataset.class;
        return week.classes.find(item => item.id === id);
    };
    // Dragging across classes bunks them (or puts them back), whichever the first one needed
    const handlers = {
        onPointerDown: (event) => {
            const item = event.button === 0 && event.pointerType === 'mouse' ? cellAt(event) : null;
            drag.current = item && canBunk(item) ? { from: item, on: !planned.has(item.id), seen: new Set(), moved: false } : null;
        },
        onPointerMove: (event) => {
            if (event.pointerType === 'mouse' && !drag.current) hover(cellAt(event)?.code ?? null);
            const held = drag.current;
            if (!held || !(event.buttons & 1)) return;
            const item = cellAt(event);
            if (!item || (!held.moved && item === held.from) || held.seen.has(item.id)) return;
            const add = (held.moved ? [item] : [held.from, item]).filter(canBunk);
            held.moved = true;
            add.forEach(one => held.seen.add(one.id));
            togglePlanned(add.map(one => one.id), held.on);
        },
        onPointerLeave: () => hover(null),
        onClickCapture: (event) => {
            if (drag.current?.moved) event.stopPropagation();
            drag.current = null;
        },
        onContextMenu: (event) => {
            const item = cellAt(event);
            if (!item) return;
            event.preventDefault();
            setMenu({ item, x: event.clientX, y: event.clientY, isOpen: true });
        }
    };

    const items = countedOn(week, day).filter(canBunk);
    const allOff = items.length > 0 && items.every(item => planned.has(item.id));
    const bunk = {
        can: canBunk, toggle,
        day: items.length ? { label: allOff ? 'Undo all' : 'Bunk all', isOff: allOff, toggle: () => togglePlanned(items.map(item => item.id), !allOff) } : null
    };
    const hours = week.classes.reduce((sum, item) => sum + (planned.has(item.id) ? item.hours : 0), 0);
    const about = (code) => {
        const course = student.courses.find(item => item.code === code);
        const now = attendance[code]?.now;
        if (!course || !now) return null;
        if (!now.started) return { title: course.name, facts: [['Attendance', 'First class']] };
        const tone = attendanceTone(now);
        return {
            title: course.name,
            facts: [['Attended', `${now.present} of ${now.total}`], ['Attendance', `${now.percent}%`, tone], ['With exemption', `${now.percentExempt}%`], ['Bunks left', now.safe ? now.bunks : `Go ${now.attendNext}`, tone]]
        };
    };
    return (
        <div className="cp-full is-week">
            <Stage rise={44} onPick={pickCourse} />
            <p className={hours ? 'cp-planned is-on' : 'cp-planned'} inert={!hours}>
                <span>{plural(Math.max(1, hours), 'hour')} bunked</span>
                <button type="button" className="cp-link" onClick={() => togglePlanned([...planned], false)}>Clear</button>
            </p>
            <div className="cp-weekroom" ref={root} style={{ '--rows': week.periods.length }}>
                <Stale resource={resources.timetable} />
                <WeekGrid week={week} today={today} attendance={attendance} planned={planned} picked={picked.id} lit={lit} bunk={bunk}
                    onPick={pick} onDay={openDay} handlers={handlers} tall wide={1.7} />
            </div>
            <Peek about={about} />
            {hasMenu && <ClassMenu key={`${menu.item.id}${menu.x}${menu.y}`} isLeaving={menuLeaving} at={menu} item={menu.item} isPlanned={planned.has(menu.item.id)} canBunk={canBunk(menu.item)} onToggle={() => toggle(menu.item)} onClose={closeMenu} />}
        </div>
    );
}

export default TimetablePage;
