// The week as a timetable: days across, periods down, breaks where the breaks are. One day is open, wide enough
// for names, times and what's left; the others stay slim. Opening another day moves only the edge between them,
// so the class that was pressed stays under the finger. Colour is for the classes that need attention.
//
// The layout never changes: every day has a slim column, and the days after the open one are pushed aside. A cell is
// as wide as an open one and sits in a window (.cp-clip) that slides over it, while the cell slides the other way to
// stand still. So opening a day only slides things, which the browser does without laying out or painting again.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import LiveFigure from './LiveFigure';
import { attendanceTone, shortAnswer } from '../model/attendance';
import { softHyphens } from '../model/names';
import { DAY_NAMES, clock } from '../model/timetable';
import { bezier } from './bezier';
import { prefersStill } from './prefersStill';

const BREAK = 30; // minutes between two periods that count as a break
const LOW = 42;   // px: a period lower than this has no room for its time
const TURN = 440; // ms, as the transitions in base.css
const DRAWER = [0.32, 0.72, 0, 1];
const drawer = bezier(...DRAWER);

function cutWord(word) {
    if (word.length < 8) return word;
    let k = 6;
    while (k > 4 && /[aeiou]/i.test(word[k - 1])) k--;
    return `${word.slice(0, k)}.`;
}
const cutName = (item) => item.short.split(' ').map(cutWord).join(' ');

// The full name where it fits, then hyphenated, then shortened, then the initials students use anyway.
// Every cell of a course gets the same version, so a course looks the same all week.
function fitNames(cells, classes, versions) {
    const item = (cell) => classes.find(one => one.id === cell.closest('.cp-class').dataset.class);
    const name = (cell) => cell.firstChild;
    let left = new Set(classes.map(one => one.code));
    versions.forEach(version => {
        cells.forEach(cell => { if (left.has(item(cell).code)) name(cell).textContent = version(item(cell)); });
        const big = new Set(cells.filter(cell => cell.scrollHeight > cell.clientHeight + 1 || name(cell).offsetTop < 0 || name(cell).scrollWidth > name(cell).clientWidth + 1).map(cell => item(cell).code));
        left = new Set([...left].filter(code => big.has(code)));
    });
}

// How far each day is open and pushed aside, and where the light behind the open one is
const placesFor = (open, count) => {
    const days = Array.from({ length: count }, (_, d) => d);
    return { open: days.map(d => (d === open ? 1 : 0)), aside: days.map(d => (d > open ? 1 : 0)), light: open };
};
const between = (from, to, share) => {
    const mix = (a, b) => a + (b - a) * share;
    return { open: from.open.map((a, d) => mix(a, to.open[d])), aside: from.aside.map((a, d) => mix(a, to.aside[d])), light: mix(from.light, to.light) };
};

// Slides everything from one set of places to another. Returns the animation the rest keeps time with
function slideDays(node, from, to) {
    const slim = parseFloat(node.style.getPropertyValue('--cp-slim'));
    const spread = parseFloat(node.style.getPropertyValue('--cp-spread'));
    const slide = (part, a, b) => (part && Math.abs(a - b) > 0.01
        ? part.animate([{ transform: `translateX(${a}px)` }, { transform: `translateX(${b}px)` }], { duration: TURN, easing: `cubic-bezier(${DRAWER})` }) : null);
    node.querySelectorAll('[data-col]').forEach(part => {
        const d = Number(part.dataset.col);
        slide(part, from.aside[d] * spread, to.aside[d] * spread);
        if (from.open[d] === to.open[d]) return;
        const clip = part.querySelector('.cp-clip');
        slide(clip, (from.open[d] - 1) * spread, (to.open[d] - 1) * spread);
        slide(clip?.firstChild, (1 - from.open[d]) * spread, (1 - to.open[d]) * spread);
        slide(part.querySelector('.cp-dayword'), from.open[d] * spread / 2, to.open[d] * spread / 2);
    });
    // the ring has its full size at once, so it waits for the cell
    node.querySelectorAll('.cp-ring').forEach(ring => ring.animate([{ opacity: 0 }, { opacity: 0, offset: 0.42 }, { opacity: 1, offset: 0.82 }, { opacity: 1 }], TURN));
    return slide(node.querySelector('.cp-opened'), from.light * slim, to.light * slim);
}

// wide: how many slim days the open one is worth. lit: a course that is pointed at somewhere else.
// bunk: { can(item), toggle(item), day } on a desktop, where every class has its own button. day: { label, isOff, toggle }
function WeekGrid({ week, today, attendance, planned, picked, onPick, onDay, handlers = {}, tall, wide = 3.8, lit = null, bunk = null }) {
    const grid = useRef(null);
    const { days, periods, classes } = week;
    const open = classes.find(item => item.id === picked)?.day ?? 0;

    // a grid row per period, with a thin one where there's a break
    const { rowOf, rows } = useMemo(() => {
        let row = 2;
        const sizes = [];
        const place = periods.map((period, i) => {
            if (i && period.start - periods[i - 1].end >= BREAK) {
                sizes.push('var(--cp-break)');
                row += 1;
            }
            sizes.push('minmax(0, 1fr)');
            row += 1;
            return row - 1;
        });
        return { rowOf: place, rows: sizes.join(' ') };
    }, [periods]);

    // Both versions of every cell are laid out at the width they will have, so words never reflow while a day opens
    useLayoutEffect(() => {
        const node = grid.current;
        if (!node) return undefined;
        let size = '';
        const fit = () => {
            const next = `${node.clientWidth}x${node.clientHeight}`;
            if (next === size || !node.clientWidth) return;
            size = next;
            const room = node.clientWidth - parseFloat(getComputedStyle(node).getPropertyValue('--cp-timewidth') || 37);
            const dots = window.devicePixelRatio || 1; // whole pixels of the screen, so edges and letters stay sharp
            const slim = Math.floor(room / (days.length - 1 + wide) * dots) / dots;
            const full = room - slim * (days.length - 1);
            node.style.setProperty('--cp-slim', `${slim}px`);
            node.style.setProperty('--cp-open', `${full}px`);
            node.style.setProperty('--cp-spread', `${full - slim}px`);
            node.classList.toggle('is-tight', slim < 38); // six days on a phone
            const period = node.querySelector('.cp-time');
            node.classList.toggle('is-low', Boolean(period) && period.offsetHeight < LOW);
            // hyphens only where a line has room for more than a syllable
            const softer = slim > 70 ? [one => softHyphens(one.short)] : [];
            fitNames([...node.querySelectorAll('.cp-cell-slim')], classes, [one => one.short, ...softer, cutName, one => one.initials || `${one.short.slice(0, 4)}.`]);
            fitNames([...node.querySelectorAll('.cp-cell-full')], classes, [one => one.short, cutName, one => one.initials || one.short]);
            // The percentage is one thing that travels between the two versions: how far, from the open one's place
            const middle = (part) => [part.offsetLeft + part.offsetWidth / 2, part.offsetTop + part.offsetHeight / 2];
            node.querySelectorAll('.cp-class').forEach(cell => {
                const [from, to] = cell.querySelectorAll('small');
                if (!to) return;
                const [x, y] = middle(from).map((value, i) => value - middle(to)[i]);
                to.style.setProperty('--dx', `${x}px`);
                to.style.setProperty('--dy', `${y}px`);
            });
        };
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(node);
        return () => observer.disconnect();
    }, [classes, days.length, wide]);

    // Another day opened: from wherever things are, also halfway through the last time
    const turn = useRef({ open, from: null, to: null, clock: null });
    useLayoutEffect(() => {
        const last = turn.current;
        if (last.open === open) return;
        const to = placesFor(open, days.length);
        const share = last.clock?.playState === 'running' ? drawer((last.clock.currentTime || 0) / TURN) : 1;
        const from = last.to && last.to.open.length === days.length ? between(last.from, last.to, share) : placesFor(last.open, days.length);
        turn.current = { open, from, to, clock: prefersStill() || !grid.current ? null : slideDays(grid.current, from, to) };
    }, [open, days.length]);

    const aside = (day) => ({ gridColumn: day + 2, '--aside': day > open ? 1 : 0 });
    const busy = new Set(classes.flatMap(item => Array.from({ length: item.hours }, (_, k) => `${item.day}-${item.period + k}`)));
    const tried = new Set(classes.filter(item => planned.has(item.id)).map(item => item.day));
    const running = periods.findIndex(period => today.mins >= period.start && today.mins < period.end);
    return (
        <div className="cp-week" ref={grid} {...handlers}
            style={{ '--days': days.length, gridTemplateRows: `var(--cp-dayhead) ${rows}`, maxHeight: tall ? undefined : `${periods.length * 86 + 60}px`,
                gridTemplateColumns: `var(--cp-timewidth, 37px) repeat(${days.length}, var(--cp-slim, 1fr)) 1fr` }}>
            <i className="cp-opened" style={{ '--open': open }} />
            {days.map((day, i) => (
                <button type="button" key={day} data-col={i} className={`cp-dayname${today.isToday(i) ? ' is-today' : ''}${i === open ? ' is-open' : ''}${tried.has(i) ? ' is-tried' : ''}`} aria-label={`${DAY_NAMES[day]}${tried.has(i) ? ', has bunks' : ''}`}
                    aria-pressed={i === open} style={{ ...aside(i), gridRow: 1 }} onClick={() => onDay(i)}>
                    <span className="cp-clip"><i /></span>
                    <span className="cp-dayword"><span className="cp-daylit">{day[0] + day.slice(1).toLowerCase()}</span></span>
                </button>
            ))}
            {periods.map((period, p) => <span key={period.start} className="cp-time" style={{ gridColumn: 1, gridRow: rowOf[p] }}>{clock(period.start)}</span>)}
            {days.flatMap((day, d) => periods.map((_, p) => (busy.has(`${d}-${p}`) ? null
                : <i key={`${day}-${p}`} data-col={d} className={`cp-slot${d === open ? ' is-open' : ''}`} style={{ ...aside(d), gridRow: rowOf[p] }}><span className="cp-clip"><i /></span></i>)))}
            {bunk?.day && (
                <button type="button" key={`bunk-${open}`} data-col={open} className="cp-bunk is-day" aria-pressed={bunk.day.isOff} style={{ ...aside(open), gridRow: 1 }} onClick={bunk.day.toggle}>{bunk.day.label}</button>
            )}
            {classes.map(item => {
                const now = attendance[item.code]?.now;
                const tone = !item.course ? 'none' : now ? attendanceTone(now) : 'unknown';
                const off = planned.has(item.id);
                const over = today.isToday(item.day) && item.end <= today.mins;
                const cell = (
                    <button type="button" key={item.id} data-class={item.id} data-day={item.day} data-col={item.day}
                        className={`cp-class is-${tone}${item.day === open ? ' is-open' : ''}${item.hours > 1 ? ' is-long' : ''}${off ? ' is-off' : ''}${over ? ' is-over' : ''}${lit === item.code ? ' is-lit' : ''}`}
                        aria-current={picked === item.id || undefined}
                        aria-label={`${item.name}, ${DAY_NAMES[days[item.day]]} ${clock(item.start)} to ${clock(item.end)}${off ? ', bunked' : over ? ', over' : ''}`}
                        style={{ '--p': item.period, ...aside(item.day), gridRow: `${rowOf[item.period]} / ${rowOf[item.period + item.hours - 1] + 1}` }}
                        onClick={() => onPick(item)}>
                        <span className="cp-clip">
                            <span className="cp-cell">
                                <span className="cp-cell-slim"><b />{now?.started && <small>{now.percent}%</small>}</span>
                                <span className="cp-cell-full">
                                    <b />
                                    <i>{clock(item.start)} to {clock(item.end)}</i>
                                    {item.hours > 1 && now?.started && <em>{shortAnswer(now)}</em>}
                                    {now?.started && <small><LiveFigure value={now.percent} tone={tone} /></small>}
                                </span>
                            </span>
                        </span>
                        {picked === item.id && <i className="cp-ring" />}
                    </button>
                );
                if (!bunk?.can(item)) return cell;
                return (
                    <React.Fragment key={item.id}>
                        {cell}
                        <button type="button" data-col={item.day} tabIndex={picked === item.id ? undefined : -1} aria-pressed={off} aria-label={`${off ? 'Undo bunk of' : 'Bunk'} ${item.name}`}
                            className={`cp-bunk${item.day === open ? ' is-open' : ''}${item.hours > 1 ? ' is-long' : ''}${picked === item.id ? ' is-picked' : ''}`}
                            style={{ ...aside(item.day), gridRow: `${rowOf[item.period]} / ${rowOf[item.period + item.hours - 1] + 1}` }} onClick={() => bunk.toggle(item)}>
                            {off ? 'Undo' : item.hours > 1 ? `Bunk ${item.hours}h` : 'Bunk'}
                        </button>
                    </React.Fragment>
                );
            })}
            {today.day >= 0 && running >= 0 && (
                <i className="cp-nowmark" data-col={today.day} style={{ ...aside(today.day), gridRow: rowOf[running], '--at': (today.mins - periods[running].start) / (periods[running].end - periods[running].start) }} />
            )}
        </div>
    );
}

export default WeekGrid;
