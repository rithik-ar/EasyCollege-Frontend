import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STUDENTS } from '../../dev/students.js';
import { Beat } from '../../src/campus/scene/motion.js';
import { abbreviate, firstName, rollNumber, shortName, softHyphens, tidyName } from '../../src/campus/model/names.js';
import { attendanceOf, attendanceTone, shortAnswer, whyMissing } from '../../src/campus/model/attendance.js';
import { newTurn, turn } from '../../src/campus/scene/labels.js';
import { CatMotion, ROOF } from '../../src/campus/ui/catMotion.js';
import { CAT, OCTO } from '../../src/campus/ui/catShapes.js';
import { headingOf, whoIs } from '../../src/campus/model/words.js';
import { adviceFor, quickAdvice } from '../../src/campus/model/advice.js';
import { bestNextMark, formatMark, goodNews, marksOf, marksTone, resultOf, tinyPartName, totalsOf } from '../../src/campus/model/marks.js';
import { buildView } from '../../src/campus/model/view.js';
import { buildCourses } from '../../src/campus/model/courses.js';
import { buildWeek, clock, dayTitle, nowIn, upcoming, restOf } from '../../src/campus/model/timetable.js';
import { EMPTY_ESTIMATE, courseKey, estimateOf, gradeNotice, semestersOf } from '../../src/campus/model/cgpa.js';
import { analyzeComponents, calculateTotal } from '../../src/utils/internalsSimulation.js';

const arjun = STUDENTS['25X001'];
const all = Object.values(STUDENTS);

test('names are tidied, shortened and abbreviated by rule', () => {
    assert.equal(tidyName('CALCULUS AND ITS APPLICATIONS II'), 'Calculus and its Applications II');
    assert.equal(tidyName(''), '');
    assert.equal(shortName('Object Oriented Programming Laboratory'), 'OOP Lab');
    assert.equal(shortName('Data Structures Laboratory'), 'Data Structures Lab');
    assert.equal(shortName('Probability, Stochastic Processes and Statistics'), 'Probability');
    assert.equal(abbreviate('Data Structures Lab'), 'DS Lab');
    assert.equal(abbreviate('Probability'), 'Prob.');
    assert.equal(abbreviate('Calculus'), 'Calc.');
    assert.equal(abbreviate('Microprocessors'), 'Micro.');
    assert.equal(abbreviate('Physics'), 'Phys.');
    assert.equal(abbreviate('Physics Lab'), 'Phys. Lab');
    // the few that everyone calls something else
    assert.equal(abbreviate('Theory of Computation'), 'TOC');
    assert.equal(abbreviate('Database Management Systems'), 'DBMS');
    assert.equal(shortName('Database Management Systems Laboratory'), 'DBMS Lab');
    assert.equal(abbreviate(shortName('Probability and Statistics'), 'Probability and Statistics'), 'P&S');
    assert.equal(abbreviate(shortName('Computer Organization and Architecture'), 'Computer Organization and Architecture'), 'COA');
    assert.equal(abbreviate('English'), 'Eng.');
    assert.equal(softHyphens('Economics').replaceAll('\u00ad', ''), 'Economics');
    assert.equal(firstName('ARJUN R ( 25X001 )'), 'Arjun');
    assert.equal(firstName('S SHASHWATH ( 23Z362 )'), 'Shashwath');
    assert.equal(rollNumber('ARJUN R ( 25X001 )'), '25X001');
    assert.equal(firstName(null), '');
});

test('courses: one list, most urgent first, no shared short names', () => {
    for (const student of all) {
        const courses = buildCourses(student);
        const codes = new Set([...student.attendance, ...student.internals].map(row => row.course_code));
        assert.equal(courses.length, codes.size);
        for (let i = 1; i < courses.length; i++) assert.ok(courses[i - 1].urgency <= courses[i].urgency);
        assert.equal(new Set(courses.map(course => course.short)).size, courses.length);
    }
    assert.equal(buildCourses(arjun)[0].short, 'Engineering Economics');
});

test('courses: a missing name comes from another endpoint, then the timetable, then the code', () => {
    const unnamed = { course_name: 'Unknown Course' };
    const row = { ...arjun.attendance[0], ...unnamed };
    assert.equal(buildCourses({ attendance: [row], internals: arjun.internals })[0].name.length > 2, true);
    assert.equal(buildCourses({ attendance: [row], timetable: arjun.timetable })[0].name, 'Environmental Science');
    assert.equal(buildCourses({ attendance: [row] })[0].name, 'B1');
    assert.deepEqual(buildCourses({}), []);
});

test('attendance: the four numbers, live with what-ifs', () => {
    const row = arjun.attendance.find(item => item.course_code === 'B2'); // 34 of 42, 2 exempted
    const now = attendanceOf(row);
    assert.deepEqual([now.percent, now.percentExempt, now.bunks, now.bunksExempt], [81, 86, 3, 6]);
    const tried = attendanceOf(row, { attend: 0, bunk: 4, exemption: 0 });
    assert.deepEqual([tried.percent, tried.percentExempt, tried.bunks, tried.bunksExempt], [74, 79, 0, 2]);
    assert.equal(tried.safe, true); // held up by the exemption
    assert.equal(attendanceTone(tried), 'last');
});

test('attendance: below the line says how many to attend; not started is neither', () => {
    const risk = attendanceOf(arjun.attendance.find(item => item.course_code === 'B6'));
    assert.deepEqual([risk.safe, risk.bunks, risk.attendNext, attendanceTone(risk)], [false, 0, 4, 'risk']);
    assert.equal(shortAnswer(risk), 'Attend 4');
    const fresh = attendanceOf(STUDENTS['26X001'].attendance.find(item => item.course_code === 'A7'));
    assert.deepEqual([fresh.started, attendanceTone(fresh), shortAnswer(fresh)], [false, 'none', 'First class']);
    assert.equal(attendanceOf(undefined), null);
});

test('marks: the known layouts add up exactly as the current Internals page does', () => {
    let checked = 0;
    for (const student of all) {
        for (const row of student.internals) {
            const known = analyzeComponents(row);
            if (!known.type || !row.components.some(c => c.value !== '*')) continue;
            const expected = calculateTotal(known);
            const ours = totalsOf(marksOf(row));
            assert.ok(Math.abs(ours.total - expected[50]) < 0.011, `${row.course_name}: ${ours.total} != ${expected[50]}`);
            assert.equal(ours.converted, expected.converted, row.course_name);
            checked++;
        }
    }
    assert.ok(checked >= 10);
});

test('marks: 8^2260 is (T1 + T2) / 2 + AP + MP1 + MP2', () => {
    const row = STUDENTS['22X002'].internals.find(item => item.course_code === 'C4'); // 27, 25.5, 8, 5.5, 5
    const totals = totalsOf(marksOf(row));
    assert.equal(totals.total, 44.75);
    assert.equal(totals.converted, 36);
});

test('marks: a layout that does not add up is shown but never calculated', () => {
    const marks = marksOf(STUDENTS['22X002'].internals.find(item => item.course_code === 'D2'));
    assert.equal(marks.editable, false);
    assert.equal(totalsOf(marks, { 0: 9 }).total, null);
    assert.equal(marksTone(marks, totalsOf(marks)), 'none');
});

test('marks: the suggested mark really does give one more, and half a mark less does not', () => {
    let checked = 0;
    for (const student of all) {
        for (const row of student.internals) {
            const marks = marksOf(row);
            const totals = totalsOf(marks);
            const next = bestNextMark(marks, totals, 0);
            if (!next) continue;
            assert.equal(totalsOf(marks, { [next.index]: next.value }).converted, totals.converted + 1);
            if (next.value - 0.5 > (totals.values[next.index] ?? 0)) {
                assert.equal(totalsOf(marks, { [next.index]: next.value - 0.5 }).converted, totals.converted);
            }
            checked++;
        }
    }
    assert.ok(checked > 5);
});

test('marks: a what-if says what the result was and what it would be', () => {
    const marks = marksOf(arjun.internals.find(item => item.course_code === 'B3')); // 33.5 in CA 1, 14 / 40 so far
    const tried = (tries, options) => resultOf(marks, totalsOf(marks, tries), options);
    assert.deepEqual(tried(), { real: '14', now: '14', isOn: false, unit: ' / 40' });
    assert.deepEqual(tried({ 0: 38 }), { real: '14', now: '15', isOn: true, unit: ' / 40' });
    // half a mark more doesn't change what is converted, only the sum
    assert.equal(tried({ 0: 34 }).isOn, false);
    assert.equal(tried({ 0: 34 }, { isSum: true }).isOn, true);
    // the first mark of all comes out of nothing
    const due = { ...marks, parts: marks.parts.map(part => ({ ...part, value: null })) };
    assert.equal(resultOf(due, totalsOf(due)).isOn, false);
    assert.deepEqual(resultOf(due, totalsOf(due, { 0: 50 })), { real: '–', now: '12', isOn: true, unit: ' / 40' });
    // nothing can be tried where eCampus doesn't say how the marks add up
    const unknown = marksOf(STUDENTS['22X002'].internals.find(item => item.course_code === 'D2'));
    assert.equal(resultOf(unknown, totalsOf(unknown)).isOn, false);
});

test('campus: the name of a course is lit while something is tried out in it, and no other', () => {
    const courses = buildCourses(arjun);
    const [first, second] = courses.filter(course => course.attendance && course.marks);
    const entry = (course, counts = { attend: 0, bunk: 0, exemption: 0 }) => ({ real: attendanceOf(course.attendance), now: attendanceOf(course.attendance, counts), counts, changed: Object.values(counts).some(Boolean) });
    const loaded = { data: [] };
    const student = {
        courses, week: { classes: [] }, totals: { semesters: [] }, estimated: { guess: null, picked: {} }, semester: 1,
        resources: { attendance: loaded, internals: loaded, cgpa: { data: null } },
        attendance: Object.fromEntries(courses.filter(course => course.attendance).map(course => [course.code, entry(course, course === first ? { attend: 0, bunk: 2, exemption: 0 } : undefined)])),
        internals: Object.fromEntries(courses.filter(course => course.marks).map(course => [course.code, totalsOf(course.marks, course === second ? { 0: 1 } : {})]))
    };
    const lit = (page) => buildView(page, student, false).buildings.filter(building => building.tried).map(building => building.id);
    assert.deepEqual(lit({ name: 'attendance' }), [first.code]);
    assert.deepEqual(lit({ name: 'marks', kind: 'marks' }), [second.code]);
});

test('marks: share, reach and labels', () => {
    const marks = marksOf(arjun.internals.find(item => item.course_code === 'B3'));
    const totals = totalsOf(marks);
    assert.equal(totals.converted, 14);
    assert.ok(totals.reach > totals.share);
    assert.equal(tinyPartName(marks.parts[2].name), 'Tut1');
    assert.equal(formatMark(null), '–');
    assert.equal(marksOf({ components: [] }), null);
});

test('marks: the heading finds the nicest thing that is true, and nothing bad', () => {
    const course = (short, cas, rest = [6, 6]) => ({
        short, initials: short[0], marks: marksOf({
            table_id: '8^2210', total: '30', total_max: 50, target_max: 40,
            components: [...cas.map((value, i) => ({ name: `T${i + 1}`, max: 30, value: value === null ? '*' : String(value) })), { name: 'AP', max: 10, value: String(rest[0]) }, { name: 'MQ 1', max: 10, value: String(rest[1]) }, { name: 'MQ 2', max: 10, value: '*' }]
        })
    });
    assert.equal(goodNews([]), null);
    assert.equal(goodNews([course('Maths', [15, 21]), course('Physics', [18, 18])]).big, 'CA 2 went better than CA 1');
    // the course without a second CA is left out of the comparison, however bad its first one was
    assert.equal(goodNews([course('Maths', [21, 15]), course('Physics', [18, 18]), course('Drawing', [3, null])]).big, 'Best in Maths');
    assert.equal(goodNews([course('Maths', [21, 15], [10, 6]), course('Physics', [18, 18])]).big, 'Best in Maths'); // one full mark alone gets no line of its own
    assert.equal(goodNews([course('Maths', [21, 15], [10, 10]), course('Physics', [18, 18])]).big, 'Full marks in 2 tests');
    for (const student of all) {
        const news = goodNews(buildCourses(student));
        assert.ok(news === null ? student.internals.every(row => row.components.every(part => part.value === '*') || row.table_id === '8^2080') : /^(CA 2 went better|Full marks in|Best in) /.test(`${news.big} `));
    }
});

test('week: hours merge, breaks stay, odd classes have no course', () => {
    const courses = buildCourses(arjun);
    const week = buildWeek(arjun.timetable, courses);
    assert.deepEqual(week.days, ['MON', 'TUE', 'WED', 'THU', 'FRI']);
    const lab = week.classes.find(item => item.code === 'B8');
    assert.deepEqual([lab.hours, clock(lab.start), clock(lab.end)], [4, '1:40', '5:10']);
    assert.equal(week.classes.find(item => item.code === 'TWM').course, null);
    assert.deepEqual(buildWeek(null, []), { days: [], periods: [], classes: [] });
    assert.ok(buildWeek(STUDENTS['23X004'].timetable, buildCourses(STUDENTS['23X004'])).days.includes('SAT'));
});

test('now: next class, evenings and weekends roll over to the right day', () => {
    const week = buildWeek(arjun.timetable, buildCourses(arjun));
    const at = (text) => nowIn(week, new Date(text));
    const morning = at('2026-12-23T09:05'); // Wednesday
    assert.equal(morning.next.code, 'B2');
    assert.equal(upcoming(week, morning).length, 3);
    assert.equal(dayTitle(week, morning, morning.homeDay), 'Today');
    const during = at('2026-12-23T10:45');
    assert.equal(upcoming(week, during).length, 2); // the running class still counts
    const night = at('2026-12-23T21:30');
    assert.equal(dayTitle(week, night, night.homeDay), 'Tomorrow');
    const saturday = at('2026-12-26T11:00');
    assert.equal(saturday.day, -1);
    assert.equal(dayTitle(week, saturday, saturday.homeDay), 'Monday');
    const sunday = at('2026-12-27T11:00');
    assert.equal(dayTitle(week, sunday, sunday.homeDay), 'Tomorrow');
    const empty = nowIn({ days: [], periods: [], classes: [] }, new Date('2026-12-23T09:00'));
    assert.deepEqual([empty.next, empty.homeDay], [null, -1]);
});

test('the short advice never disagrees with the long one', () => {
    for (const student of all) {
        const courses = buildCourses(student);
        const week = buildWeek(student.timetable, courses);
        for (const item of week.classes) {
            const att = item.course?.attendance;
            const now = att && attendanceOf(att);
            const entry = now ? { now, real: now, counts: { attend: 0, bunk: 0, exemption: 0 } } : undefined;
            const long = adviceFor(item, entry, false, { data: [] });
            const short = quickAdvice(item, entry, false, { data: [] });
            assert.equal(/^Go[.,]/.test(short), /^Go\./.test(long), `${item.name}: "${short}" but "${long}"`);
            assert.equal(/bunk it/i.test(short), /You can bunk it/.test(long), `${item.name}: "${short}" but "${long}"`);
            assert.ok(short.length <= 34, short); // it stands large in the sky
        }
    }
});

test('the timetable opens on today until the last class has ended', () => {
    const week = buildWeek(arjun.timetable, buildCourses(arjun));
    const opens = (text) => {
        const now = nowIn(week, new Date(text));
        return [week.days[now.opensOn.day], clock(now.opensOn.start), now.opensOn.day === now.homeDay];
    };
    assert.deepEqual(opens('2026-12-25T11:37'), ['FRI', '1:40', true]); // one running, one to come
    assert.deepEqual(opens('2026-12-25T14:00'), ['FRI', '1:40', true]); // in the middle of the last one
    assert.deepEqual(opens('2026-12-25T15:19'), ['FRI', '1:40', true]);
    assert.equal(opens('2026-12-25T15:20')[0], 'MON'); // it has ended
    assert.equal(opens('2026-12-26T11:00')[0], 'MON');
    assert.equal(nowIn({ days: [], periods: [], classes: [] }, new Date('2026-12-25T14:00')).opensOn, null);
});

test('week: before the course list is in, every class counts', () => {
    const early = buildWeek(arjun.timetable, [], false);
    const now = nowIn(early, new Date('2026-12-23T09:05'));
    assert.equal(upcoming(early, now).length, 3);
    assert.equal(now.next.name, 'Linear Algebra');
    const late = buildWeek(arjun.timetable, buildCourses(arjun));
    assert.equal(late.classes.find(item => item.code === 'TWM').counts, false);
});

test('CGPA: matches the backend, leaves courses out, notices arrears', () => {
    for (const student of all) {
        const { cgpa, credits } = semestersOf(student.cgpa);
        assert.equal(cgpa ?? 0, student.cgpa.cgpa);
        assert.equal(credits, student.cgpa.total_credits);
    }
    const [first] = arjun.cgpa.all_subjects;
    const without = semestersOf(arjun.cgpa, new Set([courseKey(first)]));
    assert.equal(without.credits, arjun.cgpa.total_credits - first.credits);
    const failed = { ...arjun.cgpa, all_subjects: [{ ...first, grade: 'RA' }, ...arjun.cgpa.all_subjects.slice(1)] };
    assert.deepEqual([semestersOf(failed).hasArrears, semestersOf(failed).cgpa], [true, null]);
});

test('CGPA: with every course unticked the page still has something to say', () => {
    const totals = semestersOf(arjun.cgpa, new Set(arjun.cgpa.all_subjects.map(courseKey)));
    const student = { totals, semester: 3, estimated: { guess: null, picked: {} }, attendance: {}, resources: { cgpa: { data: arjun.cgpa } } };
    assert.equal(totals.cgpa, null);
    assert.equal(headingOf({ name: 'cgpa' }, student, { desktop: false, narrow: false })[1], 'No courses counted');
});

test('estimate: untouched shows no guess; a grade, a target or a sem GPA does', () => {
    const courses = buildCourses(arjun);
    const totals = semestersOf(arjun.cgpa);
    const run = (change) => estimateOf({ ...EMPTY_ESTIMATE, ...change }, courses, totals, 'absolute');
    assert.equal(run({}).guess, null);
    assert.equal(run({}).isUntouched, true);
    assert.equal(run({ target: '9' }).isUntouched, true); // the grades are; the target has its own way back
    assert.ok(run({ grades: { B2: 'S' } }).guess.cgpa > run({ grades: { B2: 'C' } }).guess.cgpa);
    assert.equal(run({ target: '9.9' }).answer.status, 'unreachable');
    assert.equal(run({ target: '9.9' }).guess, null);
    assert.equal(run({ mode: 'sem', sem: '9' }).guess.gpa, 9);
    assert.equal(run({ leftOut: courses.filter(c => c.credits).map(c => c.code) }).guess, null);
    // a grade that isn't on the other regulation's scale falls back to the starting grade
    assert.equal(estimateOf({ ...EMPTY_ESTIMATE, grades: { B2: 'S' } }, courses, totals, 'relative').rows.every(r => r.letter !== 'S'), true);
});

test('motion keeps an even beat through rounded frame times and late frames', () => {
    const beat = new Beat();
    let time = 1000;
    const step = (ms) => { time += ms; return beat.next(time); };
    beat.next(time);
    const rounded = Array.from({ length: 60 }, (_, i) => step([17, 16, 17][i % 3]));
    assert.ok(Math.max(...rounded.slice(20)) - Math.min(...rounded.slice(20)) < 0.0002);
    assert.ok(step(50) < 0.026, 'a late frame does not leap');
    // a 120 Hz screen is recognised within a few frames
    Array.from({ length: 12 }, () => step(8.33));
    assert.ok(Math.abs(step(8.33) - 0.00833) < 0.0003);
});

test('a figure that changes turns once, shows only true numbers, and holds still while a + is held', () => {
    const percent = (count) => ({ count, after: '%' });
    const state = newTurn(percent(72));
    turn(state, percent(75), 1, 1 / 60);
    assert.equal(state.label.count, 75, 'the new number is there at once');
    assert.deepEqual([state.old.count, state.way], [72, 1]);
    for (let i = 0; i < 30; i++) turn(state, percent(75), 1.02 + i / 60, 1 / 60);
    assert.equal(state.at, 1);
    turn(state, percent(74), 3, 1 / 60);
    assert.equal(state.way, -1, 'down when it falls');
    for (let i = 0; i < 30; i++) turn(state, percent(74), 3.02 + i / 60, 1 / 60);
    turn(state, percent(73), 5, 1);
    turn(state, percent(72), 5.1, 1 / 60);
    assert.deepEqual([state.at, state.label.count], [1, 72], 'quick presses only change the number');
});

test('missing attendance is never called something it is not', () => {
    assert.equal(whyMissing({ data: [], status: 'ready' }), 'No attendance yet');
    assert.equal(whyMissing({ data: null, status: 'loading' }), 'Checking attendance');
    assert.equal(whyMissing({ data: null, status: 'failed', code: 'attendance_paused' }), 'Attendance is down for now');
    assert.equal(whyMissing({ data: null, status: 'failed', code: '' }), "Attendance didn't load");
    const profile = (cgpa, roll = '25X001') => whoIs({ roll, semester: 1, resources: { cgpa: { data: cgpa } } });
    assert.equal(profile(null), '25X001', 'no semester until the results say which');
    assert.equal(profile({}), '25X001, semester 1');
    assert.equal(profile(null, ''), 'Your profile');
});

test('"Bunk the rest" is there only while it differs from the other buttons', () => {
    const at = (hour, code = 'A') => ({ id: `${hour}`, day: 0, code, counts: code !== 'X', start: hour * 60 });
    const week = { classes: [at(9), at(10), at(11), at(12, 'X'), at(14)] };
    const left = (mins, isToday = true) => restOf(week, { mins, isToday: () => isToday }, 0, { A: {} }).map(item => item.id);
    assert.deepEqual(left(8 * 60), [], 'nothing is over: the whole day says it');
    assert.deepEqual(left(9 * 60 + 5), ['10', '11', '14'], 'classes that never count are left out');
    assert.deepEqual(left(11 * 60 + 5), [], 'one left has its own button');
    assert.deepEqual(left(15 * 60), []);
    assert.deepEqual(left(10 * 60 + 5, false), [], 'another day');
});

test('the roof cat changes and changes back, stays on its roof and never jumps', () => {
    assert.equal(CAT.length, OCTO.length);
    const cat = new CatMotion();
    const changes = [];
    let last = null;
    let furthest = 0;
    for (let i = 0; i < 30 * 60; i++) {
        cat.step(1 / 60);
        const { outline } = cat.pose();
        assert.ok(outline.every(([x, y]) => Number.isFinite(x) && y <= ROOF));
        // at rest and around it nothing may leap; in the middle of the spin it is meant to be fast
        if (last && cat.ball < 0.05) furthest = Math.max(furthest, ...outline.map(([x, y], k) => Math.hypot(x - last[k][0], y - last[k][1])));
        last = outline;
        if (changes.at(-1) !== cat.isOcto) changes.push(cat.isOcto);
    }
    assert.deepEqual(changes, [false, true, false, true, false]);
    assert.ok(furthest < 2, `${furthest}`);
});

test('a grade from the other grading asks whether that is the right one', () => {
    const say = (regulation, ...grades) => gradeNotice({ regulation, all_subjects: grades.map(grade => ({ grade, credits: 3 })) });
    assert.equal(say('relative', 'A', 'S'), "S isn't a relative grade, so 1 course isn't counted. Are you on absolute?");
    assert.equal(say('relative', 'S', 'C+', 'S'), "S and C+ aren't relative grades, so 3 courses aren't counted. Are you on absolute?");
    assert.equal(say('absolute', 'O', 'O'), "O isn't an absolute grade, so 2 courses aren't counted. Are you on relative?");
    assert.equal(say('relative', 'A', 'RA'), null);
    // in neither grading, or no grading known yet: nothing to suggest
    assert.match(say('relative', 'S', 'W'), /don't recognise \(S, W\)/);
    assert.match(say('relative', ''), /don't recognise and/);
    assert.match(say(null, 'S'), /don't recognise \(S\)/);
    assert.equal(gradeNotice({}), null);
});
