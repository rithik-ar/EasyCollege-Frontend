import React, { useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, CalendarDays, ChartColumn, ChevronRight, FileText, GraduationCap, Undo2 } from 'lucide-react';
import Stage from '../ui/Stage';
import { useStudent } from '../data/StudentContext';
import { useOverlay } from '../ui/OverlayContext';
import { homeAnswers } from '../model/home';
import { upcoming } from '../model/timetable';
import TodayList from '../ui/TodayList';
import { isOffered, useCanSwitch } from '../../look/look';

const TILES = [
    { key: 'timetable', to: '/timetable', name: 'Timetable', icon: <CalendarDays /> },
    { key: 'attendance', to: '/attendance', name: 'Attendance', icon: <ChartColumn /> },
    { key: 'marks', to: '/internals', name: 'Marks', icon: <BookOpen /> },
    { key: 'cgpa', to: '/cgpa', name: 'GPA & CGPA', icon: <GraduationCap /> }
];

// Home is one screen and doesn't scroll. Browsers leave it very different room (their bars take up to a fifth of the
// screen), so it takes the first of these that fits: fewer classes, then smaller tiles, then a lower campus. Only a phone
// on its side is too low for all of them (is-long)
const FITS = [
    { most: 5 }, { most: 4 }, { most: 3 },
    { most: 4, look: 'is-compact' }, { most: 3, look: 'is-compact' }, { most: 3, look: 'is-compact is-tight' }, { most: 2, look: 'is-compact is-tight' },
    { most: 5, look: 'is-long' }
];

// content: what the list depends on. When that or the room changes, it starts over
function useFit(page, content) {
    const [fit, setFit] = useState({ content, height: 0, at: 0 });
    const at = fit.content === content ? fit.at : 0;
    useLayoutEffect(() => {
        const node = page.current;
        const check = () => {
            const height = node.clientHeight;
            const isOver = node.scrollHeight > height;
            setFit(prev => {
                const from = prev.content === content && prev.height === height ? prev.at : 0;
                const next = isOver && from === at ? Math.min(FITS.length - 1, from + 1) : from;
                return prev.content === content && prev.height === height && prev.at === next ? prev : { content, height, at: next };
            });
        };
        check();
        // the room for the heading is only known once the page stands
        const observer = new ResizeObserver(check);
        [node, ...node.children].forEach(part => observer.observe(part));
        return () => observer.disconnect();
    }, [page, content, at]);
    return FITS[at];
}

const BUTTON = '134 42'; // the corner of the sky the way back needs to itself: from the left, and down from the heading, in px

function HomePage({ narrow, onOldLook }) {
    const canGoBack = useCanSwitch(); // for as long as the new look is being offered
    const student = useStudent();
    const navigate = useNavigate();
    const { open } = useOverlay();
    const page = useRef(null);
    const answers = homeAnswers(student, narrow);
    const { week, today, resources } = student;
    const { most, look = '' } = useFit(page, `${resources.timetable.status} ${upcoming(week, today).length} ${narrow}`);
    return (
        <div className={`cp-home ${look}`} ref={page}>
            <Stage clear={isOffered() ? BUTTON : undefined} />
            {canGoBack && <button type="button" className="cp-oldlook" data-tip="look" onClick={onOldLook}><Undo2 />Old look</button>}
            <div className="cp-home-body">
                <TodayList student={student} most={most} narrow={narrow} onPick={(item, rest = [item]) => navigate(`/timetable?class=${item.id}`, { state: { show: rest.map(one => one.id) } })} />
                <h2>What would you like to do?</h2>
                <div className="cp-tiles">
                    {TILES.map(({ key, to, name, icon }) => (
                        <button type="button" key={key} onClick={() => navigate(to)}>
                            {icon}
                            <span><b>{name}</b><small className={answers[key].tone ? `is-${answers[key].tone}` : undefined}>{answers[key].text}</small></span>
                        </button>
                    ))}
                </div>
                <button type="button" className="cp-wide-link" onClick={() => open('form')}>
                    <FileText /><b>Automated feedback form</b><ChevronRight />
                </button>
            </div>
        </div>
    );
}

export default HomePage;
