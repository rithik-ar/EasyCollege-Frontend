import { useEffect, useState } from 'react';

let offset = 0;
const listeners = new Set();

export const currentTime = () => new Date(Date.now() + offset);

// Only the demo and the browser checks set the clock; the app always runs on real time
export function setClock(date) {
    offset = date ? date.getTime() - Date.now() : 0;
    listeners.forEach(listener => listener());
}

// The time, refreshed twice a minute and whenever the app comes back to the front
export function useNow() {
    const [now, setNow] = useState(currentTime);
    useEffect(() => {
        const update = () => setNow(currentTime());
        const timer = setInterval(update, 30000);
        listeners.add(update);
        document.addEventListener('visibilitychange', update);
        return () => {
            clearInterval(timer);
            listeners.delete(update);
            document.removeEventListener('visibilitychange', update);
        };
    }, []);
    return now;
}
