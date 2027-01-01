// The width of the widest of these texts, in px. font: as in CSS, "600 28px Outfit"
let g = null;
export function widest(texts, font) {
    g ??= document.createElement('canvas').getContext('2d');
    g.font = font;
    return Math.ceil(Math.max(0, ...texts.map(text => g.measureText(text).width)));
}
