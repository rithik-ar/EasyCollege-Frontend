// A spring worked out in advance, so the browser can play the whole movement by itself. Phones stay smooth that way:
// nothing has to be calculated, laid out or painted while it runs, however busy the page is. It can still be turned round
// halfway, because where it is and how fast it goes is known for every moment.

const STEP = 1 / 120; // seconds between two points of the plan; the browser goes straight from one to the next
const DONE = 0.0015;

// spring: { from, speed (a second), to, response (roughly the seconds it takes) }. Critically damped, as Spring in scene/motion.js
export function springAt({ from, speed, to, response }, seconds) {
    const w = 6.283 / response;
    const away = from - to;
    const pull = speed + w * away;
    const fade = Math.exp(-w * seconds);
    return { x: to + (away + pull * seconds) * fade, v: (speed - w * pull * seconds) * fade };
}

// Where it is every 1/120 s, from now until it has arrived. The last one is exactly the end
export function planSpring(spring) {
    const points = [spring.from];
    for (let i = 1; i < 400; i++) {
        const { x, v } = springAt(spring, i * STEP);
        points.push(x);
        if (Math.abs(x - spring.to) < DONE && Math.abs(v) < DONE * 20) break;
    }
    points.push(spring.to);
    return { points, duration: (points.length - 1) * STEP * 1000 };
}
