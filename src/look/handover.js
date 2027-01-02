// What the current home page has asked eCampus for, passed on to the new look. It opens with its lights on instead of
// starting over, and eCampus isn't asked for the same thing twice. On the way back the same the other way round. In memory
// only, like campus/data/memory.js.
import { hasShape } from '../campus/data/shape';
import { remember, remembered } from '../campus/data/memory';

const FRESH = 10 * 60 * 1000; // ms. Older than this is asked for again
const held = new Map();       // name: { token, at, answer: a promise, result: what it came to, once it's there }

// Passes the request through untouched and keeps a copy of its answer: { ok, status, data }, as campus/data/api.js
export function shareAnswer(name, token, request) {
    const entry = { token, at: Date.now(), result: null };
    entry.answer = request
        .then(async (response) => {
            const copy = response.clone();
            return { ok: copy.ok, status: copy.status, data: await copy.json().catch(() => null) };
        })
        .catch(() => ({ ok: false, status: 0, data: null }))
        .then(result => { entry.result = result; return result; });
    held.set(name, entry);
    return request;
}

const isFresh = (entry, token) => Boolean(entry) && entry.token === token && Date.now() - entry.at < FRESH;

// On the way into the new look: what's here already is there from its first frame
export function adoptAnswers() {
    const token = localStorage.getItem('auth_token');
    const known = remembered(token);
    held.forEach((entry, name) => {
        const { result } = entry;
        if (!isFresh(entry, token) || known[name]?.data || !result?.ok || !hasShape(name, result.data)) return;
        remember(name, { status: 'ready', data: result.data, error: '', code: '', refreshing: false });
        held.delete(name);
    });
}

// What is still on its way, or failed a moment ago: the promise of its answer, or null. Only once, so a retry asks again
export function takeAnswer(name, token) {
    const entry = held.get(name);
    held.delete(name);
    return isFresh(entry, token) ? entry.answer : null;
}

// ---- the way back ----

const HOME = ['timetable', 'attendance']; // what the current home page shows

// Is everything here that the current home page needs? Then it starts with that
export function giveBack() {
    const token = localStorage.getItem('auth_token');
    const known = remembered(token);
    if (!HOME.every(name => known[name]?.data)) return false;
    HOME.forEach(name => {
        const result = { ok: true, status: 200, data: known[name].data };
        held.set(name, { token, at: Date.now(), result, answer: Promise.resolve(result), isBack: true });
    });
    return true;
}

// { timetable, attendance } for the current home page that the student has just come back to, or null
export function givenBack() {
    const token = localStorage.getItem('auth_token');
    const entries = HOME.map(name => held.get(name));
    if (!entries.every(entry => isFresh(entry, token) && entry.isBack)) return null;
    return Object.fromEntries(HOME.map((name, i) => [name, entries[i].result.data]));
}
// only once: the next time that page opens it asks for itself
export const tookBack = () => held.forEach(entry => { entry.isBack = false; });
