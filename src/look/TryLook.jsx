// The way into the new look from the current home page: a strip under today's classes with their own courses
// standing in it, each as tall as its attendance and in the order they have there, because the strip opens into the real
// campus when it's pressed (enter.js). Only for students, and only while the new look is offered.
import React from 'react';
import { attendanceOf, attendanceTone, urgency } from '../campus/model/attendance';
import { useCanSwitch } from './look';
import { enterNewLook } from './enter';
import './TryLook.css';

const EMPTY = [70, 76, 91, 79, 88, 84, 95, 90].map(percent => ({ percent, tone: 'safe' })); // before the real numbers arrive, or without any
const MOST = 9;
const FLOOR = 8;

function streetOf(attendance) {
    const known = (attendance || []).map(row => attendanceOf(row)).filter(course => course?.started);
    if (known.length < 3) return EMPTY;
    return known.sort((a, b) => urgency(a) - urgency(b)).slice(0, MOST).map(course => ({ percent: course.percent, tone: attendanceTone(course) }));
}
const floorsOf = (percent) => 2 + Math.min(1, Math.max(0, (percent - 60) / 40)) * 3;

function TryLook({ attendance }) {
    const canSwitch = useCanSwitch();
    return (
        <div className={canSwitch ? 'try-look is-here' : 'try-look'} inert={!canSwitch}>
            <div>
                <button type="button" className="try-strip" data-minutes="0" onClick={event => enterNewLook(event.currentTarget)}>
                    <span className="try-words"><b>We made a new look</b><small>Same data, whole new design</small></span>
                    <span className="try-street" data-street="" aria-hidden="true">
                        {streetOf(attendance).map(({ percent, tone }, i) => (
                            <svg key={i} viewBox="0 0 16 50" className={`is-${tone}`} style={{ '--down': `${((5 - floorsOf(percent)) * FLOOR).toFixed(1)}px`, '--i': i }}>
                                <rect data-house="" y="4" width="16" height="50" /><rect className="is-roof" x="-1" y="2" width="18" height="2.5" />
                                {Array.from({ length: 5 }, (_, row) => [3, 9.5].map((x, k) => (
                                    <rect key={`${row}-${k}`} className={(row * 5 + k * 3 + i * 2) % 7 ? 'is-lit' : 'is-dark'} x={x} y={8 + row * FLOOR} width="3.5" height="4.5" />
                                )))}
                            </svg>
                        ))}
                    </span>
                    <span className="try-go">Try it</span>
                </button>
            </div>
        </div>
    );
}

export default TryLook;
