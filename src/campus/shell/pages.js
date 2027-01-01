// Which page an address is, and what of the student's data it is about.
import { classesOn, countedOn } from '../model/timetable';

const NAMES = {
    '/dashboard': 'home', '/about': 'home', '/feedback': 'home', '/timetable': 'timetable', '/attendance': 'attendance',
    '/internals': 'marks', '/cgpa': 'cgpa', '/gpa': 'cgpa', '/profile': 'profile'
};
export const NAV = [
    { name: 'home', to: '/dashboard', label: 'Home' }, { name: 'timetable', to: '/timetable', label: 'Timetable' },
    { name: 'attendance', to: '/attendance', label: 'Attendance' }, { name: 'marks', to: '/internals', label: 'Marks' },
    { name: 'cgpa', to: '/cgpa', label: 'CGPA' }
];
export const pageName = (pathname) => NAMES[pathname.replace(/\/+$/, '')];

// What each page shows, so a refresh asks eCampus for that and nothing more
export const RESOURCES = { home: ['timetable', 'attendance'], timetable: ['timetable', 'attendance'], attendance: ['attendance'], marks: ['internals'], cgpa: ['cgpa'] };

export function resolvePage(name, params, student, desktop) {
    const { week, today, courses, internals } = student;
    if (name === 'timetable') {
        const picked = week.classes.find(item => item.id === params.get('class')) || today.opensOn || week.classes[0] || null;
        const isWeek = !desktop && params.get('view') === 'week';
        // the day view needs a class that counts; the odd meeting or library hour hands over to its neighbour
        const shown = picked && !isWeek && !desktop && !picked.counts ? countedOn(week, picked.day)[0] || classesOn(week, picked.day)[0] : picked;
        return { name, picked: shown, day: shown?.day ?? -1, week: isWeek, course: shown?.code };
    }
    if (name === 'marks') {
        const withMarks = courses.filter(course => course.marks);
        const asked = withMarks.find(course => course.code === params.get('course'));
        // a desktop always has one open: the first with marks still to come
        const course = asked || (desktop ? withMarks.find(item => internals[item.code].due.length && !internals[item.code].none) || withMarks[0] : undefined);
        return { name, kind: 'marks', course: course?.code };
    }
    // a desktop shows one semester's courses at a time, or this semester's estimate instead of all of it
    if (name === 'cgpa' && desktop) {
        const { semesters } = student.totals;
        const asked = semesters.findIndex(sem => String(sem.number) === params.get('sem'));
        const at = asked < 0 ? semesters.length - 1 : asked;
        const estimating = params.get('view') === 'estimate' && Boolean(student.resources.cgpa.data);
        return { name, at, sem: semesters[at] || null, hill: at < 0 ? null : `hill-${at}`, estimating };
    }
    if (name === 'home') return { name, day: today.homeDay };
    return { name };
}
