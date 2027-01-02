// One list of courses out of three endpoints, in one order everywhere: whatever needs attention first.
// The order comes from the real attendance only, so nothing moves under a finger while trying things out.
import { abbreviate, shortName, tidyName } from './names.js';
import { attendanceOf, urgency } from './attendance.js';
import { marksOf } from './marks.js';

const known = (name) => name && name !== 'Unknown Course';

export function buildCourses({ attendance, internals, cgpa, timetable }) {
    const byCode = new Map();
    const at = (code, name) => {
        if (!byCode.has(code)) byCode.set(code, { code, title: null, attendance: null, marks: null, credits: 0 });
        const course = byCode.get(code);
        if (!course.title && known(name)) course.title = name;
        return course;
    };
    (attendance || []).forEach(row => { at(row.course_code, row.course_name).attendance = row; });
    (internals || []).forEach(row => { at(row.course_code, row.course_name).marks = marksOf(row); });
    (cgpa?.in_progress || []).forEach(row => { at(row.course, row.title).credits = Number(row.credits) || 0; });

    const titles = timetable?.courses || {};
    const courses = [...byCode.values()].map(course => {
        const name = tidyName(course.title || titles[course.code]) || course.code;
        return { ...course, name, urgency: urgency(attendanceOf(course.attendance)) };
    });
    courses.sort((a, b) => a.urgency - b.urgency);

    // Two courses never share a short name or initials: the full name, or none, is used instead
    const shorts = courses.map(course => shortName(course.name));
    courses.forEach((course, i) => {
        course.short = shorts.filter(short => short === shorts[i]).length > 1 ? course.name : shorts[i];
    });
    const abbreviations = courses.map(course => abbreviate(course.short, course.name));
    courses.forEach((course, i) => {
        course.initials = abbreviations.filter(text => text === abbreviations[i]).length > 1 ? '' : abbreviations[i];
    });
    return courses;
}
