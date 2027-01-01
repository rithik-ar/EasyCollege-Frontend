// The controls every page carries: refresh, Fast Mode, profile, and the way between pages.
import React, { useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { BookOpen, CalendarDays, ChartColumn, GraduationCap, House, RefreshCw, X, Zap } from 'lucide-react';
import { NAV } from './pages';
import { useFastMode } from '../ui/useFastMode';

const ICONS = { home: <House />, timetable: <CalendarDays />, attendance: <ChartColumn />, marks: <BookOpen />, cgpa: <GraduationCap /> };

export function TopControls({ onRefresh, isRefreshing, canRefresh, profileOpen, onProfile, letter }) {
    const [fastMode, flip] = useFastMode({ say: true });
    return (
        <div className="cp-top">
            <button type="button" className={`cp-refresh${isRefreshing ? ' is-spinning' : ''}${canRefresh ? '' : ' is-off'}`} disabled={!canRefresh || isRefreshing} aria-label="Refresh from eCampus" onClick={onRefresh}><RefreshCw /></button>
            <div className={fastMode ? 'cp-pill is-fast' : 'cp-pill'}>
                <svg aria-hidden="true"><rect x="1" y="1" rx="19" pathLength="1" /></svg>
                <button type="button" data-tip="fast" aria-pressed={fastMode} aria-label="Fast Mode" onClick={flip}><Zap /><span>Fast<i> Mode</i></span></button>
                <button type="button" data-tip="profile" className={profileOpen ? 'cp-me is-open' : 'cp-me'} aria-label={profileOpen ? 'Close profile' : 'Your profile'} aria-expanded={profileOpen} onClick={onProfile}><b>{letter}</b><X /></button>
            </div>
        </div>
    );
}

function Links({ current }) {
    const navigate = useNavigate();
    return NAV.map(({ name, to, label }) => (
        <NavLink key={name} to={to} data-name={name} aria-current={current === name ? 'page' : undefined}
            onClick={(event) => {
                // the page you're on: back to its start
                if (current !== name) return;
                event.preventDefault();
                navigate(to, { replace: true });
                document.querySelector('.cp-page:not(.is-leaving) .cp-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
            }}>
            {ICONS[name]}<span>{label}</span>
        </NavLink>
    ));
}

export function TabBar({ current }) {
    return <nav className={`cp-tabs${current === 'home' ? ' is-home' : current === 'profile' ? ' is-room' : ''}`} aria-label="Pages" inert={current === 'home'}><Links current={current} /></nav>;
}

export function TopBar({ current, isBehind, children }) {
    const nav = useRef(null);
    const [marker, setMarker] = useState(null);
    // one marker slides to the page you're on
    useLayoutEffect(() => {
        const place = () => {
            const link = nav.current.querySelector(`[data-name="${current}"]`);
            setMarker(link ? { x: link.offsetLeft, width: link.offsetWidth } : null);
        };
        place();
        const observer = new ResizeObserver(place);
        observer.observe(nav.current);
        return () => observer.disconnect();
    }, [current]);
    return (
        <header className="cp-bar" inert={isBehind}>
            <b>EasyCollege</b>
            <nav aria-label="Pages" ref={nav}>
                {marker && <i className="cp-marker" style={{ width: marker.width, transform: `translateX(${marker.x}px)` }} />}
                <Links current={current} />
            </nav>
            {children}
        </header>
    );
}
