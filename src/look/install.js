// Installing the app on a phone: whether it can be offered here, and when to ask.
// Android's browsers hand us an event that opens their own install box. iPhones have nothing like it, so
// there we can only show the steps. Remembered per browser, because installing is per device.
import { useSyncExternalStore } from 'react';

const KEY = 'install_ask'; // { laters, laterAt }, or { done: true }
const AGAIN_AFTER = 7 * 24 * 3600 * 1000;

let event = null; // Android's install box, waiting to be opened
const listeners = new Set();
const changed = () => listeners.forEach(listener => listener());
const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

function read() {
    try {
        return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
        return {};
    }
}
const write = (next) => localStorage.setItem(KEY, JSON.stringify(next));

export function listenForInstall() {
    window.addEventListener('beforeinstallprompt', (offered) => {
        offered.preventDefault(); // we ask at a better moment
        event = offered;
        changed();
    });
    window.addEventListener('appinstalled', () => {
        event = null;
        write({ done: true });
        changed();
    });
}

// 'installed' already running as an app · 'button' one tap does it · 'iphone' steps in Safari (or any iPhone
// browser with a share menu) · 'inside' opened in another app, where it can't be done · null not here
export function installWay({ agent = navigator.userAgent, touches = navigator.maxTouchPoints, standalone = isStandalone(), hasEvent = Boolean(event) } = {}) {
    if (standalone) return 'installed';
    const isApple = /iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && touches > 1);
    const isAndroid = /Android/.test(agent);
    if (!isApple && !isAndroid) return null;
    if (/Instagram|FBAN|FBAV|WhatsApp|Snapchat|Line\/|; wv\)/.test(agent)) return 'inside';
    if (isApple) return 'iphone';
    return hasEvent ? 'button' : null;
}

function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

// Asked once, once more a week after "Not now", then never
export function shouldAskInstall(state, way, now = Date.now()) {
    if (!way || way === 'installed' || state.done || (state.laters || 0) >= 2) return false;
    return !state.laters || now - state.laterAt >= AGAIN_AFTER;
}

export const isInstallDue = () => shouldAskInstall(read(), installWay());

// We asked and the sheet has closed: unless they did it, that's a "Not now", however it was closed
export function settleInstall() {
    const state = read();
    if (!state.done) write({ laters: (state.laters || 0) + 1, laterAt: Date.now() });
}

// They've seen the steps through: nothing more to ask
export const installDone = () => write({ done: true });

// Opens Android's own box. Resolves to true if they said yes.
export async function openInstallBox() {
    if (!event) return false;
    const box = event;
    event = null; // it only opens once
    box.prompt();
    const { outcome } = await box.userChoice;
    changed();
    return outcome === 'accepted';
}

// iPhones read the manifest when the app is added, so the new look can hand over its own: same app, but it
// opens on the new sign-in page. Android keeps its storage, and changing its manifest would cancel the box.
export function setNewLookManifest() {
    if (installWay() !== 'iphone') return;
    let link = document.querySelector('link[rel="manifest"]');
    if (!link) {
        link = document.createElement('link');
        link.rel = 'manifest';
        document.head.append(link);
    }
    link.href = '/home-screen.webmanifest';
}

export const useInstallWay = () => useSyncExternalStore(subscribe, () => installWay());
