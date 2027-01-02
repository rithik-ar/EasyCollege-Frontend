// Which look this student sees. 'old' is the current app, 'new' is the campus.
//
// The choice belongs to the account (the backend stores it), with a copy in this browser so the right
// look is there from the first frame, on the sign-in page too. Without a backend that knows about looks,
// the browser copy is all there is and nobody is prompted.
import { useSyncExternalStore } from 'react';

const KEY = 'look';
const UNSENT = 'look_unsent'; // chosen here, not yet saved to the account
const ASKED = 'look_asked';   // has been asked here what put them off
const listeners = new Set();
let prompt = null;            // 'offer' | 'feedback' | 'back' | null
let available = false;        // may this account switch at all (students only)

const read = () => {
    try {
        return localStorage.getItem(KEY) === 'new' ? 'new' : 'old';
    } catch {
        return 'old';
    }
};
let look = read();
const changed = () => listeners.forEach(listener => listener());
const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

function keep(next) {
    look = next;
    localStorage.setItem(KEY, next);
}

async function send(action) {
    const token = localStorage.getItem('auth_token');
    if (!token) return false;
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5050';
    try {
        const response = await fetch(`${base}/api/settings/look`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ auth_token: token, action })
        });
        return response.ok;
    } catch {
        return false;
    }
}

export const isOffered = () => import.meta.env.VITE_NEW_LOOK_OFFER === 'true';

// The private link: any page with ?look=new (or ?look=old). Read once, then taken out of the address.
export function readLookLink() {
    const url = new URL(window.location.href);
    // An iPhone's home screen app starts with nothing from Safari, not even which look it was added from.
    // Only a starting point: once a look is stored, that one counts.
    if (url.searchParams.get('start') === 'new') {
        if (localStorage.getItem(KEY) === null) keep('new');
        url.searchParams.delete('start');
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
    const wanted = url.searchParams.get('look');
    if (wanted !== 'new' && wanted !== 'old') return;
    url.searchParams.delete('look');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    if (wanted === look) return;
    keep(wanted);
    localStorage.setItem(UNSENT, wanted === 'new' ? 'switch' : 'back');
}

// quiet: not the student's own choice, so nothing is saved to the account or asked
export function setLook(next, { quiet = false } = {}) {
    if (next === look) return;
    keep(next);
    // why they went back is asked once: the way back is a single tap, and people go to and fro to compare
    prompt = next === 'old' && !quiet && localStorage.getItem(ASKED) === null ? 'back' : null;
    if (prompt) localStorage.setItem(ASKED, 'yes');
    if (quiet) {
        changed();
        return;
    }
    const action = next === 'new' ? 'switch' : 'back';
    localStorage.setItem(UNSENT, action);
    send(action).then(ok => { if (ok) localStorage.removeItem(UNSENT); });
    changed();
}

// settings: the answer from /api/settings, once the student is signed in
export async function applySettings(settings) {
    if (!settings || typeof settings.look_available !== 'boolean') return; // an older backend
    available = settings.look_available;
    if (!available) {
        // a parent: the current look, whatever this browser used before
        localStorage.removeItem(UNSENT);
        prompt = null;
        if (look !== 'old') keep('old');
        changed();
        return;
    }
    const unsent = localStorage.getItem(UNSENT);
    if (unsent) {
        if (await send(unsent)) localStorage.removeItem(UNSENT);
        prompt = null;
    } else {
        if (settings.look !== look) keep(settings.look);
        const asked = settings.look_prompt;
        prompt = asked === 'offer' && !isOffered() ? null : asked;
        if (prompt === 'offer') send('offered');
    }
    changed();
}

export function answerPrompt(action) {
    prompt = null;
    if (action) send(action);
    changed();
}

export const useLook = () => useSyncExternalStore(subscribe, () => look);
export const useLookPrompt = () => useSyncExternalStore(subscribe, () => prompt);
export const useCanSwitch = () => useSyncExternalStore(subscribe, () => available && isOffered());
