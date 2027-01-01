// When a phone is asked to install the app, and how (src/look/install.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/look/install.js', import.meta.url), 'utf8');
const code = source.replace(/import \{ useSyncExternalStore \} from 'react';/, 'const useSyncExternalStore = (subscribe, get) => get();');
const { installWay, shouldAskInstall } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36';
const way = (agent, more = {}) => installWay({ agent, touches: 5, standalone: false, hasEvent: false, ...more });

test('each phone gets the way that works on it', () => {
    assert.equal(way(IPHONE), 'iphone');
    assert.equal(way(ANDROID, { hasEvent: true }), 'button');
    assert.equal(way(ANDROID), null, 'no install box offered: nothing to promise');
    assert.equal(way(`${IPHONE} Instagram 400.0`), 'inside');
    assert.equal(way(`${ANDROID.replace('Pixel 9', 'Pixel 9; wv')}`), 'inside');
    assert.equal(way('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', { touches: 0 }), null, 'laptops are never asked');
    assert.equal(way('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605'), 'iphone', 'an iPad says it is a Mac');
    assert.equal(way(IPHONE, { standalone: true }), 'installed');
});

test('asked once, once more after a week, then never', () => {
    const day = 24 * 3600 * 1000;
    const now = 100 * day;
    assert.equal(shouldAskInstall({}, 'iphone', now), true);
    assert.equal(shouldAskInstall({ laters: 1, laterAt: now - 6 * day }, 'iphone', now), false);
    assert.equal(shouldAskInstall({ laters: 1, laterAt: now - 7 * day }, 'iphone', now), true);
    assert.equal(shouldAskInstall({ laters: 2, laterAt: now - 90 * day }, 'iphone', now), false);
    assert.equal(shouldAskInstall({ done: true }, 'button', now), false);
    assert.equal(shouldAskInstall({}, 'installed', now), false);
    assert.equal(shouldAskInstall({}, null, now), false);
});
