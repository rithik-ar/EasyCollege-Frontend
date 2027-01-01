// What the current home page has asked eCampus for, passed on to the new look. It opens with its lights on instead of
// starting over, and eCampus isn't asked for the same thing twice. In memory only, like campus/data/memory.js.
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
