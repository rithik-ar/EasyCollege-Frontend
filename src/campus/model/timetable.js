// The week, from /api/timetable. Days, periods and breaks all come from the data; nothing here assumes how many.
import { shortName, tidyName, abbreviate } from './names.js';

const WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
export const DAY_NAMES = { MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday', SUN: 'Sunday' };

const minutes = (text) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5));
export const clock = (mins) => `${(Math.floor(mins / 60) + 11) % 12 + 1}:${String(mins % 60).padStart(2, '0')}`;

// listed: is the course list in yet? Until it is, every class counts; after that, only those with a course do
// (a tutor meeting or library hour has none).
export function buildWeek(timetable, courses, listed = true) {
    const schedule = timetable?.schedule || {};
    const titles = timetable?.courses || {};
    const used = Object.values(schedule).flat().filter(slot => slot.course_code);
    if (used.length === 0) return { days: [], periods: [], classes: [] };

    // A weekend day only shows up if something is on it
    const days = WEEK.filter(day => schedule[day] && (!day.startsWith('S') || schedule[day].some(slot => slot.course_code)));
    const first = Math.min(...used.map(slot => slot.period));
    const last = Math.max(...used.map(slot => slot.period));
    const inUse = (slot) => slot.period >= first && slot.period <= last;
    const periods = (schedule[days[0]] || []).filter(inUse).map(slot => ({ start: minutes(slot.start), end: minutes(slot.end) }));

    const byCode = new Map(courses.map(course => [course.code, course]));
    const classes = [];
    days.forEach((day, dayIndex) => {
        const slots = schedule[day].filter(inUse);
        for (let p = 0; p < slots.length; p++) {
            const code = slots[p].course_code;
            if (!code) continue;
            let hours = 1;
            while (slots[p + hours]?.course_code === code) hours++;
            const course = byCode.get(code) || null;
            const name = course ? course.name : tidyName(titles[code] || code);
            const short = course ? course.short : shortName(name);
            classes.push({
                id: `${day}-${p}`, day: dayIndex, period: p, hours, code,
                course, counts: Boolean(course) || !listed, name, short, initials: course ? course.initials : abbreviate(short, name),
                start: minutes(slots[p].start), end: minutes(slots[p + hours - 1].end)
            });
            p += hours - 1;
        }
    });
    return { days, periods, classes };
}

export const classesOn = (week, day) => week.classes.filter(item => item.day === day);
export const countedOn = (week, day) => classesOn(week, day).filter(item => item.counts);

// What's left of today once a class or more is over: the classes "Bunk the rest" is for. Empty when it would do
// the same as "Bunk the whole day", or as the one remaining class's own button.
export function restOf(week, today, day, attendance) {
    if (!today.isToday(day)) return [];
    const items = countedOn(week, day).filter(item => attendance[item.code]);
    const left = items.filter(item => item.start > today.mins);
    return left.length > 1 && left.length < items.length ? left : [];
}

// Where the week is right now. now: a Date. Sunday (or any day off) is day -1.
export function nowIn(week, now) {
    const code = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][now.getDay()];
    const mins = now.getHours() * 60 + now.getMinutes();
    const day = week.days.indexOf(code);
    // For "what's next", a day that isn't in the timetable sits between the ones around it
    const place = WEEK.indexOf(code);
    const after = (item) => {
        const itemPlace = WEEK.indexOf(week.days[item.day]);
        return itemPlace > place || (itemPlace === place && item.start > mins);
    };
    const counted = week.classes.filter(item => item.counts);
    const next = counted.find(after) || counted[0] || null;
    const leftToday = day < 0 ? [] : classesOn(week, day).filter(item => item.end > mins);
    const homeDay = leftToday.some(item => item.counts) ? day : next ? next.day : -1;
    // Where the timetable opens: what's next, but it stays on today until the last class has ended, as home does
    const opensOn = day >= 0 && homeDay === day && next?.day !== day ? leftToday.findLast(item => item.counts) : next;
    const tomorrow = WEEK[(place + 1) % 7];
    return { code, mins, day, next, opensOn, homeDay, isToday: (d) => d === day && day >= 0, isTomorrow: (d) => week.days[d] === tomorrow };
}

// What's still to come on the day home shows
export function upcoming(week, now) {
    if (now.homeDay < 0) return [];
    return classesOn(week, now.homeDay).filter(item => now.homeDay !== now.day || item.end > now.mins);
}

export function dayTitle(week, now, day) {
    if (now.isToday(day)) return 'Today';
    if (now.isTomorrow(day)) return 'Tomorrow';
    return DAY_NAMES[week.days[day]];
}
