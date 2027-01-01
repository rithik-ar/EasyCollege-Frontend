// A CSS timing curve as a function: how far along (0 to 1) a move is after this share of its time. For moves that
// are worked out in script but have to agree with ones the browser runs.
export function bezier(x1, y1, x2, y2) {
    const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
    return (time) => {
        if (time <= 0) return 0;
        if (time >= 1) return 1;
        let low = 0;
        let high = 1;
        for (let i = 0; i < 24; i++) {
            const mid = (low + high) / 2;
            if (at(x1, x2, mid) < time) low = mid;
            else high = mid;
        }
        return at(y1, y2, (low + high) / 2);
    };
}
