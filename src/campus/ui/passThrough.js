// Two sides that trade places through the switch between them: what stood on either side goes into it, and what comes out
// on the other side is what it has become. toSwitch: 1 for a part left of the switch, -1 for one right of it.
import { prefersStill } from './prefersStill';

const FAR = 30;      // px towards the switch and back out of it
const OUT = 300;     // ms
const WAIT = 250;    // the old words are gone before the new ones show, so two are never read on top of each other
const IN = 550;      // WAIT + IN is what the switch itself takes to turn round (.cp-turn svg in base.css)

// A copy that stands exactly where the part stands. It goes next to it, not at the end of the page, so every style still fits
function copyOf(node) {
    const copy = node.cloneNode(true);
    const host = node.offsetParent;
    const at = host.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    copy.removeAttribute('id');
    copy.inert = true;
    copy.classList.add('is-ghost');
    copy.querySelectorAll('.cp-figure b + b').forEach(old => old.remove()); // from a figure that was still turning over
    Object.assign(copy.style, {
        position: 'absolute', gridArea: 'auto', margin: 0, width: `${box.width}px`, height: `${box.height}px`,
        left: `${box.left - at.left - host.clientLeft}px`, top: `${box.top - at.top - host.clientTop}px`
    });
    return copy;
}

// parts: [{ node, toSwitch }]. change: puts the new words in, at once (flushSync)
export function passThrough(parts, change) {
    if (prefersStill()) {
        change();
        return;
    }
    // pressed again before anything has come out: only the rest of that wait is left
    const running = parts[0].node.getAnimations()[0];
    const rest = running ? running.effect.getTiming().delay - running.currentTime : 0;
    const delay = rest > 0 ? rest : WAIT;
    // pressed again halfway: whatever is there leaves from where it is, as faint as it is
    parts.forEach(({ node, toSwitch }) => {
        const { opacity } = getComputedStyle(node);
        const old = copyOf(node);
        node.parentNode.append(old);
        old.animate([{ opacity }, { opacity: 0 }], { duration: WAIT, easing: 'cubic-bezier(.4, 0, .8, .8)', fill: 'forwards' });
        old.animate([{ transform: 'none' }, { transform: `translateX(${FAR * toSwitch}px)` }], { duration: OUT, easing: 'cubic-bezier(.45, .05, .75, .5)', fill: 'forwards' }).onfinish = () => old.remove();
    });
    change();
    parts.forEach(({ node, toSwitch }) => {
        node.getAnimations().forEach(animation => animation.cancel());
        node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: IN * 0.65, delay, easing: 'ease-out', fill: 'backwards' });
        node.animate([{ transform: `translateX(${FAR * toSwitch}px)` }, { transform: 'none' }], { duration: IN, delay, easing: 'cubic-bezier(.2, .8, .25, 1)', fill: 'backwards' });
    });
}
