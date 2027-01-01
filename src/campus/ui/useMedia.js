import { useCallback, useSyncExternalStore } from 'react';

export function useMedia(query) {
    const subscribe = useCallback(notify => {
        const media = window.matchMedia(query);
        media.addEventListener('change', notify);
        return () => media.removeEventListener('change', notify);
    }, [query]);
    return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
