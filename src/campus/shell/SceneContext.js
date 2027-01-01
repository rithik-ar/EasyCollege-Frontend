import { createContext, useContext, useEffect, useLayoutEffect } from 'react';

export const SceneContext = createContext(null);
export const useScene = () => useContext(SceneContext);

// Tells the campus what to show whenever the view changes
export function useSceneView(view) {
    const { show } = useScene();
    useLayoutEffect(() => { show(view); }, [show, view]);
}

// Lets a list react to the building under the pointer. handler(id or null, whether it's the campus that is pointed at)
export function useSceneHover(handler) {
    const { hovered } = useScene();
    useEffect(() => {
        hovered.add(handler);
        return () => { hovered.delete(handler); };
    }, [hovered, handler]);
}
