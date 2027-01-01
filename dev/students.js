// Made-up students for the local stand-in backend (dev/mockApi.js) and the tests, in the same JSON the
// API returns. Nobody here is real. Never put a real student's data in this file: this repo is public.
import { calculateAttendance, displayedPercent } from '../src/utils/attendanceSimulation.js';
import { GRADE_SCALES, gradePoints } from '../src/utils/grading.js';
import { roundHalfUp } from '../src/utils/cgpaEstimate.js';

const PERIODS = ['08:30-09:20', '09:20-10:10', '10:30-11:20', '11:20-12:10', '13:40-14:30', '14:30-15:20',
    '15:30-16:20', '16:20-17:10', '17:30-18:20', '18:20-19:10', '19:15-20:05', '20:05-20:55'];

// table_id or a made-up layout: [total, converted to, columns as "name:max"]
const LAYOUTS = {
    '8^2210': [50, 40, 'T1:30,T2:30,AP:10,MQ 1:10,MQ 2:10'],
    '8^2220': [50, 40, 'T1:30,T2:30,AT1:5,AT 2:5,MQ 1:10,MQ 2:10'],
    '8^2260': [50, 40, 'T1:30,T2:30,AP:8,MP / T1:6,MP / T2:6'],
    '8^1600': [50, 60, 'IR I:15,IR II:15,PLRO I:10,PLRO II:10'],
    '8^1890': [60, 60, 'LT1:30,LT2:30'],
    '8^1740': [100, 100, 'A I:50,A II:50'],
    '8^2080': [150, 150, 'EH:150'],
    quizzes: [100, 100, 'Quiz 1:10,Quiz 2:10,Quiz 3:10,Quiz 4:10,Assignment:10,Midterm:30,Review:20'],
    project: [100, 100, 'Review I:20,Review II:30,Report:50'],
    unknown: [50, 40, 'Talk 1:,Talk 2:,Paper:']
};

const PAST = [
    'CALCULUS AND ITS APPLICATIONS 4,ENGINEERING PHYSICS 3,PROBLEM SOLVING USING C 3,ENGLISH LANGUAGE PROFICIENCY 2,BASIC ELECTRICAL ENGINEERING 3,PHYSICS LABORATORY 2,C PROGRAMMING LABORATORY 2',
    'TRANSFORMS AND ITS APPLICATIONS 4,DISCRETE MATHEMATICS 4,COMPUTER ORGANIZATION AND ARCHITECTURE 3,MATERIALS CHEMISTRY 3,COMMUNICATION SKILLS FOR ENGINEERS 2,HARDWARE PROGRAMMING LABORATORY 2,ENGINEERING GRAPHICS 1,INDUCTION PROGRAMME 0',
    'LINEAR ALGEBRA 4,DATA STRUCTURES 3,SOFTWARE ENGINEERING 3,ENGINEERING ECONOMICS 4,DATA STRUCTURES LABORATORY 2,OBJECT ORIENTED PROGRAMMING LABORATORY 2,ENVIRONMENTAL SCIENCE 0',
    'DESIGN AND ANALYSIS OF ALGORITHMS 4,OPERATING SYSTEMS 3,DATABASE MANAGEMENT SYSTEMS 4,NUMERICAL METHODS 4,OPERATING SYSTEMS LABORATORY 2,DATABASE LABORATORY 2,INDIAN CONSTITUTION 0',
    'THEORY OF COMPUTATION 4,COMPUTER GRAPHICS 3,MICROPROCESSORS AND EMBEDDED SYSTEMS 3,ORGANIZATIONAL BEHAVIOUR 3,STATISTICAL INFERENCE 4,GRAPHICS LABORATORY 2,PYTHON FOR DATA SCIENCE 1',
    'WIRELESS COMMUNICATION 3,DATA MINING 4,SOFTWARE TESTING 3,OPEN ELECTIVE: PSYCHOLOGY 3,OPTIMIZATION TECHNIQUES 4,DATA MINING LABORATORY 2,MINI PROJECT 3',
    'ARTIFICIAL INTELLIGENCE 4,COMPILER DESIGN 4,COMPUTER NETWORKS 4,WEB TECHNOLOGIES 3,OPERATIONS RESEARCH 3,WEB TECHNOLOGIES LABORATORY 2,COMPUTER NETWORKS LABORATORY 2',
    'INDUSTRIAL TRAINING 6,TECHNICAL SEMINAR 2,DISTRIBUTED LEDGERS 3,HUMAN COMPUTER INTERACTION 3,RESEARCH METHODOLOGY 3',
    'DEEP LEARNING 4,PATTERN RECOGNITION 4,STOCHASTIC MODELS 4,CAPSTONE PROJECT 6'
].map(line => line.split(',').map(text => {
    const cut = text.lastIndexOf(' ');
    return { title: text.slice(0, cut), credits: Number(text.slice(cut + 1)) };
}));

const noise = (seed) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
};

// Grades picked so each earlier semester lands near the GPA asked for
function pastSubjects(gpas, regulation) {
    const scale = GRADE_SCALES[regulation].filter(entry => entry.points > 5);
    return gpas.flatMap((gpa, s) => {
        let drift = 0;
        return PAST[s].map(({ title, credits }, j) => {
            const want = credits ? gpa + drift + (noise(s * 17 + j * 5 + gpas.length) - 0.5) * 2.2 : 8;
            const grade = scale.reduce((best, entry) => (Math.abs(entry.points - want) < Math.abs(best.points - want) ? entry : best));
            if (credits) drift = Math.max(-2, Math.min(2, drift + (gpa - grade.points) * 0.8));
            return { sem: s + 1, course: `24XY${s + 1}${j + 1}`, title, grade: grade.letter, credits };
        });
    });
}

// rows: [code, title, [held, present, exempted] | null, layout | null, marks as eCampus prints them, credits]
// week: one letter per period, a = first row; "." free; "*" a class that isn't one of the courses
function student({ name, roll, regulation, confirmed = true, gpas, week, rows, updated = '20 Dec 2026' }) {
    const attendance = rows.filter(row => row[2]).map(([code, title, [total, present, exempt = 0]]) => ({
        course_code: code, course_name: title,
        total_hours: total, present_hours: present, absent_hours: total - present,
        exemption_hours: exempt, total_exemption_hours: exempt,
        physical_attendance: `${total ? displayedPercent(present, total) : 0}%`,
        with_exemption: `${total ? displayedPercent(present + exempt, total) : 0}%`,
        updated_till: updated,
        ...calculateAttendance(total, present, exempt, Infinity)
    }));

    const internals = rows.filter(row => row[3]).map(([code, title, , layout, marks = []]) => {
        const [totalMax, targetMax, columns] = LAYOUTS[layout];
        const components = columns.split(',').map((column, i) => {
            const [label, max] = column.split(':');
            return { name: label, max: max ? Number(max) : null, value: String(marks[i] ?? '*') };
        });
        const values = components.map(component => parseFloat(component.value));
        const adds = components.every(component => component.max) && components.reduce((sum, c) => sum + c.max, 0) === totalMax;
        const mark = (i) => values[i] || 0;
        const tests = (mark(0) + mark(1)) / 2; // eCampus shows this subtotal in a cell of its own
        let sum = null;
        if (adds) sum = values.reduce((all, v) => all + (v || 0), 0);
        else if (layout === '8^2210') sum = tests + mark(2) + (mark(3) + mark(4)) / 2;
        else if (layout === '8^2220') sum = tests + mark(2) + mark(3) + (mark(4) + mark(5)) / 2;
        else if (layout === '8^2260') sum = tests + mark(2) + mark(3) + mark(4);
        const total = sum !== null && values.some(Number.isFinite) ? String(Math.round(sum * 100) / 100) : 'Not Updated Yet';
        const cells = components.map(component => component.value);
        if (['8^2210', '8^2220', '8^2260'].includes(layout)) cells.splice(2, 0, String(tests));
        return {
            course_code: code, course_name: title, table_id: layout, is_lab: / LABORATORY$/.test(title),
            total, total_converted: total === 'Not Updated Yet' ? total : Math.round(total * targetMax / totalMax),
            target_max: targetMax, total_max: totalMax, total_calculated: adds, components,
            row_data: [code, title, ...cells, total]
        };
    });

    const schedule = {};
    Object.entries(week).forEach(([day, slots]) => {
        schedule[day] = PERIODS.map((time, p) => ({
            period: p + 1, start: time.slice(0, 5), end: time.slice(6),
            course_code: !slots[p] || slots[p] === '.' ? null : slots[p] === '*' ? 'TWM' : rows[slots[p].charCodeAt(0) - 97][0]
        }));
    });

    const all_subjects = pastSubjects(gpas, regulation);
    const counted = all_subjects.filter(subject => subject.credits > 0);
    const credits = counted.reduce((sum, subject) => sum + subject.credits, 0);
    const points = counted.reduce((sum, subject) => sum + subject.credits * gradePoints(subject.grade, regulation), 0);

    return {
        user: `${name.toUpperCase()} R ( ${roll} )`,
        roll,
        attendance,
        internals,
        timetable: { courses: { ...Object.fromEntries(rows.map(row => [row[0], row[1]])), TWM: 'TUTOR WARD MEETING' }, schedule },
        cgpa: {
            cgpa: credits ? roundHalfUp(points, credits) : 0, total_credits: credits, credit_points_total: points, semwise_data: [],
            all_subjects, regulation, regulation_confirmed: confirmed,
            in_progress: rows.filter(row => row[5]).map(row => ({ course: row[0], title: row[1], credits: row[5] }))
        }
    };
}

export const STUDENTS = {
    // First semester: nothing marked yet, one course not started
    '26X001': student({
        name: 'Meera', roll: '26X001', regulation: 'absolute', confirmed: false, gpas: [],
        week: { MON: '.abc.e', TUE: 'da.bffff', WED: 'cbaedd', THU: '.eacgggg', FRI: 'bcda*' },
        rows: [
            ['A1', 'CALCULUS AND ITS APPLICATIONS', [6, 6], '8^2220', [], 4],
            ['A2', 'ENGINEERING PHYSICS', [5, 4], '8^2210', [], 3],
            ['A3', 'PROBLEM SOLVING USING C', [5, 5], '8^2210', [], 3],
            ['A4', 'ENGLISH LANGUAGE PROFICIENCY', [4, 3], '8^2210', [], 2],
            ['A5', 'BASIC ELECTRICAL ENGINEERING', [4, 4], '8^2210', [], 3],
            ['A6', 'PHYSICS LABORATORY', [4, 4], '8^1600', [], 2],
            ['A7', 'C PROGRAMMING LABORATORY', [0, 0], '8^1600', [], 2],
            ['A8', 'ACTIVITY POINT PROGRAMME', null, '8^2080', []]
        ]
    }),
    // The usual case: nine courses, one at risk, some marks still to come
    '25X001': student({
        name: 'Arjun', roll: '25X001', regulation: 'absolute', gpas: [8.4, 8.9],
        week: { MON: '.bced*', TUE: 'iddcgggg', WED: '.bffhhhh', THU: '.eaabc', FRI: '.cebff' },
        rows: [
            ['B1', 'ENVIRONMENTAL SCIENCE', [26, 23], '8^1740', [41]],
            ['B2', 'LINEAR ALGEBRA', [42, 34, 2], '8^2220', [23.4, 24.9, 4.2, 3.6, 7.5, 8.33], 4],
            ['B3', 'PROBABILITY, STOCHASTIC PROCESSES AND STATISTICS', [44, 33, 1], '8^2220', [20.1, '*', 4, '*', 6, '*'], 4],
            ['B4', 'DATA STRUCTURES', [38, 31], '8^2210', [25.2, 22.5, 9, 8, 9], 3],
            ['B5', 'SOFTWARE ENGINEERING', [40, 37], '8^2210', [26.4, 24, 10, 9, 7], 3],
            ['B6', 'ENGINEERING ECONOMICS', [39, 28], '8^2220', [16.2, 18.6, 3.5, 4, 6, 5], 4],
            ['B7', 'OBJECT ORIENTED PROGRAMMING LABORATORY', [36, 34], '8^1600', [14, 13, 9, 9], 2],
            ['B8', 'DATA STRUCTURES LABORATORY', [32, 28, 2], '8^1600', [12, '*', 8, '*'], 2],
            ['B9', 'ACTIVITY POINT PROGRAMME', [10, 9], '8^2080', [48]]
        ]
    }),
    // Late in the course: seven semesters, odd mark layouts, one that can't be added up
    '22X002': student({
        name: 'Kavin', roll: '22X002', regulation: 'relative', gpas: [7.6, 7.9, 8.3, 8.1, 8.6, 8.2, 8.45],
        week: { MON: 'abcdef', TUE: 'bcadfehh', WED: 'defagggg', THU: '*bfca', FRI: 'edabci' },
        rows: [
            ['C1', 'MACHINE LEARNING', [44, 39], '8^2210', [24, 21.6, 9, 8, 7], 4],
            ['C2', 'NATURAL LANGUAGE PROCESSING', [42, 32], '8^2260', [22.5, '*', 7, 5, '*'], 3],
            ['C3', 'DISTRIBUTED SYSTEMS', [45, 33, 2], '8^2210', [19.8, 23.4, 8, 6, '*'], 4],
            ['C4', 'CLOUD COMPUTING', [40, 38], '8^2260', [27, 25.5, 8, 5.5, 5], 3],
            ['C5', 'INFORMATION RETRIEVAL', [41, 31], '8^2210', [18, '*', 8, '*', '*'], 3],
            ['C7', 'PRINCIPLES OF MANAGEMENT', [30, 27], 'quizzes', [8, 7.5, '*', '*', 9, 24, '*'], 3],
            ['C9', 'CLOUD COMPUTING LABORATORY', [32, 24], '8^1890', [22, '*'], 2],
            ['D2', 'SEMINAR AND TECHNICAL WRITING', [28, 20], 'unknown', [7, 8.5, '*'], 1],
            ['D4', 'ACTIVITY POINT PROGRAMME', [12, 10], '8^2080', [92]]
        ]
    }),
    // Final semester of a five-year course: two courses
    '21X003': student({
        name: 'Divya', roll: '21X003', regulation: 'relative', gpas: [8.1, 8.35, 8.2, 8.7, 8.55, 8.9, 9.1, 8.8, 9.2],
        week: { MON: '..b', TUE: 'aaaa', WED: '...b', THU: '....aaaa', FRI: '.b' },
        rows: [
            ['E1', 'PROJECT WORK AND VIVA VOCE', [56, 47], 'project', [17, '*', '*'], 12],
            ['E2', 'FINANCIAL ECONOMETRICS', [21, 18], '8^2210', [25.8, 27, 9, 9, 8.5], 3]
        ]
    }),
    // Too much of everything: thirteen courses, a full day, long names, medical leave holding one course up
    '23X004': student({
        name: 'Venkatasubramanian', roll: '23X004', regulation: 'relative', gpas: [6.9, 7.1, 7.6, 7.4],
        week: { MON: 'abcdefgh', TUE: 'jkllllma', WED: 'cdefg*hi', THU: 'kabcffff', FRI: 'ghijkmab', SAT: 'dddd' },
        rows: [
            ['F1', 'MICROPROCESSORS AND EMBEDDED SYSTEMS', [48, 32, 6], '8^2210', [15, 12, 6, 4, 5], 4],
            ['F2', 'THEORY OF COMPUTATION', [44, 30], '8^2210', [18, 14.4, 7, 5, '*'], 4],
            ['F3', 'COMPUTER GRAPHICS', [40, 40], '8^2210', [30, 30, 10, 10, 10], 3],
            ['F4', 'ORGANIZATIONAL BEHAVIOUR', [36, 27], '8^2220', [21, 18, 5, 4, 8, 7], 3],
            ['F5', 'STATISTICAL INFERENCE', [42, 36], '8^2220', [24, '*', 3, '*', '*', '*'], 4],
            ['F6', 'GRAPHICS LABORATORY', [28, 26], '8^1600', [12, 14, 8, 9], 2],
            ['F7', 'PYTHON FOR DATA SCIENCE', [20, 18], '8^1890', [28, 25], 1],
            ['F8', 'TAMILS AND TECHNOLOGY', [15, 13], '8^1740', [40, 38]],
            ['F9', 'INDIAN CONSTITUTION', [14, 12], '8^1740', [44]],
            ['G1', 'OPEN ELECTIVE: INTRODUCTION TO PSYCHOLOGY', [30, 24], '8^2210', [20, 22, 8, 7, 7], 3],
            ['G2', 'WIRELESS COMMUNICATION', [38, 33], '8^2260', [21, 24, 6, 5, 4], 3],
            ['G3', 'MICROPROCESSORS LABORATORY', [32, 25, 1], '8^1600', [10, '*', 7, '*'], 2],
            ['G4', 'COMMUNICATIVE JAPANESE', [18, 17], 'quizzes', [9, 9, 8, 10, 9, 27, 18]]
        ]
    })
};
