// Which look a student gets, and when they are asked about it (src/look/look.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/look/look.js', import.meta.url), 'utf8');
let copies = 0;

// A fresh copy of the module in a pretend browser. link: the address it was opened with
async function open({ stored = {}, offer = 'true', link = 'https://app.test/dashboard', online = true } = {}) {
    const items = new Map(Object.entries({ auth_token: 'token', ...stored }));
    const sent = [];
    const state = { online };
    globalThis.localStorage = {
        getItem: key => (items.has(key) ? items.get(key) : null),
        setItem: (key, value) => { items.set(key, String(value)); },
        removeItem: key => { items.delete(key); }
    };
    globalThis.window = { location: { href: link }, history: { state: null, replaceState: (_, __, url) => { state.address = url; } } };
    globalThis.fetch = async (url, options) => {
        if (!state.online) throw new TypeError('offline');
        assert.match(url, /\/api\/settings\/look$/);
        sent.push(JSON.parse(options.body).action);
        return { ok: true };
    };
    globalThis.lookEnv = { VITE_NEW_LOOK_OFFER: offer, VITE_API_BASE_URL: 'https://api.test' };
    // hooks need a component; here they just read the value
    const code = source
        .replace(/import \{ useSyncExternalStore \} from 'react';/, 'const useSyncExternalStore = (subscribe, get) => get();')
        .replaceAll('import.meta.env', 'globalThis.lookEnv');
    const look = await import(`data:text/javascript,${encodeURIComponent(`${code}\n// copy ${copies++}`)}`);
    return { ...look, items, sent, state, settle: () => new Promise(done => { setTimeout(done, 0); }) };
}
const student = (look, prompt = null) => ({ look_available: true, look, look_prompt: prompt });

test('everyone starts on the current look', async () => {
    const app = await open();
    assert.equal(app.useLook(), 'old');
    assert.equal(app.useLookPrompt(), null);
});

test('the account decides, and this browser remembers it for the next first frame', async () => {
    const app = await open();
    await app.applySettings(student('new'));
    assert.equal(app.useLook(), 'new');
    assert.equal(app.items.get('look'), 'new');
    assert.equal((await open({ stored: { look: 'new' } })).useLook(), 'new');
});

test('the offer only shows once it is turned on for everyone', async () => {
    const on = await open();
    await on.applySettings(student('old', 'offer'));
    assert.equal(on.useLookPrompt(), 'offer');
    assert.equal(on.useCanSwitch(), true);
    assert.deepEqual(on.sent, ['offered']);

    const off = await open({ offer: 'false' });
    await off.applySettings(student('old', 'offer'));
    assert.equal(off.useLookPrompt(), null);
    assert.equal(off.useCanSwitch(), false);
    assert.deepEqual(off.sent, []);
});

test('friends who came by the private link are still asked what they think', async () => {
    const app = await open({ offer: 'false', stored: { look: 'new' } });
    await app.applySettings(student('new', 'feedback'));
    assert.equal(app.useLookPrompt(), 'feedback');
});

test('the private link switches, saves it at sign-in and leaves the address', async () => {
    const app = await open({ offer: 'false', link: 'https://app.test/dashboard?look=new&x=1' });
    app.readLookLink();
    assert.equal(app.useLook(), 'new');
    assert.equal(app.state.address, '/dashboard?x=1');
    // the account still says old: the link wins, once
    await app.applySettings(student('old', 'offer'));
    assert.equal(app.useLook(), 'new');
    assert.equal(app.useLookPrompt(), null);
    assert.deepEqual(app.sent, ['switch']);
    assert.equal(app.items.has('look_unsent'), false);
});

test('any other value in the link does nothing', async () => {
    const app = await open({ link: 'https://app.test/?look=purple' });
    app.readLookLink();
    assert.equal(app.useLook(), 'old');
    assert.equal(app.state.address, undefined);
});

test('going back asks why; switching again does not', async () => {
    const app = await open({ stored: { look: 'new' } });
    await app.applySettings(student('new'));
    app.setLook('old');
    assert.equal(app.useLookPrompt(), 'back');
    app.answerPrompt();
    assert.equal(app.useLookPrompt(), null);
    app.setLook('new');
    assert.equal(app.useLookPrompt(), null);
    await app.settle();
    assert.deepEqual(app.sent, ['back', 'switch']);
});

test('why they went back is asked only the first time', async () => {
    const app = await open({ stored: { look: 'new' } });
    await app.applySettings(student('new'));
    app.setLook('old');
    assert.equal(app.useLookPrompt(), 'back');
    app.answerPrompt();
    app.setLook('new');
    app.setLook('old');
    assert.equal(app.useLookPrompt(), null);
    // and not on the next visit either
    const later = await open({ stored: Object.fromEntries(app.items) });
    later.setLook('new');
    later.setLook('old');
    assert.equal(later.useLookPrompt(), null);
});

test('a choice made offline is kept and sent next time', async () => {
    const app = await open({ online: false });
    await app.applySettings(student('old'));
    app.setLook('new');
    await app.settle();
    assert.equal(app.items.get('look_unsent'), 'switch');
    app.state.online = true;
    await app.applySettings(student('old', 'offer'));
    assert.equal(app.useLook(), 'new');
    assert.deepEqual(app.sent, ['switch']);
    assert.equal(app.items.has('look_unsent'), false);
});

test('a parent always gets the current look, with nothing asked or saved', async () => {
    const app = await open({ stored: { look: 'new', look_unsent: 'switch' } });
    await app.applySettings({ look_available: false, look: 'new', look_prompt: 'offer' });
    assert.equal(app.useLook(), 'old');
    assert.equal(app.useLookPrompt(), null);
    assert.equal(app.useCanSwitch(), false);
    assert.deepEqual(app.sent, []);
});

test('a backend from before the new look changes nothing', async () => {
    const app = await open({ stored: { look: 'new' } });
    await app.applySettings({ caching_opt_in: true });
    await app.applySettings(null);
    assert.equal(app.useLook(), 'new');
    assert.equal(app.useLookPrompt(), null);
    assert.deepEqual(app.sent, []);
});

test('the home screen app starts on the new look, but never overrides a later choice', async () => {
    const fresh = await open({ link: 'https://app.test/?start=new' });
    fresh.readLookLink();
    assert.equal(fresh.useLook(), 'new');
    assert.equal(fresh.state.address, '/');
    assert.equal(fresh.items.has('look_unsent'), false, 'a starting point is not a choice to save');
    const wentBack = await open({ link: 'https://app.test/?start=new', stored: { look: 'old' } });
    wentBack.readLookLink();
    assert.equal(wentBack.useLook(), 'old');
});
