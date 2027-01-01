// The two lines at the top of every page: a small one with the facts, a big one with the answer.
import { DAY_NAMES, classesOn, clock, countedOn, dayTitle, upcoming } from './timetable.js';
import { plural } from './names.js';
import { quickAdvice } from './advice.js';
import { goodNews } from './marks.js';

export const atRisk = (attendance) => Object.values(attendance).filter(entry => !entry.now.safe).length;

export function greeting(name, mins) {
    if (mins < 290) return `Still up, ${name}?`;
    return `Good ${mins < 720 ? 'morning' : mins < 1020 ? 'afternoon' : 'evening'}, ${name}`;
}

export function safety(attendance) {
    const count = atRisk(attendance);
    return count ? `${plural(count, 'course')} need${count === 1 ? 's' : ''} attention` : 'All safe';
}

const pick = (desktop, what) => `${desktop ? 'Pick' : 'Tap'} a ${what}`;

function homeWords({ name, week, today, resources }, narrow) {
    const big = greeting(name, today.mins);
    const dayName = narrow ? DAY_NAMES[today.code].slice(0, 3) : DAY_NAMES[today.code];
    if (resources.timetable.status === 'loading') return ['Checking eCampus', big];
    if (!week.classes.length) return [dayName, big];
    if (today.homeDay !== today.day) return [today.day < 0 ? `${dayName}, no classes` : `${dayName}, all done`, big];
    return [`${dayName}, ${plural(upcoming(week, today).length, 'class')} left`, big];
}

function timetableWords({ week, today, planned, resources, attendance }, page, { desktop, narrow }) {
    if (!week.classes.length) return ['Timetable', resources.timetable.status === 'loading' ? 'Checking eCampus' : resources.timetable.status === 'failed' ? "Couldn't load timetable" : 'Nothing scheduled'];
    if (desktop && page.picked) {
        const { picked } = page;
        const entry = attendance[picked.code];
        const { now, real } = entry || {};
        const held = now?.started ? `, ${now.present} of ${now.total} attended` : '';
        // the cells have no room to say what a bunk does to the percentage
        const turned = now && real.started && real.percent !== now.percent ? `, ${real.percent} → ${now.percent}%` : '';
        return [`${picked.short}, ${DAY_NAMES[week.days[picked.day]]} ${clock(picked.start)} to ${clock(picked.end)}${held}${turned}`, quickAdvice(picked, entry, planned.has(picked.id), resources.attendance)];
    }
    if (page.week) {
        const hours = week.classes.reduce((sum, item) => sum + (planned.has(item.id) ? item.hours : 0), 0);
        if (hours) return [`${plural(hours, 'hour')} bunked`, resources.attendance.data ? safety(attendance) : 'Your week'];
        return [resources.attendance.data ? pick(desktop, 'class') : `${plural(week.classes.length, 'class')} a week`, 'Your week'];
    }
    const items = countedOn(week, page.day);
    const last = Math.max(...classesOn(week, page.day).map(item => item.end));
    return [items.length ? `${plural(items.length, 'class')}${narrow ? ' till' : ', free after'} ${clock(last)}` : 'No classes', dayTitle(week, today, page.day)];
}

function marksWords({ courses, internals, resources }, page, desktop) {
    if (page.course && !desktop) return ['', courses.find(course => course.code === page.course)?.name || 'Marks'];
    const all = Object.values(internals);
    if (!all.length) return ['Marks', resources.internals.status === 'failed' ? "Couldn't load your marks" : resources.internals.data ? 'Nothing here yet' : 'Checking eCampus'];
    const news = goodNews(courses);
    // a table nobody can add up still has marks in it
    const big = news?.big || (courses.some(({ code, marks }) => marks && !marks.isTally && internals[code] && marks.parts.some(part => part.value !== null)) ? 'Your marks so far' : 'No marks yet');
    return [`${desktop ? 'Click a building' : 'Tap a course'} to open it`, big];
}

function cgpaWords({ totals, estimated, semester, resources }, page) {
    const { semesters, hasArrears } = totals;
    if (!resources.cgpa.data) return ['CGPA', resources.cgpa.status === 'failed' ? "Couldn't load your CGPA" : 'Checking eCampus'];
    const count = semesters.reduce((sum, sem) => sum + sem.subjects.length, 0);
    const small = semesters.length ? `${plural(semesters.length, 'semester')}, ${plural(count, 'course')}` : 'Your first semester';
    const best = semesters.reduce((top, sem) => ((sem.gpa ?? 0) > (top?.gpa ?? 0) ? sem : top), null);
    // a desktop keeps results and estimate apart; on a phone a guess shows wherever it is
    const isDesktop = page.sem !== undefined;
    const guess = !isDesktop ? estimated.guess?.gpa : page.estimating ? estimated.guess?.gpa ?? estimated.picked.semGpa ?? undefined : undefined;
    const name = `Sem ${semester}`;
    if (page.estimating) {
        const small = `If sem ${semester} goes like this`;
        if (best && guess > best.gpa + 0.004) return [small, `${name} would be your best`];
        if (best && guess !== undefined && guess > best.gpa - 0.004) return [small, `${name} would match your best`];
        const cgpa = estimated.guess?.cgpa ?? estimated.picked.cgpa;
        return [small, cgpa ? `You'd be at ${cgpa.toFixed(2)}` : 'A first estimate'];
    }
    if (guess !== undefined) {
        if (!best) return [small, 'A first estimate'];
        if (guess > best.gpa + 0.004) return [small, `${name} would be your best`];
        if (guess > best.gpa - 0.004) return [small, `${name} would match your best`];
        return [small, guess > best.gpa - 0.35 ? `${name}, just under your best` : `Your best was sem ${best.number}`];
    }
    if (!semesters.length) return [small, 'No results yet'];
    if (hasArrears) return [small, 'Arrears to clear'];
    if (!best) return [small, 'No courses counted']; // all of them unticked
    if (semesters.length === 1) return [small, 'One semester down'];
    return [small, best === semesters.at(-1) ? `Sem ${best.number} was your best yet` : `Your best was sem ${best.number}`];
}

// The semester comes from the results, so until they're in there is only the roll number to say
export const whoIs = ({ roll, semester, resources }) => [roll, resources.cgpa.data && `${roll ? 's' : 'S'}emester ${semester}`].filter(Boolean).join(', ') || 'Your profile';

export function headingOf(page, student, { desktop, narrow }) {
    const { attendance, resources } = student;
    switch (page.name) {
        case 'home': return homeWords(student, narrow);
        case 'timetable': return timetableWords(student, { ...page, week: page.week || desktop }, { desktop, narrow });
        case 'attendance': {
            if (resources.attendance.code === 'attendance_paused') return ['Attendance', 'Lights are out'];
            if (!resources.attendance.data) return ['Attendance', resources.attendance.status === 'failed' ? "Couldn't load attendance" : 'Checking eCampus'];
            if (!resources.attendance.data.length) return ['Attendance', 'Nothing here yet'];
            const till = resources.attendance.data.find(row => row.updated_till)?.updated_till;
            const changed = Object.values(attendance).some(entry => entry.changed);
            return [changed ? 'With your changes' : till ? `${narrow ? 'Till' : 'Updated till'} ${till}` : 'On eCampus now', safety(attendance)];
        }
        case 'marks': return marksWords(student, page, desktop);
        case 'cgpa': return cgpaWords(student, page);
        default: return ['', ''];
    }
}
