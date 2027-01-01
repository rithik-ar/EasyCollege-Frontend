import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STUDENTS } from '../../dev/students.js';
import { hasShape } from '../../src/campus/data/shape.js';

const NAMES = ['attendance', 'internals', 'timetable', 'cgpa'];

test('every real-shaped answer passes, empty ones included', () => {
    Object.values(STUDENTS).forEach(student => NAMES.forEach(name => assert.equal(hasShape(name, student[name]), true, name)));
    assert.equal(hasShape('attendance', []), true);
    assert.equal(hasShape('timetable', { courses: {}, schedule: {} }), true);
    assert.equal(hasShape('cgpa', { all_subjects: [] }), true);
});

test('errors, nulls and half answers do not', () => {
    const odd = [null, undefined, '', 'down', 5, { error: 'Attendance is currently paused' }, [null], [{}]];
    NAMES.forEach(name => odd.forEach(data => assert.equal(hasShape(name, data), false, `${name} ${JSON.stringify(data)}`)));
});
