import React, { useCallback, useState } from 'react';
import { useScene, useSceneHover } from '../shell/SceneContext';

// The room a page leaves for the campus. onPick(id): a building was pressed. rise: how far roofs may stand
// up beside the heading; the shortest buildings are on its side, so they stay clear of it.
// clear: 'width height' of something that lies in the sky, top left under the heading: roofs there stay below it
// gestures: pointer handlers for a campus that can be dragged (see useCourseWalk)
function Stage({ card, inset, rise, clear, onPick, gestures, className = '', children }) {
    const { at, hover } = useScene();
    const [isOver, setIsOver] = useState(false);
    useSceneHover(useCallback(id => setIsOver(id !== null), []));
    const pickable = onPick ? {
        onClick: (event) => {
            const id = at(event);
            if (id) onPick(id, event);
        },
        onPointerMove: (event) => {
            if (event.pointerType === 'mouse') hover(at(event), true);
            gestures?.onPointerMove(event);
        },
        onPointerLeave: () => hover(null)
    } : {};
    return (
        <div className={`cp-stage ${isOver && onPick ? 'is-over' : ''} ${className}`} data-stage="" data-card={card} data-inset={inset} data-rise={rise} data-clear={clear} {...gestures} {...pickable}>
            {children}
        </div>
    );
}

export default Stage;
