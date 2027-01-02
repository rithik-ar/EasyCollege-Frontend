import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Two animations with one name: the last one wins everywhere, without a word (it once threw the building in About about)
test('every animation of the new look has a name of its own', async () => {
    const files = await Promise.all(['campus/styles/base.css', 'campus/styles/phone.css', 'campus/styles/desktop.css', 'look/LookPrompts.css', 'look/TryLook.css']
        .map(name => readFile(new URL(`../../src/${name}`, import.meta.url), 'utf8')));
    const names = files.flatMap(text => [...text.matchAll(/@keyframes\s+([\w-]+)/g)].map(match => match[1]));
    assert.ok(names.length > 20);
    assert.deepEqual(names.filter((name, i) => names.indexOf(name) !== i), []);
});
