// Is this answer the shape its page expects? Anything else is treated as a failed request, with a retry,
// instead of breaking the page that tries to read it.
const isRow = (row) => row !== null && typeof row === 'object' && typeof row.course_code === 'string';
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const CHECKS = {
    attendance: data => Array.isArray(data) && data.every(isRow),
    internals: data => Array.isArray(data) && data.every(isRow),
    timetable: data => isObject(data) && isObject(data.schedule) && Object.values(data.schedule).every(Array.isArray),
    cgpa: data => isObject(data) && Array.isArray(data.all_subjects)
};

export const hasShape = (name, data) => CHECKS[name](data);
