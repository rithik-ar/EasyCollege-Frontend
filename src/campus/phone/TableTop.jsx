import React, { useEffect, useRef } from 'react';
import { useScene } from '../shell/SceneContext';

// The names and the rows of figures under the campus, in the page itself. While the list scrolls they slide up, stay under the
// heading, and press the campus flat on their way; its light spreads over their edge.
//
// All of it is moved by the browser along with the list (phone.css), and nothing is drawn meanwhile: iPhones scroll on a clock of
// their own, twice as fast as they let a page draw, and a campus that followed by drawing lagged and shook. The scene draws the
// parts (Scene.js, "layers"), in here or on its own canvas, never both.

// Goes before the list and lies behind it. layers: a ref to an object that both share
export function PressedCampus({ layers }) {
    const keep = (name) => (node) => { if (node) layers.current[name] = node; };
    return (
        <div className="cp-pressed" aria-hidden="true">
            <canvas className="cp-stand" ref={keep('stand')} /><canvas className="cp-sign" ref={keep('sign')} /><canvas className="cp-glow" ref={keep('glow')} />
        </div>
    );
}

// onPick(id): a course was pressed
function TableTop({ layers, onPick }) {
    const canvas = useRef(null);
    const { carryTable, atTable } = useScene();
    useEffect(() => carryTable(canvas.current, layers.current), [carryTable, layers]);
    return (
        <div className="cp-tabletop" aria-hidden="true" onClick={event => {
            const id = atTable(event);
            if (id) onPick(id);
        }}>
            <canvas ref={canvas} /><canvas className="cp-shine" ref={node => { if (node) layers.current.shine = node; }} />
        </div>
    );
}

export default TableTop;
