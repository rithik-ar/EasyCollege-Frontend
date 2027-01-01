// A stand-in for the backend, for working on the frontend without eCampus, MongoDB or a real account.
// Same routes and response shapes as EasyCollege_Backend/app.py. Used by dev/server.js and the demo.
import { STUDENTS } from './students.js';

const DAY = 24 * 3600 * 1000;
const accounts = {};
export const options = { delay: 350, slow: {}, fail: {} }; // slow/fail: { attendance: ms | status }

const account = (roll) => {
    accounts[roll] ??= { fast: false, regulation: null, look: {}, feedback: [] };
    return accounts[roll];
};
export const resetAccounts = () => Object.keys(accounts).forEach(roll => { delete accounts[roll]; });
export const accountOf = account;

// Kept in step with EasyCollege_Backend/look_rules.py, which has the tests
function lookPrompt(look, now) {
    const passed = (at, days) => at === undefined || now - at >= days * DAY;
    if (look.look === 'new') {
        if (look.answered || (look.dismissals || 0) >= 2) return null;
        if (look.dismissals === 1) return passed(look.dismissedAt, 3) ? 'feedback' : null;
        return passed(look.switchedAt, 3) ? 'feedback' : null;
    }
    if (look.switchedAt !== undefined || (look.laters || 0) >= 2) return null;
    if (look.laters === 1) return passed(look.laterAt, 7) ? 'offer' : null;
    return 'offer';
}

function answer(route, body, now) {
    if (route === 'login') {
        const roll = String(body.roll_number || '').toUpperCase();
        const student = STUDENTS[roll];
        if (!student || body.password === 'wrong') return [401, { success: false, error: 'Invalid credentials' }];
        return [200, { success: true, user: student.user, login_type: body.login_type || 'S', auth_token: `${roll}|${body.login_type || 'S'}` }];
    }
    const [roll, type] = String(body.auth_token || '').split('|');
    const student = STUDENTS[roll];
    if (!student) return [401, { error: 'Invalid or expired token' }];
    const user = account(roll);
    const isStudent = type !== 'P';

    if (route === 'settings') {
        return [200, {
            caching_opt_in: user.fast, look_available: isStudent,
            look: isStudent && user.look.look === 'new' ? 'new' : 'old', look_prompt: isStudent ? lookPrompt(user.look, now) : null
        }];
    }
    if (route === 'settings/opt-in') {
        user.fast = body.opt_in;
        return [200, { success: true, caching_opt_in: user.fast }];
    }
    if (route === 'settings/regulation') {
        user.regulation = body.regulation;
        return [200, { success: true, regulation: user.regulation }];
    }
    if (route === 'settings/look') {
        if (!isStudent) return [403, { error: 'The new look is only for students for now.' }];
        const look = user.look;
        if (body.action === 'switch' && look.look !== 'new') Object.assign(look, { look: 'new', switchedAt: now });
        if (body.action === 'back') look.look = 'old';
        if (body.action === 'later') Object.assign(look, { laters: (look.laters || 0) + 1, laterAt: now });
        if (body.action === 'feedback_dismissed') Object.assign(look, { dismissals: (look.dismissals || 0) + 1, dismissedAt: now });
        return [200, { success: true }];
    }
    if (route === 'submit-feedback') {
        if (!String(body.message || '').trim() && !body.rating) return [400, { error: 'Message is required' }];
        user.feedback.push(body);
        if (body.rating) user.look.answered = true;
        return [200, { success: true, message: 'Feedback submitted successfully!' }];
    }
    if (route === 'gpa') {
        const last = Math.max(0, ...student.cgpa.all_subjects.map(subject => subject.sem));
        const rows = student.cgpa.all_subjects.filter(subject => subject.sem === last);
        return [200, { table: rows.map(row => ({ course: row.course, title: row.title, credits: row.credits, grade: row.grade, sem: row.sem })), gpa: 8.84, total_credits: 19, regulation: student.cgpa.regulation, regulation_confirmed: true }];
    }
    if (route === 'cgpa') {
        const confirmed = user.regulation !== null || student.cgpa.regulation_confirmed;
        return [200, { ...student.cgpa, regulation: user.regulation || student.cgpa.regulation, regulation_confirmed: confirmed }];
    }
    if (route in student) return [200, student[route]];
    return [404, { error: 'Not found' }];
}

// path: "/api/attendance". Returns { status, body, delay } after which it should arrive
export function respond(path, body, now = Date.now()) {
    const route = path.replace(/^.*\/api\//, '');
    const delay = options.slow[route] ?? options.delay;
    const fail = options.fail[route];
    if (fail === 'paused') return { status: 404, body: { error: 'Attendance is currently paused for final years.', code: 'attendance_paused' }, delay };
    if (fail === 401) return { status: 401, body: { error: "eCampus didn't accept your saved password. If you changed it, sign in again with the new one.", code: 'credentials_rejected' }, delay };
    if (fail) return { status: fail, body: { error: 'Attendance data is currently unavailable.' }, delay };
    const [status, data] = answer(route, body || {}, now);
    return { status, body: data, delay };
}
