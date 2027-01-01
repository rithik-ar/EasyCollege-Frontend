// Each option on home already carries its answer.
import { atRisk } from './words.js';
import { classesOn, clock, upcoming } from './timetable.js';
import { goodNews } from './marks.js';

const waiting = (resource) => (resource.status === 'failed' ? { text: "Couldn't load" } : { text: 'Checking…' });

export function homeAnswers(student, narrow) {
    const { courses, week, today, resources, attendance, internals, totals } = student;
    const answers = {};

    if (!resources.timetable.data) answers.timetable = waiting(resources.timetable);
    else if (!week.classes.length) answers.timetable = { text: 'Not out yet' };
    else if (today.homeDay >= 0 && today.homeDay !== today.day) {
        const day = week.days[today.homeDay];
        answers.timetable = { text: `${day[0]}${day.slice(1).toLowerCase()}${narrow ? '' : ' from'} ${clock(upcoming(week, today)[0].start)}` };
    } else {
        const ends = classesOn(week, today.day).map(item => item.end);
        answers.timetable = { text: `${narrow ? 'Till' : 'Free after'} ${clock(Math.max(...ends))}` };
    }

    const risk = atRisk(attendance);
    if (resources.attendance.code === 'attendance_paused') answers.attendance = { text: 'Down for now' };
    else if (!resources.attendance.data) answers.attendance = waiting(resources.attendance);
    else if (!resources.attendance.data.length) answers.attendance = { text: 'Nothing yet' };
    else answers.attendance = risk ? { text: `${risk} at risk`, tone: 'risk' } : { text: 'All safe', tone: 'safe' };

    const marks = Object.values(internals);
    if (!resources.internals.data) answers.marks = waiting(resources.internals);
    else if (!marks.length) answers.marks = { text: 'Nothing yet' };
    else if (marks.every(totals_ => totals_.none)) answers.marks = { text: 'None in yet' };
    else answers.marks = { text: goodNews(courses)?.small || 'Some are in' };

    if (!resources.cgpa.data) answers.cgpa = waiting(resources.cgpa);
    else if (totals.hasArrears) answers.cgpa = { text: 'Arrears to clear' };
    else answers.cgpa = { text: totals.cgpa ? `${totals.cgpa.toFixed(2)} so far` : 'Estimate it' };
    return answers;
}
