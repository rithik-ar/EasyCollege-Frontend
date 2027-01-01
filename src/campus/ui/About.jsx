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
            <rect x="13" y="13" width="50" height="33" rx="2" fill="#0c1526" />
            {[[18, 28, 14], [27, 21, 21], [36, 25, 17], [45, 18, 24], [54, 23, 19]].map(([x, y, height], i) => <rect key={x} className="cp-graph" style={nth(i)} x={x} y={y} width="5" height={height} fill="#a9cbff" />)}
            <path d="M34 46h8v7h-8z" fill="#0c1526" /><rect y="53" width="76" height="13" fill="#15213b" /><rect x="24" y="51" width="28" height="3" fill="#0c1526" />
        </>
    ),
    plant: (
        <>
            <rect width="76" height="66" fill="#2f4a78" />
            <g fill="#3f9b6d">
                <path className="cp-leaf" style={nth(0)} d="M38 46C34 32 26 24 16 22c1 13 8 21 22 24z" />
                <path className="cp-leaf" style={nth(1)} d="M38 46c2-15 10-24 21-27 1 14-6 24-21 27z" />
                <path className="cp-leaf" style={nth(2)} d="M38 46C31 34 32 20 38 10c7 11 7 24 0 36z" fill="#4fb583" />
            </g>
            <path d="M28 45h20l-3 14H31z" fill="#8fa9d8" /><rect y="58" width="76" height="8" fill="#15213b" />
        </>
    ),
    mug: (
        <>
            <rect width="76" height="66" fill="#2a4069" />
            <path className="cp-steam" style={nth(0)} d="M31 28c-4-5 4-7 0-13" /><path className="cp-steam" style={nth(1)} d="M42 28c-4-5 4-7 0-13" />
            <path d="M24 33h26v17a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6z" fill="#e6eeff" />
            <path d="M50 37h5a5 5 0 0 1 0 11h-5" fill="none" stroke="#e6eeff" strokeWidth="3.2" /><rect y="56" width="76" height="10" fill="#15213b" />
        </>
    ),
    blinds: (
        <>
            <rect width="76" height="66" fill="#30497a" />
            <rect x="10" y="40" width="7" height="17" fill="#f0c25a" /><rect x="18" y="36" width="6" height="21" fill="#8fb4f2" />
            <rect x="25" y="42" width="8" height="15" fill="#e6eeff" /><rect x="34" y="38" width="6" height="19" fill="#5f86c9" />
            <circle cx="58" cy="48" r="9" fill="#a9cbff" /><rect y="57" width="76" height="9" fill="#15213b" />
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
                                    <svg className="cp-pane" viewBox="0 0 76 66" aria-hidden="true"><g style={{ '--i': place++ }}>{VIEWS[person.window]}</g></svg>
                                    <i className="cp-sill" />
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
