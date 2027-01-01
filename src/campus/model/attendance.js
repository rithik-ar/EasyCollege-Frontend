// One course's attendance, ready to show. The rules themselves are in utils/attendanceSimulation.js.
import { EMPTY_SIMULATION, canSimulate, simulateCourse } from '../../utils/attendanceSimulation.js';

const number = (value) => {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
};

// row: a course from /api/attendance. sim: { attend, bunk, exemption } of what-if classes.
export function attendanceOf(row, sim = EMPTY_SIMULATION) {
    if (!row) return null;
    const course = simulateCourse(row, sim);
    const total = number(course.total_hours) ?? 0;
    const safe = course.status === 'Remaining bunks';
    return {
        started: total > 0,
        total,
        present: number(course.present_hours) ?? 0,
        absent: number(course.absent_hours) ?? 0,
        exempt: (row.total_exemption_hours ?? row.exemption_hours ?? 0) + (course.simExemption || 0),
        percent: number(course.physical_attendance) ?? 0,
        percentExempt: number(course.with_exemption) ?? 0,
        safe: total === 0 || safe,
        bunks: safe ? course.count : 0,
        bunksExempt: course.exemption_bunks ?? 0,
        attendNext: total > 0 && !safe ? course.count : 0,
        canTry: canSimulate(row)
    };
}

// 'none' nothing to judge, 'risk' below the line, 'last' at most one bunk away from it, 'safe' the rest
export function attendanceTone(att) {
    if (!att || !att.started) return 'none';
    if (!att.safe) return 'risk';
    return att.bunks < 2 ? 'last' : 'safe';
}

export const bunksText = (count, left = true) => `${count || 'No'} bunk${count === 1 ? '' : 's'}${left ? ' left' : ''}`;

// Why a course on the timetable has no attendance beside it. resource: the attendance request
export function whyMissing(resource) {
    if (resource.data) return 'No attendance yet';
    if (resource.status === 'loading') return 'Checking attendance';
    return resource.code === 'attendance_paused' ? 'Attendance is down for now' : "Attendance didn't load";
}

// The short answer beside a course: "5 bunks left", "No bunks left", "Attend 4"
export function shortAnswer(att, { left = true } = {}) {
    if (!att.started) return 'First class';
    return att.safe ? bunksText(att.bunks, left) : `Attend ${att.attendNext}`;
}

// How a course sorts: most classes to attend first, then fewest bunks, then the ones with nothing to judge yet
export function urgency(att) {
    if (!att) return 1e6;
    if (!att.started) return 9e5;
    return att.safe ? att.bunks : -1e3 - att.attendNext;
}
