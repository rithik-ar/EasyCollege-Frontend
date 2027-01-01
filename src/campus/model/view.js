// Turns a page into what the campus should show (see scene/Scene.js for the shape).
import { attendanceTone } from './attendance.js';
import { formatMark, marksTone, tinyPartName } from './marks.js';

const HEIGHT_FROM = 60;  // attendance of 60% and under is a ground floor
const liftOf = (percent) => Math.min(1, Math.max(0, (percent - HEIGHT_FROM) / (100 - HEIGHT_FROM)));
const SAFE_LINE = { at: liftOf(75), label: '75%' };
const WINDOWS = 50;      // a course's full marks, in windows

// starts: the first of a pair, with a line above it
export const ATTENDANCE_ROWS = [
    { key: 'percent', title: 'Attendance', starts: true },
    { key: 'percentExempt', title: 'With exemption' },
    { key: 'bunks', title: 'Bunks left', starts: true },
    { key: 'bunksExempt', title: 'Bunks with exemption' }
];

function attendanceBuilding(course, entry, paused) {
    // no numbers at all: every building the same height, in a neutral light
    if (!entry) return { lift: 0.45, tone: 'none', blank: !paused };
    const { now, real } = entry;
    const tone = attendanceTone(now);
    if (!now.started) return { lift: 0.15, tone, blank: true, figure: { text: '–' }, rows: Object.fromEntries(ATTENDANCE_ROWS.map(row => [row.key, { text: '–' }])) };
    const percent = (value) => ({ count: value, after: '%' });
    return {
        lift: liftOf(now.percent), tone,
        ghost: entry.changed && real.started && real.percent !== now.percent ? liftOf(real.percent) : null,
        figure: percent(now.percent),
        tried: entry.changed,
        rows: {
            percent: percent(now.percent),
            percentExempt: { ...percent(now.percentExempt), quiet: true },
            bunks: now.safe ? { count: now.bunks } : { count: now.attendNext, before: 'Go ' },
            bunksExempt: { count: now.bunksExempt, quiet: true }
        }
    };
}

function marksBuilding(course, totals) {
    const { marks } = course;
    if (!marks || !totals) return { lift: 0.15, tone: 'none', blank: true };
    const tone = marksTone(marks, totals);
    const sum = marks.parts.reduce((all, part) => all + (part.max ? part.max * part.weight : 10), 0);
    const parts = marks.parts.map((part, i) => {
        const value = totals.values[i];
        return {
            windows: Math.max(1, Math.round((part.max ? part.max * part.weight : 10) / (sum / WINDOWS))),
            lit: value === null ? 0 : part.max ? value / part.max : 1,
            dashed: value === null || value !== part.value,
            name: tinyPartName(part.name), text: formatMark(value)
        };
    });
    const shown = totals.none || totals.total === null ? { text: '–' }
        : totals.converts ? { text: String(totals.converted), unit: `/${marks.convertedTo}` }
            : { text: String(totals.total), unit: `/${marks.outOf}` };
    return {
        lift: totals.share ?? 0.12, blank: totals.share === null, tone, parts, figure: shown, tried: totals.trying,
        ghost: totals.share !== null && totals.reach - totals.share > 0.02 ? totals.reach : null
    };
}

// page: { name, day (whose classes are awake), course (open or picked), part }
export function buildView(page, student, desktop) {
    const { courses, attendance, internals, week, totals, estimated, semester } = student;
    const isMarks = page.kind === 'marks';
    const awake = page.day === undefined || page.day < 0 ? null
        : new Set(week.classes.filter(item => item.day === page.day && item.course).map(item => item.code));
    const inWeek = new Set(week.classes.map(item => item.code));
    const paused = !student.resources.attendance.data;
    const hasNone = !paused && !Object.keys(attendance).length; // loaded, and eCampus lists nothing yet

    const buildings = courses.map(course => {
        const body = isMarks ? marksBuilding(course, internals[course.code]) : attendanceBuilding(course, attendance[course.code], paused);
        const show = isMarks ? Boolean(course.marks) || !student.resources.internals.data
            : page.name === 'attendance' ? paused || hasNone || Boolean(course.attendance)
                : Boolean(course.attendance) || inWeek.has(course.code) || (paused && Boolean(course.marks));
        return { id: course.code, name: course.short, initials: course.initials, show, asleep: awake !== null && !awake.has(course.code), ...body };
    });

    // on a desktop this semester's hill only stands there while it is being estimated
    const { guess, picked } = estimated;
    const isGuessing = desktop ? page.estimating : guess || totals.semesters.length === 0;
    const guessed = desktop ? guess?.gpa ?? picked.semGpa : guess?.gpa;
    const after = desktop ? guess?.cgpa ?? picked.cgpa : guess?.cgpa;
    return {
        shot: 'street',
        buildings,
        labels: null,
        line: null,
        semesters: student.resources.cgpa.data ? totals.semesters.map(sem => ({ label: `Sem ${sem.number}`, value: sem.gpa, cgpa: sem.cgpa })) : null,
        next: page.name === 'cgpa' && student.resources.cgpa.data && isGuessing ? { label: `Sem ${semester}`, value: guessed ?? null, cgpa: after ?? null } : null,
        ...shotOf(page, desktop, paused, hasNone)
    };
}

function shotOf(page, desktop, paused, hasNone) {
    const line = paused || hasNone ? null : SAFE_LINE;
    const labels = { key: page.kind === 'marks' ? 'marks' : 'attendance', mode: 'figure' };
    switch (page.name) {
        case 'home': return { labels, line, look: 0.45 };
        case 'timetable':
            if (desktop) return { labels, line, marked: page.course };
            return page.week ? { labels, line, dimmed: 1 } : { labels, line }; // the week covers them, but they stay up
        case 'attendance':
            return paused ? { lights: false } : { line, labels: desktop || hasNone ? labels : { ...labels, key: 'attendance-rows', mode: 'rows', rows: ATTENDANCE_ROWS } };
        case 'marks':
            if (desktop) return { labels, open: page.course, marked: page.course, part: page.part };
            if (page.course) return { shot: 'close', focus: page.course, part: page.part, partName: page.partName };
            return { labels };
        case 'cgpa': return { shot: 'hills', marked: page.estimating ? null : page.hill };
        default: return {};
    }
}
