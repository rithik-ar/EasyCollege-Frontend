// The signed-in app: works out the page, tells the campus what to show, and puts the page on top of it.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { StudentContext, useStudent } from '../data/StudentContext';
import { OverlayContext } from '../ui/OverlayContext';
import { buildView } from '../model/view';
import { headingOf, whoIs } from '../model/words';
import { useScene, useSceneView } from './SceneContext';
import PageStack from './PageStack';
import SwapText from '../ui/SwapText';
import { widest } from '../ui/widest';
import Sheet from '../ui/Sheet';
import Room from '../phone/Room';
import ProfileMenu from '../ui/ProfileMenu';
import Estimator, { EstimateResult } from '../ui/Estimator';
import About from '../ui/About';
import { FeedbackForm, HowBunksCount, TellUs } from '../ui/Details';
import { TabBar, TopBar, TopControls } from './Controls';
import { NAV, RESOURCES, pageName, resolvePage } from './pages';
import Tips from './Tips';
import { hasTipsFor, markTipsSeen, tipsSeen } from './guide';
import { useKeys } from '../ui/useKeys';
import { useLeaveCourse } from '../ui/useCourseWalk';
import { useMedia } from '../ui/useMedia';
import { usePresence } from '../ui/usePresence';
import Install from '../ui/Install';
import { isInstallDue, settleInstall, useInstallWay } from '../../look/install';
import PhoneHome from '../phone/HomePage';
import PhoneTimetable from '../phone/TimetablePage';
import PhoneAttendance from '../phone/AttendancePage';
import PhoneMarks from '../phone/MarksPage';
import PhoneCgpa from '../phone/CgpaPage';
import DeskHome from '../desktop/HomePage';
import DeskTimetable from '../desktop/TimetablePage';
import DeskAttendance from '../desktop/AttendancePage';
import DeskMarks from '../desktop/MarksPage';
import DeskCgpa from '../desktop/CgpaPage';

const PHONE = { home: PhoneHome, timetable: PhoneTimetable, attendance: PhoneAttendance, marks: PhoneMarks, cgpa: PhoneCgpa };
const DESKTOP = { home: DeskHome, timetable: DeskTimetable, attendance: DeskAttendance, marks: DeskMarks, cgpa: DeskCgpa };
const CALM = 'campus_calm';
const OPENS = { '/about': 'about', '/feedback': 'form' };

// onOldLook: from the profile · onGoBack: from the button on the home page
function Shell({ desktop, onLogout, onOldLook, onGoBack, promptOpen }) {
    const student = useStudent();
    const navigate = useNavigate();
    const { pathname, search, state: place } = useLocation();
    const { lightsOut } = useScene();
    const narrow = useMedia('(max-width: 349px)');
    const { resources, load, courses, internals, today, semester, name } = student;

    const [calm, setCalm] = useState(() => localStorage.getItem(CALM) === 'on');
    const [overlay, setOverlay] = useState(() => ({ name: OPENS[pathname] || null, open: Boolean(OPENS[pathname]) }));
    const [note, setNote] = useState({ text: '', top: false, brief: false, on: false });
    const [menuOpen, setMenuOpen] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const [part, setPart] = useState({});

    const asked = pageName(pathname);
    // The profile lies over the page it was opened from, which stays where it is. On a desktop it's a menu
    const inProfile = asked === 'profile' && !desktop;
    const under = useRef({ name: 'home', search: '' });
    if (asked !== 'profile') under.current = { name: asked, search };
    const { name: current, search: currentSearch } = under.current;
    const page = useMemo(() => {
        const found = resolvePage(current, new URLSearchParams(currentSearch), student, desktop);
        if (found.name !== 'marks' || !found.course) return found;
        const totals = internals[found.course];
        const { marks } = courses.find(course => course.code === found.course);
        const firstDue = totals.values.findIndex(value => value === null);
        const index = part.course === found.course ? part.index : Math.max(0, firstDue);
        return { ...found, part: index, partName: marks.parts[index]?.name };
    }, [current, currentSearch, student, desktop, internals, courses, part]);

    // ---- the campus ----

    const main = resources[page.name === 'marks' ? 'internals' : page.name === 'cgpa' ? 'cgpa' : 'attendance'];
    const waiting = main.status === 'loading' || main.refreshing;
    const key = `${page.name}${page.week ? '-week' : ''}${page.course && page.name === 'marks' ? `-${page.course}` : ''}`;
    const minutes = today.mins;
    const view = useMemo(() => {
        const built = buildView(page, student, desktop);
        const lights = built.lights ?? courses.length > 0;
        // logging out: everything stays where it is, and the lights go off
        const off = { labels: null, line: null, lights: false, busy: false, next: null, part: undefined, open: null, marked: null };
        return { ...built, key, minutes, calm, lights, busy: waiting, ...(leaving ? off : {}) };
    }, [page, student, desktop, key, minutes, calm, courses.length, waiting, leaving]);
    useSceneView(view);

    // ---- overlays ----

    // An open sheet is a step in the history, so a phone's back button closes it and stays on the page
    const sheetHere = place?.sheet;
    const goingBack = useRef(false);
    const go = useRef(null);
    useEffect(() => {
        go.current = {
            push: (which) => navigate(pathname + search, { state: { sheet: which } }),
            back: () => {
                if (!sheetHere || goingBack.current) return;
                goingBack.current = true;
                navigate(-1);
            }
        };
    });
    useEffect(() => {
        goingBack.current = false;
        setOverlay(prev => (sheetHere ? { name: sheetHere, open: true } : OPENS[window.location.pathname] ? prev : { ...prev, open: false }));
    }, [sheetHere]);

    const noteTimer = useRef(0);
    const overlays = useMemo(() => ({
        open: (which) => {
            setMenuOpen(false);
            setOverlay({ name: which, open: true });
            setNote(prev => ({ ...prev, on: false }));
            go.current.push(which);
        },
        close: () => {
            setOverlay(prev => ({ ...prev, open: false }));
            go.current.back();
        },
        // top: under the controls instead of at the bottom · brief: a word about the tap just made
        toast: (text, { top = false, brief = false } = {}) => {
            clearTimeout(noteTimer.current);
            setNote({ text, top, brief, on: true });
            noteTimer.current = setTimeout(() => setNote(prev => ({ ...prev, on: false })), brief ? 800 : 3200);
        }
    }), []);
    useEffect(() => () => clearTimeout(noteTimer.current), []);
    const asking = useRef(false); // the install sheet was our idea, not theirs
    const closed = useCallback(() => {
        if (asking.current) settleInstall();
        asking.current = false;
        setOverlay(prev => (prev.open ? prev : { name: null, open: false }));
        if (OPENS[pathname]) navigate('/dashboard', { replace: true });
    }, [navigate, pathname]);

    // ---- leaving, refreshing, moving around ----

    const logOut = () => {
        overlays.close();
        setMenuOpen(false);
        setLeaving(true);
        lightsOut();
        // once the profile has closed, the sign-in page takes over: the campus walks there while the last lights go off
        setTimeout(() => onLogout(name), desktop ? 160 : 460);
    };
    const changeCalm = (on) => {
        localStorage.setItem(CALM, on ? 'on' : 'off');
        setCalm(on);
    };
    const refresh = () => RESOURCES[page.name].forEach(which => load(which, true));
    const isRefreshing = RESOURCES[page.name]?.some(which => resources[which].refreshing || resources[which].status === 'loading');
    const leaveCourse = useLeaveCourse();
    const profile = () => {
        if (desktop) setMenuOpen(prev => !prev);
        else if (!inProfile) navigate('/profile');
        else if (window.history.state?.idx > 0) navigate(-1);
        else navigate('/dashboard', { replace: true });
    };
    useKeys(desktop ? Object.fromEntries(NAV.map(({ to }, i) => [String(i + 1), () => navigate(to)])) : {});

    const [hasMenu, menuLeaving] = usePresence(desktop && menuOpen, 140);
    // The room is built once, when everything else has settled, and waits inside the letter. A tap only has to open it
    const [hasRoom, setHasRoom] = useState(inProfile);
    if (inProfile && !hasRoom) setHasRoom(true);
    useEffect(() => {
        if (desktop || hasRoom) return undefined;
        const timer = setTimeout(() => setHasRoom(true), 1600);
        return () => clearTimeout(timer);
    }, [desktop, hasRoom]);
    const [startsInRoom] = useState(inProfile); // opened on its own address
    const isFree = !inProfile && !overlay.name && !promptOpen && !leaving && view.lights && !waiting; // nothing lies over the page, and it's all there
    const [tipsDone, setTipsDone] = useState(null); // the page whose tips were just closed
    const wantsTips = isFree && tipsDone !== page.name && hasTipsFor(page.name, desktop) && !tipsSeen(page.name, desktop);
    const [hasTips, tipsLeaving] = usePresence(wantsTips, 220);
    const [tipsOf, setTipsOf] = useState(page.name); // they leave as the ones they were
    if (wantsTips && tipsOf !== page.name) setTipsOf(page.name);
    // Installing is offered once the tips are read to the end, or on the next visit if they were skipped
    const canInstall = ['button', 'iphone', 'inside'].includes(useInstallWay());
    const [askInstall, setAskInstall] = useState(() => tipsSeen('home', desktop));
    const finishTips = (isWhole) => {
        markTipsSeen(tipsOf, desktop);
        setTipsDone(tipsOf);
        if (isWhole && tipsOf === 'home') setAskInstall(true);
    };
    const isQuiet = page.name === 'home' && isFree && !hasTips;
    useEffect(() => {
        if (!askInstall || !isQuiet || desktop) return undefined;
        const timer = setTimeout(() => {
            setAskInstall(false);
            if (!isInstallDue()) return;
            asking.current = true;
            overlays.open('install');
        }, 900);
        return () => clearTimeout(timer);
    }, [askInstall, isQuiet, desktop, overlays]);

    const menu = useRef(null);
    useEffect(() => {
        if (!menuOpen) return undefined;
        const away = (event) => { if (!menu.current?.contains(event.target) && !event.target.closest('.cp-me')) setMenuOpen(false); };
        const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
        document.addEventListener('pointerdown', away, true);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', away, true);
            document.removeEventListener('keydown', onKey);
        };
    }, [menuOpen]);

    if (!asked) return <Navigate to="/dashboard" replace />;

    const [small, big] = leaving ? ['Logging out', `See you, ${name}`] : headingOf(page, student, { desktop, narrow });
    const PageView = (desktop ? DESKTOP : PHONE)[page.name];
    const isOne = !desktop && !leaving && page.name === 'marks' && Boolean(page.course);
    // on one large line if it fits, else smaller: a course's whole name on two lines, which take the same room
    const large = Math.min(28, Math.max(23, window.innerWidth * 0.07));
    const isLong = !desktop && widest([big], `600 ${large}px Outfit`) * 0.97 > window.innerWidth - 50;
    const stackId = isOne ? 'one' : page.week ? 'week' : page.estimating ? 'estimate' : page.name;
    const controls = <TopControls letter={name[0]} canRefresh={!inProfile} isRefreshing={isRefreshing} onRefresh={refresh} profileOpen={inProfile || menuOpen} onProfile={profile} />;
    const profileList = <ProfileMenu canInstall={canInstall && !desktop} calm={calm} onCalm={changeCalm} onOldLook={onOldLook} onLogout={logOut} />;
    const sheets = {
        estimate: { title: `Estimate sem ${semester}`, heading: <EstimateResult />, body: <Estimator /> },
        how: { title: 'How bunks are counted', body: <HowBunksCount /> },
        about: { title: 'About EasyCollege', body: <About calm={calm} /> },
        form: { title: 'Automated feedback form', body: <FeedbackForm onClose={overlays.close} /> },
        install: { title: 'Keep it on your home screen', body: <Install onClose={overlays.close} toast={overlays.toast} /> },
        tell: { title: 'Tell us something', body: <TellUs onClose={overlays.close} toast={overlays.toast} /> }
    };
    const sheet = sheets[overlay.name];
    // While a sheet is open nothing behind it can be reached. Said here for all of it, so there is one place that can be wrong
    const isBehind = Boolean(sheet) && overlay.open;

    return (
        <OverlayContext.Provider value={overlays}>
            {desktop && <TopBar current={page.name} isBehind={isBehind}>{controls}</TopBar>}
            <div className={`cp-head${isOne ? ' is-one' : ''}`} data-head="" aria-hidden={inProfile || undefined} inert={isBehind}>
                {isOne ? (
                    <button type="button" className="cp-back" onClick={leaveCourse}><ChevronLeft />Marks</button>
                ) : <SwapText as="small" quiet={false}>{small}</SwapText>}
                <SwapText as="h1" aria-live="polite" way={isOne ? place?.way : 0} className={isLong ? 'is-long' : undefined}>{big}</SwapText>
            </div>
            {!desktop && <div className={leaving ? 'cp-chrome is-gone' : 'cp-chrome'} inert={leaving || isBehind}>{controls}</div>}
            <div className={leaving ? 'cp-pages is-gone' : 'cp-pages'} inert={leaving || inProfile || isBehind}>
                <PageStack id={stackId}>
                    {/* a page that fades out keeps the figures it had: what was tried on it is cleared by then */}
                    <StudentContext.Provider value={student}>
                        <PageView page={page} narrow={narrow} onOldLook={onGoBack} onPart={index => setPart({ course: page.course, index })} />
                    </StudentContext.Provider>
                </PageStack>
            </div>
            {hasRoom && !desktop && <Room isOpen={inProfile && !leaving} isBehind={isBehind} startsOpen={startsInRoom} small={whoIs(student)} big={name}>{profileList}</Room>}
            {!desktop && <div className={leaving ? 'cp-chrome is-gone' : 'cp-chrome'} inert={leaving || isBehind}><TabBar current={inProfile ? 'profile' : page.name} /></div>}
            {hasMenu && (
                <div className={menuLeaving ? 'cp-dropdown is-leaving' : 'cp-dropdown'} ref={menu} inert={menuLeaving}>
                    <p><b>{name}</b><small>{whoIs(student)}</small></p>
                    {profileList}
                </div>
            )}
            {sheet && <Sheet key={overlay.name} title={sheet.title} heading={sheet.heading} desktop={desktop} isOpen={overlay.open} onClose={overlays.close} onClosed={closed}>{sheet.body}</Sheet>}
            <div className={`cp-toast${note.on ? ' is-on' : ''}${note.top ? ' is-top' : ''}${note.brief ? ' is-brief' : ''}`} role="status">{note.text}</div>
            {hasTips && <Tips key={tipsOf} page={tipsOf} desktop={desktop} isLeaving={tipsLeaving} onDone={finishTips} />}
        </OverlayContext.Provider>
    );
}

export default Shell;
