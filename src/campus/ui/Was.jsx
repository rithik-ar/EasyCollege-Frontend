import React from 'react';

// "72 →" in front of a figure or a box that has to stay where it is. It hangs out to the left (or has a place of its own in a
// row of marks), so nothing moves when it shows. walk: its name on the way to another course (phone/walk.js)
function Was({ value, isOn, walk }) {
    return <span className={isOn ? 'cp-was is-on' : 'cp-was'} aria-hidden={!isOn} data-walk={isOn ? walk : undefined}>{value}<i className="cp-to">→</i></span>;
}

export default Was;
