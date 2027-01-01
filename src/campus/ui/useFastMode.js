import { useStudent } from '../data/StudentContext';
import { useOverlay } from './OverlayContext';

// Fast Mode, and what to say after switching it. say: the pill is small, so its new state is named beside it.
// Only ever the state: what Fast Mode does is explained by the tips and the profile. Tapping again changes the
// word in the message already there.
export function useFastMode({ say } = {}) {
    const { fastMode, setFast } = useStudent();
    const { toast } = useOverlay();
    const flip = async () => {
        const on = !fastMode;
        navigator.vibrate?.(on ? 12 : 6); // phones that can: a small click, like a real switch
        const saving = setFast(on);
        if (say) toast(`Fast Mode ${on ? 'on' : 'off'}`, { top: true, brief: true });
        if (await saving === false) toast(`That didn't save. Fast Mode is still ${localStorage.getItem('fastMode') === 'true' ? 'on' : 'off'}.`, { top: say });
    };
    return [fastMode, flip];
}
