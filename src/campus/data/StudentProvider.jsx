// Everything the new look knows about the student: what the API returned, and what they're trying out.
// Nothing here is written to browser storage. Results are kept only while the app is open, so moving
// between pages is instant, and they are dropped on logout.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { loadSettings } from '../../utils/settings';
import { signInAgain } from '../../utils/session';
import { whenArrived } from '../../look/enter';
import { takeAnswer } from '../../look/handover';
import { EMPTY_SIMULATION, updateSimulation } from '../../utils/attendanceSimulation';
import { attendanceOf } from '../model/attendance';
import { totalsOf } from '../model/marks';
import { buildCourses } from '../model/courses';
import { buildWeek, nowIn } from '../model/timetable';
import { EMPTY_ESTIMATE, estimateOf, semestersOf } from '../model/cgpa';
import { firstName, rollNumber } from '../model/names';
import { post } from './api';
import { hasShape } from './shape';
import { useNow } from './clock';
import { forgetStudent, remember, remembered } from './memory';
import { pageName } from '../shell/pages';
import { StudentContext } from './StudentContext';

const LOADING = { status: 'loading', data: null, error: '', code: '', refreshing: false };
const PAGES = ['timetable', 'attendance', 'internals', 'cgpa'];
const FIRST = ['timetable', 'attendance'];
const LATER = ['internals', 'cgpa'];

const storedUser = () => {
    try {
        return JSON.parse(localStorage.getItem('user'));
    } catch {
        return localStorage.getItem('user');
    }
};

const fastModeStored = () => localStorage.getItem('fastMode') === 'true';

function StudentProvider({ children }) {
    const navigate = useNavigate();
    const token = localStorage.getItem('auth_token');
    const now = useNow();
    const [resources, setResources] = useState(() => {
        const known = remembered(token);
        return Object.fromEntries(PAGES.map(name => [name, known[name] || LOADING]));
    });
    const signedOut = useRef(false);

    const load = useCallback(async (name, force = false) => {
        setResources(prev => ({ ...prev, [name]: { ...prev[name], refreshing: prev[name].data !== null, status: prev[name].data !== null ? 'ready' : 'loading', error: '' } }));
        // the current look may just have asked for it, before the student switched
        const { ok: answered, status, data } = await ((!force && takeAnswer(name, token)) || post(name, { force_refresh: force }));
        await whenArrived();
        const ok = answered && hasShape(name, data);
        if (signedOut.current) return false;
        if (status === 401) {
            // eCampus rejected the saved password: every retry would count towards its account lock
            signedOut.current = true;
            forgetStudent();
            signInAgain(navigate, data?.error);
            return false;
        }
        setResources(prev => {
            const failed = { ...prev[name], refreshing: false, error: data?.error || 'Something went wrong.', code: data?.code || '' };
            // a failed refresh leaves the last numbers up; a paused page has none to show
            const resource = ok ? { status: 'ready', data, error: '', code: '', refreshing: false }
                : failed.data !== null && failed.code !== 'attendance_paused' ? failed : { ...failed, status: 'failed', data: null };
            remember(name, resource);
            return { ...prev, [name]: resource };
        });
        return ok;
    }, [navigate, token]);

    // The two pages students open the app for come first. Marks and CGPA follow, so a rejected password
    // costs the same two attempts it always did.
    useEffect(() => {
        let cancelled = false;
        const missing = (names) => names.filter(name => !remembered(token)[name]?.data);
        (async () => {
            await Promise.all(missing(FIRST).map(name => load(name)));
            if (!cancelled && !signedOut.current) await Promise.all(missing(LATER).map(name => load(name)));
        })();
        return () => { cancelled = true; };
    }, [load, token]);

    // ---- settings ----

    // Fast Mode answers the finger at once and saves behind it. However fast it's tapped, one save runs at a
    // time and the last tap wins, so the account can't end up on an older one.
    const [fastMode, setFastMode] = useState(fastModeStored);
    const fast = useRef({ wanted: null, saved: null, saving: false, ready: false });
    const showFast = useCallback((on) => {
        setFastMode(on);
        localStorage.setItem('fastMode', on);
    }, []);
    const saveFast = useCallback(async () => {
        const state = fast.current;
        if (state.saving || !state.ready) return true;
        state.saving = true;
        let ok = true;
        while (ok && state.wanted !== null && state.wanted !== state.saved) {
            const sending = state.wanted;
            const { ok: answered, data } = await post('settings/opt-in', { opt_in: sending });
            ok = Boolean(answered && data?.success);
            if (ok) state.saved = sending;
        }
        state.saving = false;
        state.wanted = null;
        if (!ok) showFast(state.saved ?? !fastModeStored());
        return ok;
    }, [showFast]);
    useEffect(() => {
        const state = fast.current;
        loadSettings().catch(() => ({ ok: false })).then(({ ok, data }) => {
            state.ready = true;
            if (ok && typeof data?.caching_opt_in === 'boolean') {
                state.saved = data.caching_opt_in;
                if (state.wanted === null) showFast(data.caching_opt_in); // unless it was tapped meanwhile
            }
            if (state.wanted !== null) saveFast();
        });
    }, [saveFast, showFast]);
    // on: what it should be. Resolves to false if it couldn't be saved and has been put back.
    const setFast = useCallback((on) => {
        fast.current.wanted = on;
        showFast(on);
        return saveFast();
    }, [saveFast, showFast]);

    // The grading works the same way: every figure is worked out here, so the page can answer before it's saved
    const grading = useRef({ wanted: null, saved: null, saving: false });
    const showGrading = useCallback(({ regulation, confirmed }) => setResources(prev => {
        const { data } = prev.cgpa;
        if (!data || (data.regulation === regulation && data.regulation_confirmed === confirmed)) return prev;
        const cgpa = { ...prev.cgpa, data: { ...data, regulation, regulation_confirmed: confirmed } };
        remember('cgpa', cgpa);
        return { ...prev, cgpa };
    }), []);
    const { regulation: shownRegulation, regulation_confirmed: isConfirmed } = resources.cgpa.data || {};
    // Resolves to false if it couldn't be saved and has been put back
    const setRegulation = useCallback(async (regulation) => {
        const state = grading.current;
        state.wanted = regulation;
        if (!state.saving) state.saved = { regulation: shownRegulation, confirmed: Boolean(isConfirmed) };
        showGrading({ regulation, confirmed: true });
        if (state.saving) return true;
        state.saving = true;
        let ok = true;
        let sent = null;
        while (ok && sent !== state.wanted) {
            sent = state.wanted;
            ({ ok } = await post('settings/regulation', { regulation: sent }));
            if (ok) state.saved = { regulation: sent, confirmed: true };
        }
        state.saving = false;
        showGrading(state.saved);
        return Boolean(ok);
    }, [showGrading, shownRegulation, isConfirmed]);

    // ---- what the student is trying out: never saved, never sent ----

    const [tried, setTried] = useState({});               // { code: { attend, bunk, exemption } }
    const [planned, setPlanned] = useState(() => new Set()); // class ids bunked on the timetable
    const [marks, setMarks] = useState({});               // { code: { [part]: value } }
    const [excluded, setExcluded] = useState(() => new Set());
    const [estimate, setEstimate] = useState(EMPTY_ESTIMATE);

    // It belongs to the page it was tried on: going to another one clears it, so a page always opens on the real figures.
    // Cleared while rendering, so the next page never sees any of it. The profile only lies over a page and changes nothing
    const { pathname } = useLocation();
    const page = pageName(pathname);
    const [triedOn, setTriedOn] = useState(page);
    if (page && page !== 'profile' && page !== triedOn) {
        setTriedOn(page);
        setTried({});
        setPlanned(new Set());
        setMarks({});
        setExcluded(new Set());
        setEstimate(EMPTY_ESTIMATE);
    }

    const sources = useMemo(() => ({
        attendance: resources.attendance.data, internals: resources.internals.data,
        cgpa: resources.cgpa.data, timetable: resources.timetable.data
    }), [resources]);
    const courses = useMemo(() => buildCourses(sources), [sources]);
    const week = useMemo(() => buildWeek(sources.timetable, courses, Boolean(sources.attendance?.length || sources.internals?.length)), [sources, courses]);
    const today = useMemo(() => nowIn(week, now), [week, now]);

    const attendance = useMemo(() => {
        const bunked = {};
        week.classes.forEach(item => { if (planned.has(item.id)) bunked[item.code] = (bunked[item.code] || 0) + item.hours; });
        return Object.fromEntries(courses.filter(course => course.attendance).map(course => {
            const counts = { ...EMPTY_SIMULATION, ...tried[course.code] };
            const all = { ...counts, bunk: counts.bunk + (bunked[course.code] || 0) };
            return [course.code, {
                real: attendanceOf(course.attendance), now: attendanceOf(course.attendance, all),
                counts: all, changed: all.attend + all.bunk + all.exemption > 0
            }];
        }));
    }, [courses, week, tried, planned]);

    const internals = useMemo(() => Object.fromEntries(courses.filter(course => course.marks)
        .map(course => [course.code, totalsOf(course.marks, marks[course.code])])), [courses, marks]);

    const actions = useMemo(() => ({
        try: (code, kind, delta) => {
            setTried(prev => {
                const have = prev[code]?.[kind] || 0;
                if (delta > 0 && have >= 60) return prev;
                return have + delta < 0 ? prev : updateSimulation(prev, code, kind, delta);
            });
        },
        togglePlanned: (ids, on) => setPlanned(prev => {
            const next = new Set(prev);
            ids.forEach(id => ((on ?? !prev.has(id)) ? next.add(id) : next.delete(id)));
            return next;
        }),
        resetAttendance: (code, classIds = []) => {
            setTried(prev => Object.fromEntries(Object.entries(prev).filter(([key]) => code !== undefined && key !== code)));
            setPlanned(prev => (code === undefined ? new Set() : new Set([...prev].filter(id => !classIds.includes(id)))));
        },
        tryMark: (code, part, value) => setMarks(prev => {
            const course = { ...prev[code] };
            if (value === undefined) delete course[part];
            else course[part] = value;
            return { ...prev, [code]: course };
        }),
        resetMarks: (code) => setMarks(prev => ({ ...prev, [code]: {} })),
        toggleExcluded: (key) => setExcluded(prev => {
            const next = new Set(prev);
            if (!next.delete(key)) next.add(key);
            return next;
        }),
        setEstimate: (change) => setEstimate(prev => ({ ...prev, ...(typeof change === 'function' ? change(prev) : change) })),
        // the grades and the target each have their own way back
        resetGrades: () => setEstimate(prev => ({ ...prev, grades: {}, leftOut: [] })),
        resetTarget: () => setEstimate(prev => ({ ...prev, [prev.mode]: '' }))
    }), []);

    // Minus takes back what was added here first, then a class bunked on the timetable
    const changeCount = useCallback((code, kind, delta) => {
        if (delta < 0 && kind === 'bunk' && !(tried[code]?.bunk > 0)) {
            const last = week.classes.filter(item => item.code === code && planned.has(item.id)).at(-1);
            if (last) actions.togglePlanned([last.id], false);
            return;
        }
        actions.try(code, kind, delta);
    }, [tried, planned, week, actions]);

    const totals = useMemo(() => semestersOf(sources.cgpa, excluded), [sources, excluded]);
    const estimated = useMemo(() => estimateOf(estimate, courses, totals, sources.cgpa?.regulation), [estimate, courses, totals, sources]);

    const user = storedUser();
    const value = {
        name: firstName(user) || 'there',
        roll: rollNumber(user),
        resources, load, now, courses, week, today,
        attendance, internals, planned, marks,
        totals, excluded, estimate, estimated,
        semester: (totals.semesters.at(-1)?.number || 0) + 1,
        fastMode, setFast, setRegulation,
        ...actions, changeCount
    };
    return <StudentContext.Provider value={value}>{children}</StudentContext.Provider>;
}

export default StudentProvider;
