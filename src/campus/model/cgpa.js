// The CGPA page's numbers: every course so far, by semester, with unticked ones left out.
// Points and rounding come from utils/grading.js and utils/cgpaEstimate.js, as on the current CGPA page.
import { gradePoints, scaleFor, unrecognisedGrades, unrecognisedNotice } from '../../utils/grading.js';
import { cgpaFromSemGpa, estimateCgpa, parseTarget, roundHalfUp, startingGrade, targetNeed } from '../../utils/cgpaEstimate.js';

// Follows the course, so it still means the same thing if a refresh changes the rows
export const courseKey = (subject) => `${subject.sem}|${subject.course}|${subject.title}`;

export function semestersOf(data, excluded = new Set()) {
    const subjects = data?.all_subjects || [];
    const numbers = [...new Set(subjects.map(subject => Number(subject.sem)))].sort((a, b) => a - b);
    let points = 0;
    let credits = 0;
    let hasArrears = false;
    const semesters = numbers.map(number => {
        const all = subjects.filter(subject => Number(subject.sem) === number);
        let semPoints = 0;
        let semCredits = 0;
        all.forEach(subject => {
            if (excluded.has(courseKey(subject))) return;
            if (subject.grade === 'RA') {
                hasArrears = true;
                return;
            }
            const value = gradePoints(subject.grade, data.regulation);
            const worth = parseInt(subject.credits) || 0;
            if (!value) return; // unrecognised grades count for nothing, credits included
            semPoints += value * worth;
            semCredits += worth;
        });
        points += semPoints;
        credits += semCredits;
        return {
            number,
            subjects: all,
            counted: all.filter(subject => !excluded.has(courseKey(subject))).length,
            gpa: semCredits ? roundHalfUp(semPoints, semCredits) : null,
            cgpa: credits ? roundHalfUp(points, credits) : null
        };
    });
    return { semesters, points, credits, hasArrears, cgpa: credits && !hasArrears ? roundHalfUp(points, credits) : null };
}

// The line about courses the CGPA leaves out, or null. Grades that only exist in the other grading most likely mean
// that the wrong one is set, so it says that; for anything else we can only say we don't know the grade.
export function gradeNotice({ all_subjects: rows = [], regulation }) {
    const other = { absolute: 'relative', relative: 'absolute' }[regulation];
    const grades = unrecognisedGrades(rows, regulation);
    if (!other || !grades.length || grades.some(grade => gradePoints(grade, other) === null)) return unrecognisedNotice(rows, regulation);
    const names = [...new Set(grades)];
    const one = grades.length === 1;
    const article = regulation === 'absolute' ? 'an' : 'a';
    return `${names.join(' and ')} ${names.length === 1 ? `isn't ${article} ${regulation} grade` : `aren't ${regulation} grades`}, so ${one ? "1 course isn't" : `${grades.length} courses aren't`} counted. Are you on ${other}?`;
}

export const EMPTY_ESTIMATE = { grades: {}, leftOut: [], mode: 'target', target: '', sem: '' };

// Courses being studied now that carry credits
export const estimableCourses = (courses) => courses.filter(course => course.credits > 0);

export function estimateOf(estimate, courses, totals, regulation) {
    const scale = scaleFor(regulation);
    const start = startingGrade(totals.points, totals.credits, scale);
    const rows = estimableCourses(courses).map(course => {
        const letter = scale.some(entry => entry.letter === estimate.grades[course.code]) ? estimate.grades[course.code] : start;
        return {
            course, letter,
            chosen: estimate.grades[course.code] !== undefined,
            counted: !estimate.leftOut.includes(course.code),
            points: scale.find(entry => entry.letter === letter).points
        };
    });
    const counted = rows.filter(row => row.counted).map(row => ({ credits: row.course.credits, points: row.points }));
    const semCredits = counted.reduce((sum, row) => sum + row.credits, 0);
    const picked = estimateCgpa(totals.points, totals.credits, counted);

    const typed = parseTarget(estimate[estimate.mode]);
    let answer = null;
    if (typed !== null && semCredits > 0) {
        answer = estimate.mode === 'sem'
            ? { kind: 'cgpa', value: cgpaFromSemGpa(totals.points, totals.credits, semCredits, typed) }
            : { kind: 'need', value: typed, ...targetNeed(totals.points, totals.credits, semCredits, typed, scale) };
    }

    // Real numbers never change; the estimate only stands in for them once something has been touched
    const touched = rows.some(row => row.chosen) || estimate.leftOut.length > 0;
    let guess = null;
    if (semCredits > 0 && touched) guess = { gpa: picked.semGpa, cgpa: picked.cgpa };
    else if (answer?.kind === 'cgpa') guess = { gpa: typed, cgpa: answer.value };

    return { rows, scale, semCredits, picked, typed, answer, guess, isUntouched: !touched };
}
