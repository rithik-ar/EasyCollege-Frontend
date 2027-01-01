// What a course's internal marks add up to, for any table layout the API returns.
//
// Known layouts are weighted exactly as utils/internalsSimulation.js does (tests compare the two). Any other
// layout can be tried out only when its maxima add up to the total, the same rule the backend uses to
// calculate a missing total; otherwise it is shown as eCampus has it and left alone.

const AVERAGED = ['8^2210', '8^2220'];   // T1, T2 shown out of 30; averaged with the MQs
const SCALED_TESTS = '8^2260';           // T1, T2 shown out of 30, averaged; AP and MPs added
const PLAIN_TOTAL = '8^2080';            // Activity points: a tally, not a mark to aim for
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

const parse = (value) => {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
};

const round2 = (value) => Math.round(value * 100) / 100;

export function marksOf(row) {
    if (!row || !Array.isArray(row.components) || row.components.length === 0) return null;
    const table = row.table_id;
    const averaged = AVERAGED.includes(table);

    const parts = row.components.map(component => {
        let name = component.name.replace(/\s+/g, ' ').trim()
            .replace(/ (I{1,3}|IV|V)$/, (_, roman) => ` ${ROMAN.indexOf(roman) + 1}`);
        let value = parse(component.value);
        let max = component.max;
        let weight = 1;
        const test = /^T ?(\d)$/.exec(name);
        const tutorial = /^AT ?(\d)$/.exec(name);
        if (test) name = `CA ${test[1]}`;
        if (tutorial) name = `Tutorial ${tutorial[1]}`;
        if (averaged && test) {
            // shown converted to 30; students know the paper's mark out of 50
            max = 50;
            weight = 0.3;
            value = value === null ? null : round2(value / 0.6);
        } else if ((averaged && /^MQ/.test(name)) || (table === SCALED_TESTS && test)) {
            weight = 0.5;
        }
        return { name, max, weight, value };
    });

    const sum = parts.reduce((total, part) => total + (part.max || 0) * part.weight, 0);
    const editable = parts.every(part => part.max) && Math.abs(sum - row.total_max) < 0.01;
    return {
        parts,
        outOf: row.total_max,
        convertedTo: row.target_max,
        editable,
        isTally: table === PLAIN_TOTAL,
        shownTotal: parse(row.total)
    };
}

// marks: from marksOf. tries: { [part index]: value } of marks the student is trying out.
export function totalsOf(marks, tries = {}) {
    const values = marks.parts.map((part, i) => tries[i] ?? part.value);
    const due = marks.parts.filter((_, i) => values[i] === null);
    const none = due.length === marks.parts.length;
    const added = marks.parts.reduce((sum, part, i) => sum + (values[i] ?? 0) * part.weight, 0);
    const total = marks.editable ? round2(added) : marks.shownTotal;
    const converts = marks.editable && !marks.isTally && marks.outOf !== marks.convertedTo;
    const stillPossible = due.reduce((sum, part) => sum + (part.max || 0) * part.weight, 0);
    return {
        values,
        due,
        none,
        total,
        converts,
        converted: total === null ? null : Math.round(total * marks.convertedTo / marks.outOf),
        trying: Object.keys(tries).length > 0,
        share: total === null || !marks.outOf ? null : (none ? 0 : total / marks.outOf),
        reach: total === null || !marks.outOf ? null : Math.min(1, (total + stillPossible) / marks.outOf),
        stillPossible
    };
}

// What a course comes to, and what it would with the marks being tried out, as ui/Becomes.jsx shows it.
// isSum: the marks added up, for a course where they are converted
export function resultOf(marks, totals, { isSum = false } = {}) {
    const converts = totals.converts && !isSum;
    const said = (item) => (item.total === null || (item.none && !item.trying) ? '–' : converts ? String(item.converted) : formatMark(item.total));
    const real = said(totalsOf(marks));
    const now = said(totals);
    return { real, now, isOn: real !== now, unit: ` / ${converts ? marks.convertedTo : marks.outOf}` };
}

// The smallest value of one part (in half marks) that lifts the converted mark by one, or null if it can't
export function nextMark(marks, totals, index) {
    if (!totals.converts) return null;
    const part = marks.parts[index];
    const needed = ((totals.converted + 0.5) * marks.outOf / marks.convertedTo - totals.total) / part.weight;
    const value = Math.ceil(((totals.values[index] ?? 0) + needed) * 2 - 1e-6) / 2;
    return value <= part.max ? { index, value, converted: totals.converted + 1 } : null;
}

// The suggestion to show: for the part being looked at, else the one needing the smallest step
export function bestNextMark(marks, totals, index) {
    if (!totals.converts || totals.none || totals.converted < marks.convertedTo * 0.2) return null;
    const here = nextMark(marks, totals, index);
    if (here) return here;
    return marks.parts.map((_, i) => nextMark(marks, totals, i)).filter(Boolean)
        .sort((a, b) => (a.value - (totals.values[a.index] ?? 0)) - (b.value - (totals.values[b.index] ?? 0)))[0] || null;
}

export function marksTone(marks, totals) {
    if (!marks || marks.isTally || !marks.editable || totals.none) return 'none';
    if (marks.parts.some(part => part.value === null)) return 'safe'; // too early to judge
    const share = totals.total / (marks.outOf - totals.stillPossible);
    if (share >= 0.7) return 'safe';
    return share >= 0.55 ? 'last' : 'risk';
}

// The nicest thing that is true about these marks: a second CA that went better than the first, full marks in more than one
// test, else the best course so far. Never that something is low: a mark can't be changed any more, so it would only hurt.
// courses: [{ name, short, initials, marks }]. Returns { big, small } for the heading and for a narrow place, or null while there is nothing to say
export function goodNews(courses) {
    const known = courses.filter(({ marks }) => marks && !marks.isTally && marks.editable)
        .map(course => ({ ...course, totals: totalsOf(course.marks) })).filter(({ totals }) => !totals.none);
    if (!known.length) return null;

    // only courses that have both, or it would compare different courses with each other
    const part = ({ marks }, name) => { const found = marks.parts.find(item => item.name === name); return found?.value === null || !found ? null : found.value / found.max; };
    const both = known.map(course => [part(course, 'CA 1'), part(course, 'CA 2')]).filter(pair => pair.every(share => share !== null));
    const mean = (at) => both.reduce((sum, pair) => sum + pair[at], 0) / both.length;
    if (both.length > 1 && mean(1) > mean(0) + 0.005) return { big: 'CA 2 went better than CA 1', small: 'CA 2 beat CA 1' };

    const full = known.flatMap(course => course.marks.parts).filter(item => item.value !== null && item.value >= item.max).length;
    if (full > 1) return { big: `Full marks in ${full} tests`, small: `${full} full marks` };

    const soFar = ({ marks, totals }) => totals.total / (marks.outOf - totals.stillPossible);
    const best = known.reduce((top, course) => (soFar(course) > soFar(top) ? course : top));
    return { big: `Best in ${best.short}`, small: `Best in ${best.initials}` };
}

export const formatMark = (value) => (value === null || value === undefined ? '–' : String(round2(value)));

// "Tutorial 1" -> "Tut1", so the label can't be read as part of the mark beside it
export const tinyPartName = (name) => name.replace('Tutorial', 'Tut').replace(' / ', '/').replace(/ (\d+)$/, '$1');
