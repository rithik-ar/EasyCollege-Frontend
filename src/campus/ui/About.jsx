import React from 'react';
import { Github, Instagram, Linkedin } from 'lucide-react';
import { TEAM } from './team';
import { prefersStill } from './prefersStill';
import RoofCat from './RoofCat';

const NETWORKS = [['instagram', 'Instagram', <Instagram key="i" />], ['github', 'GitHub', <Github key="g" />], ['linkedin', 'LinkedIn', <Linkedin key="l" />]];
const STARS = [[4, 34], [17, 8], [33, 26], [47, 6], [58, 30], [74, 12], [93, 24]]; // % across, pixels down
const nth = (i) => ({ '--n': i });

function Roof({ isStill }) {
    return (
        <div className="cp-roof" aria-hidden="true">
            {STARS.map(([x, y], i) => <span key={x} className="cp-star" style={{ left: `${x}%`, top: y, '--i': i }} />)}
            <span className="is-chimney">{[0, 1, 2].map(i => <span key={i} className="cp-puff" style={{ '--i': i }} />)}</span>
            <RoofCat isStill={isStill} />
        </div>
    );
}

const LAMP = (
    <>
        <rect width="76" height="66" fill="#2c4470" />
        <g className="cp-lamp">
            <path d="M38 0V17" stroke="#0f1a30" strokeWidth="1.6" />
            <path d="M29 26l4-9h10l4 9z" fill="#e6eeff" />
            <path d="M29 26h18l14 40H15z" fill="#f2c46b" opacity=".5" />
        </g>
        <rect y="55" width="76" height="11" fill="#15213b" />
        <rect x="12" y="44" width="22" height="11" rx="1" fill="#0f1a30" /><rect x="14" y="46" width="18" height="7" fill="#a9cbff" />
        <path d="M50 55v-7h9v7z" fill="#5f86c9" />
    </>
);

// From behind, everything grows out of one point on the horizon: the lines, the lamps and the traffic. Who is where
// when is planned in base.css, so the car changes lanes for a reason and never touches anyone
const RearOf = ({ paint, roof }) => (
    <>
        <path d="M23.5 53h5.5v5h-5.5zM47 53h5.5v5H47z" fill="#05080f" />
        <path d="M22 54v-5.2c0-2 1-3 3-3.4l5-.9h16l5 .9c2 .4 3 1.4 3 3.4V54z" fill={paint} />
        <path d="M29 45l2.8-5.6c.4-.8 1-1.1 2-1.1h8.4c1 0 1.6.3 2 1.1L47 45z" fill={roof} /><path d="M31.2 44.4l2.1-4.3h9.4l2.1 4.3z" fill="#0c1526" />
        <path d="M22.5 52.4h31v2.6h-31z" fill="#0a1120" /><path d="M35 49.6h6v2.4h-6z" fill="#dbe8ff" />
        <path className="is-lit" d="M23.4 47h9v2.3h-9zM43.6 47h9v2.3h-9z" fill="#ffb3a8" />
    </>
);
// The one we follow: low and wide at the hips, one light from side to side, and the wing up
const Coupe = () => (
    <>
        <ellipse cx="38" cy="57.7" rx="18.5" ry="1.5" fill="#05080f" />
        <path d="M21.8 50h7.4v6.5a1.5 1.5 0 0 1-1.5 1.5h-4.4a1.5 1.5 0 0 1-1.5-1.5zM46.8 50h7.4v6.5a1.5 1.5 0 0 1-1.5 1.5h-4.4a1.5 1.5 0 0 1-1.5-1.5z" fill="#070b13" />
        <path d="M25.5 44.5c3.6-1 4.3-3 5.6-5 1.3-2.1 3.3-3 6.9-3s5.6.9 6.9 3c1.3 2 2 4 5.6 5z" fill="#3273e0" />
        <path d="M32.2 42.4c.8-1.1 1.2-1.7 1.8-2.3.8-.8 1.9-1.1 4-1.1s3.2.3 4 1.1c.6.6 1 1.2 1.8 2.3z" fill="#22375f" /><path d="M35.5 42.4l2.6-3.4h2l-2.6 3.4z" fill="#3a5487" />
        <path d="M21 50.5c-.3-3 .3-5 2.4-5.9 2.5-1.1 6-1.5 9.1-1.5h11c3.1 0 6.6.4 9.1 1.5 2.1.9 2.7 2.9 2.4 5.9l-.9 4.3H21.9z" fill="#3b82f6" />
        <path d="M21 50.3h34l-.9 4.5H21.9z" fill="#2c67cf" />
        <path d="M22.3 46.3c1-1.1 3.5-1.7 6.7-1.9M53.7 46.3c-1-1.1-3.5-1.7-6.7-1.9" fill="none" stroke="#9cc3ff" strokeWidth=".55" strokeLinecap="round" />
        <path d="M31.5 43.6h13l.9 1.7H30.6z" fill="#173566" /><path d="M32 44.45h12" stroke="#2c67cf" strokeWidth=".35" />
        <path d="M29.6 42.2h1.3v1.7h-1.3zM45.1 42.2h1.3v1.7h-1.3z" fill="#1d4a99" />
        <path d="M25.3 41.9c3.5-.9 21.9-.9 25.4 0l-.3 1.15c-3.7-.7-21.1-.7-24.8 0z" fill="#6ba6ff" />
        <path className="is-lit" d="M21.9 48.1c.2-1.1 1.3-1.5 2.9-1.65 3.7-.35 22.7-.35 26.4 0 1.6.15 2.7.55 2.9 1.65l.05.7c-1.8 0-3.5-.1-4.5-.55-1.7-.75-21.6-.75-23.3 0-1 .45-2.7.55-4.5.55z" fill="#ff7468" /><path d="M29.5 47.3h17l.6 1.3H28.9z" fill="#3b82f6" />
        <path d="M35 51h6v1.9h-6z" fill="#dbe8ff" />
        <path d="M22.7 51.3l1.8.2.3 1.8-1.7-.1zM53.3 51.3l-1.8.2-.3 1.8 1.7-.1z" fill="#0b1322" />
        <path d="M26.3 53.5h23.4l-.8 2h-21.8z" fill="#0a1120" />
        <path d="M28.5 53.8h3.9a.65.65 0 0 1 0 1.3h-3.9a.65.65 0 0 1 0-1.3zM43.6 53.8h3.9a.65.65 0 0 1 0 1.3h-3.9a.65.65 0 0 1 0-1.3z" fill="#c3d0e6" />
    </>
);
const HIGHWAY = (
    <g className="cp-drive">
        <rect width="76" height="66" fill="#14213d" />
        <path d="M0 24v-7h7v4h6v-9h8v8h6v-5h6v9zM43 24V13h7v6h6v-9h9v8h5v-4h6v10z" fill="#22355a" />
        <path d="M16 15h1.6v1.6H16zM29 18h1.6v1.6H29zM46 16h1.6v1.6H46zM59 13h1.6v1.6H59zM59 17h1.6v1.6H59zM71 17h1.6v1.6H71z" fill="#a9cbff" />
        <rect y="24" width="76" height="42" fill="#0f1a30" /><path d="M37 24h2l81 42H-43z" fill="#0a1120" />
        <path d="M37 24L-43 66M39 24l80 42" stroke="#5a719f" strokeWidth="1" />
        {[0, 1, 2, 3, 4, 5].map(i => (
            <g key={i} className="cp-rush" style={nth(i)}>
                <path d="M30.3 34h1.4l-1.8 3.5h-2.1zM45.7 34h-1.4l1.8 3.5h2.1z" fill="#dbe8ff" />
                <path d="M17.5 34V18.5H22M58.5 34V18.5H54" fill="none" stroke="#5a719f" strokeWidth=".8" /><path d="M20.5 18h3.2v1.3h-3.2zM52.3 18h3.2v1.3h-3.2z" fill="#ffe2a8" />
            </g>
        ))}
        {['one', 'two', 'three'].map((which, i) => <g key={which} className={`cp-traffic is-${which}`}><g transform="translate(38 58) scale(.85) translate(-38 -58)"><RearOf paint={i % 2 ? '#55617a' : '#43557c'} roof={i % 2 ? '#444f66' : '#36466a'} /></g></g>)}
        <g className="cp-boost"><g className="cp-weave"><g className="cp-lean">
            <Coupe />
        </g></g></g>
    </g>
);

// The race. The coupe leaves its highway for the horizon, comes past the window beside it, pulls up next to a GT3 RS on the
// track below, and the two go round the building together, driving from window to window on lines that
// only light up where their wheels touch them. Then it goes home. All of it is one plan of
// 20 seconds, in base.css. Here they are from the side. isRs: the black one, with the wing. The body sits on its wheels, so
// it can squat and dive on them
const Wheel = ({ x, rim, hub }) => (
    <g transform={`translate(${x} 49.5)`}>
        <circle r="5.1" fill="#05080f" /><circle r="4" fill="#2a303c" /><circle r="2.9" fill="#3b4352" /><circle className="cp-disc" r="2.9" fill="#ff7a3c" />
        <g className="cp-wheel">{[0, 72, 144, 216, 288].map(turn => <path key={turn} d="M-.3-.6l-.75-3.2h.7l.35 2 .35-2h.7L.3-.6z" transform={`rotate(${turn})`} fill={rim} />)}<circle r="4" fill="none" stroke={rim} strokeWidth=".5" /></g>
        <circle r=".8" fill={hub} />
    </g>
);
const Racer = ({ isRs }) => (
    <g className={isRs ? 'is-rs' : 'is-turbo'}>
        <ellipse cx="37" cy="54.4" rx="30" ry="1.4" fill="#05080f" opacity=".75" />
        <path d="M62 45.6L104 41v14L62 48.4z" fill="url(#cp-gt-beam)" />
        <g className="cp-pitch">
            <path className="cp-flame" d="M9 49.1C5.6 47.3 2.5 49-1.5 50.3c4 1.3 7.3 1.8 10.5.7z" fill="#ff9a3d" /><path className="cp-flame" d="M9 49.5c-2-.8-3.8-.1-5.6.7 1.9.7 3.7.9 5.6.4z" fill="#cfe6ff" />
            <path d="M9.2 48h55v4.6l-1 .9H10.4z" fill="#0a0f19" />
            <path d="M8.9 51.4c-.7-1.8-.8-4.1-.2-5.9.3-1.1.8-2 1.7-2.1 1-.2 2.2 0 3.3-.4 6-2.2 11.3-5.3 20.7-5.4 5.4-.1 8.4 1.9 12.1 5.5 3.6-.6 8-.6 11.2.2 3.4.8 5.5 2.5 6.3 4.7.4 1.2.4 2.4.1 3.5H57.5a5.7 5.7 0 0 0-11.4 0H26.5a5.7 5.7 0 0 0-11.4 0z" fill={isRs ? 'url(#cp-gt-body)' : 'url(#cp-gt-blue)'} />
            <path d="M26.7 38.6c2.3-.6 4.8-1 7.7-1 5.4-.1 8.4 1.9 12.1 5.5l-1.7.1c-3.4-3.2-5.9-4.6-10.4-4.5-2.8 0-5.2.4-7.7.8z" fill="#131a28" />
            <path d="M24.3 42.9c3-2.3 6-3.5 10-3.5 3.9 0 6.1 1 9.2 3.8-6.4.3-13 .2-19.2-.3z" fill="#0d1626" /><path d="M33.1 39.4h1.5l-.9 3.8h-1.5z" fill={isRs ? '#3a4153' : '#3b82f6'} />
            <path d="M37.5 39.7l2.9 3.5h2.1c-1.7-1.7-3.2-2.8-5-3.5z" fill="#f0a87c" opacity=".55" /><path d="M43.3 43.1c.1-.9 1.7-.9 1.9-.1l-.5.8h-1.2z" fill="#131a28" />
            <path d="M10.5 44.3c5-.9 9-1.1 13.5-.7 8 .7 15 .7 22.6.2 4.5-.3 8.5-.2 11.8.7" fill="none" stroke={isRs ? '#ffd9b0' : '#bcd8ff'} strokeWidth=".5" strokeLinecap="round" opacity=".85" />
            <path d="M44.9 46.3l1.5-1.1-.5 5.2-1.3.5z" fill="#131a28" /><path d="M23.3 44.7l3.7-.6c-.3 1-.5 1.8-.6 2.7l-2.1.3z" fill="#0a0f19" />
            <path d="M29 44.2c-.7 2.2-.7 4.5-.1 6.6M42.9 44.1c.5 2 .5 4.5 0 6.7" stroke={isRs ? '#0a0d14' : '#1d4a99'} strokeWidth=".35" fill="none" /><path d="M39.6 45.1h1.9" stroke={isRs ? '#0a0d14' : '#1d4a99'} strokeWidth=".5" strokeLinecap="round" />
            <path d="M27.3 51.3h18l1.3 1.4H26.1zM57.8 51.3h7.3l.5 1.1h-7.2z" fill="#131a28" />
            <ellipse cx="60.1" cy="45.9" rx="2" ry="1.4" transform="rotate(32 60.1 45.9)" fill="#fffbe8" /><path d="M62.2 48.6l2.3.3v1.3l-2-.2z" fill="#131a28" />
            <path className="is-lit" d="M8.6 45.4l4.6-.9v.8l-4.7.9z" fill="#ff5d52" /><path d="M9 47.7l3.6-.3v1.7l-3.3.2z" fill="#131a28" />
            {isRs ? (
                <>
                    <path d="M18.2 43c-2.9-1.3-4-3.5-3.8-7.5l1.6.1c-.1 3.3.9 5.1 4 6.5z" fill="#0a0f19" />
                    <path d="M47.6 43.7l1.5-.1.5 1.1h-1.5zM50 43.6l1.5-.05.5 1.1h-1.5zM52.4 43.6l1.5.05.5 1.1-1.5-.05z" fill="#131a28" />
                    <path d="M6.3 35l11-.5c.6 0 .7 1.1.1 1.2L6.3 37z" fill="#0a0f19" />
                    <path d="M5.5 34.3h6l-.5 4.9-4.5-.6z" fill="#3a4153" /><path d="M6.5 35.4h4l-.1 1H6.6z" fill="#f0cd84" />
                    <path className="cp-drs" d="M4.4 32.6l7.8 1.2v1.3l-8.1-1.3z" fill="#0a0f19" />
                </>
            ) : <path d="M8.4 42.3l8.6-1.5.4 1.1-8.3 1.9zM11.8 42.4h1.3v1.7h-1.3z" fill="#2c67cf" />}
        </g>
        {[20.8, 51.8].map(x => <Wheel key={x} x={x} rim={isRs ? '#e3c17c' : '#dbe4f3'} hub={isRs ? '#e5484d' : '#3b82f6'} />)}
    </g>
);
const PINES = 'M0 41l4-13 4 13zM6 41l3.5-10 3.5 10zM13 41l5-16 5 16zM22 41l3.5-9 3.5 9zM28 41l4.5-14 4.5 14zM34 41l2.5-7 2.5 7z';
const TRACK = (
    <>
        <defs>
            <linearGradient id="cp-gt-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c2a57" /><stop offset=".5" stopColor="#65518a" /><stop offset="1" stopColor="#f0966a" /></linearGradient>
            <linearGradient id="cp-gt-road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a3550" /><stop offset=".45" stopColor="#1a2036" /><stop offset="1" stopColor="#0f1526" /></linearGradient>
            <linearGradient id="cp-gt-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8b93a8" /><stop offset=".22" stopColor="#4a5266" /><stop offset=".5" stopColor="#272c39" /><stop offset=".56" stopColor="#3a4153" /><stop offset="1" stopColor="#0c0f17" /></linearGradient>
            <linearGradient id="cp-gt-blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fc0ff" /><stop offset=".42" stopColor="#3b82f6" /><stop offset=".62" stopColor="#2a67d4" /><stop offset="1" stopColor="#1a3f8c" /></linearGradient>
            <linearGradient id="cp-gt-beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff3c9" stopOpacity=".6" /><stop offset="1" stopColor="#fff3c9" stopOpacity="0" /></linearGradient>
            <radialGradient id="cp-gt-sun"><stop offset="0" stopColor="#ffe2a0" /><stop offset=".3" stopColor="#ffc27a" stopOpacity=".7" /><stop offset="1" stopColor="#ff9f6a" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="76" height="42" fill="url(#cp-gt-sky)" />
        <circle cx="54" cy="29" r="22" fill="url(#cp-gt-sun)" /><circle cx="54" cy="29" r="5.5" fill="#ffe9b8" />
        {/* the castle that gave the ring its name */}
        <path d="M0 36c7-4 12-10 18-12.5V17h1.2v-1.2h1.2V17h1.2v-1.2h1.2V17H24v6.8l1.5.4V21h3.8v4.9C36 29 41 32.5 48 33.5c9 .8 19-2.5 28-1v9H0z" fill="#3b3566" /><path d="M20.4 19h1.2v1.8h-1.2z" fill="#ffd28a" />
        <g className="cp-trees" fill="#1b2346"><path d={PINES} /><path d={PINES} transform="translate(38)" /><path d={PINES} transform="translate(76)" /></g>
        <path d="M0 40h76v2.5H0z" fill="#2c4a4a" />
        <g className="cp-rail"><path d="M0 37.6h100v.9H0zM0 39.1h100v.9H0z" fill="#aab7cf" />{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <path key={i} d={`M${i * 12 + 4} 37.2h1.1v4.6h-1.1z`} fill="#6e7c98" />)}</g>
        <rect y="42.3" width="76" height="24" fill="url(#cp-gt-road)" />
        <g className="cp-kerb"><path d="M0 42.3h92v2.1H0z" fill="#f1ecf4" />{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <path key={i} d={`M${i * 12 + 1} 42.3h6l-1 2.1h-6z`} fill="#e5484d" />)}</g>
        <g className="cp-rival"><g transform="translate(13 -3.6) scale(.9)"><Racer /></g></g>
        <g className="cp-gt">
            <Racer isRs />
        </g>
        <g fill="#cbd3e6">{[0, 1, 2, 3].map(i => <circle key={i} className="cp-smoke" style={nth(i)} cx={17 - i * 2.5} cy="52.5" r={2.6 + i * 0.5} />)}</g>
        <g className="cp-dashes" fill="#8d97b8">{[0, 1, 2, 3, 4].map(i => <path key={i} d={`M${i * 24} 60.5h12l-1.6 2h-12z`} />)}</g>
        <g className="cp-streaks" stroke="#ffe2c4" strokeLinecap="round"><path d="M4 48h9" strokeWidth=".5" /><path d="M62 52h12" strokeWidth=".4" /><path d="M40 57h10" strokeWidth=".5" /></g>
    </>
);
// Behind the monitor upstairs, on the way there and back
const UPSTAIRS = 'translate(9 12.5) scale(.75)';
const Passing = ({ where }) => <g className={`cp-pass ${where}`}><g transform={UPSTAIRS}><Racer /></g></g>;

// What is seen of them outside the windows. Each of these lies over its own window, and its style cuts it off where the car
// goes behind the building. They take over from the cars inside while those stand still, so nobody sees it
const Leap = ({ trip, isRs }) => (
    <div className={`cp-leap ${trip} ${isRs ? 'is-black' : 'is-blue'}`}>
        <div className="cp-fly">
            <svg viewBox="0 0 76 66">
                <g transform={isRs ? undefined : 'translate(13 -3.6) scale(.9)'}>
                    <Racer isRs={isRs} />
                </g>
            </svg>
        </div>
    </div>
);
// The line under its wheels, in the gap between two windows. It is always there; only what it touches is lit
const Line = ({ trip, isRs }) => <div className={`cp-leap is-line ${trip} ${isRs ? 'is-black' : 'is-blue'}`}><div className="cp-fly"><i className="cp-lit" /></div></div>;
// the one from upstairs goes round the corner of the building and down
const DOWN = 'M-73 53.3H92a33 33 0 0 1 33 33V260';
// by window: what goes on outside it
const OUTSIDE = {
    track: ['is-off', 'is-back'].flatMap(trip => [false, true].map(isRs => <Line key={`${trip}${isRs}`} trip={trip} isRs={isRs} />).concat([false, true].map(isRs => <Leap key={`${trip}${isRs}car`} trip={trip} isRs={isRs} />))),
    screen: (
        <div className="cp-leap is-down">
            <svg viewBox="0 0 76 66">
                {['is-glow', 'is-long', 'is-mid', 'is-near'].map(which => <path key={which} className={`cp-rail-down ${which}`} d={DOWN} fill="none" />)}
                <g className="cp-down"><g transform="scale(.75) translate(-36 -54.4)"><Racer /></g></g>
            </svg>
        </div>
    )
};

// What a window looks into. Each has one thing that moves, and team.js says whose is whose.
const VIEWS = {
    // the lamp and the highway take turns, and headlights sweep over the change
    drive: (
        <>
            {LAMP}
            {HIGHWAY}
            <path className="cp-sweep" d="M-46 0h34L-30 66h-34z" fill="#fff3d6" />
        </>
    ),
    screen: (
        <>
            <rect width="76" height="66" fill="#263b63" />
            <Passing where="is-out" /><Passing where="is-home" />
            <rect x="13" y="13" width="50" height="33" rx="2" fill="#0c1526" />
            {[[18, 28, 14], [27, 21, 21], [36, 25, 17], [45, 18, 24], [54, 23, 19]].map(([x, y, height], i) => <rect key={x} className="cp-graph" style={nth(i)} x={x} y={y} width="5" height={height} fill="#a9cbff" />)}
            <path d="M34 46h8v7h-8z" fill="#0c1526" /><rect y="53" width="76" height="13" fill="#15213b" /><rect x="24" y="51" width="28" height="3" fill="#0c1526" />
        </>
    ),
    plant: (
        <>
            <rect width="76" height="66" fill="#2f4a78" />
            <g className="cp-gust" fill="#3f9b6d">
                <path className="cp-leaf" style={nth(0)} d="M38 46C34 32 26 24 16 22c1 13 8 21 22 24z" />
                <path className="cp-leaf" style={nth(1)} d="M38 46c2-15 10-24 21-27 1 14-6 24-21 27z" />
                <path className="cp-leaf" style={nth(2)} d="M38 46C31 34 32 20 38 10c7 11 7 24 0 36z" fill="#4fb583" />
            </g>
            <path d="M28 45h20l-3 14H31z" fill="#8fa9d8" /><rect y="58" width="76" height="8" fill="#15213b" />
        </>
    ),
    track: TRACK,
    blinds: (
        <>
            <rect width="76" height="66" fill="#30497a" />
            <g className="cp-books"><rect x="10" y="40" width="7" height="17" fill="#f0c25a" /><rect x="18" y="36" width="6" height="21" fill="#8fb4f2" /><rect x="25" y="42" width="8" height="15" fill="#e6eeff" /><rect x="34" y="38" width="6" height="19" fill="#5f86c9" /><circle cx="58" cy="48" r="9" fill="#a9cbff" /></g><rect y="57" width="76" height="9" fill="#15213b" />
            <g className="cp-blinds">
                <rect width="76" height="34" fill="#c3d3ee" /><path d="M0 6h76M0 13h76M0 20h76M0 27h76" stroke="#8ea5cc" strokeWidth="1.4" /><rect y="32" width="76" height="3" fill="#8ea5cc" />
            </g>
        </>
    )
};

// Everyone behind the app lives in one building: the people who look after it now above, the ones who built it
// below, carrying them. calm: "Less motion" is on
function About({ calm }) {
    const isStill = calm || prefersStill();
    let place = 0; // they light up one after another
    return (
        <>
            <p>Started as a fun second year project to make college life easy :)</p>
            <div className={isStill ? 'cp-tower is-calm' : 'cp-tower'}>
                {TEAM.map(({ title, people }, floor) => (
                    <section key={title}>
                        {floor === 0 && <Roof isStill={isStill} />}
                        <h3>{title}</h3>
                        <ul>
                            {people.map(person => (
                                <li key={person.name}>
                                    <svg className={`cp-pane is-${person.window}`} viewBox="0 0 76 66" aria-hidden="true"><g style={{ '--i': place++ }}>{VIEWS[person.window]}</g></svg>
                                    <i className="cp-sill" />
                                    {!isStill && OUTSIDE[person.window]}
                                    <b>{person.name}</b>
                                    <span className="cp-doors">
                                        {NETWORKS.map(([key, label, icon]) => (
                                            <a key={key} href={person[key]} target="_blank" rel="noopener noreferrer" aria-label={`${person.name} on ${label}`}>{icon}</a>
                                        ))}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
            </div>
        </>
    );
}

export default About;
