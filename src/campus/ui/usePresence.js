import { useEffect, useState } from 'react';

// Keeps something on the page a moment longer so it can leave instead of vanishing.
// Returns [isHere, isLeaving]; ms is how long the leaving animation in the CSS takes.
export function usePresence(isWanted, ms) {
    const [isHere, setIsHere] = useState(isWanted);
    if (isWanted && !isHere) setIsHere(true);
    useEffect(() => {
        if (isWanted || !isHere) return undefined;
        const timer = setTimeout(() => setIsHere(false), ms);
        return () => clearTimeout(timer);
    }, [isWanted, isHere, ms]);
    return [isWanted || isHere, !isWanted];
}
