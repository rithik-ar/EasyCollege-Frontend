// Coming from the current look: runs the opening on the scene's own clock, steps the page there aside with it, and lets
// the words of this look in once the campus stands. All of it follows the scene, so on a slow phone it stays together.
const COVERS = 0.08;   // seconds in which the pressed picture turns into the campus that grows out of it
const WORDS = 0.74;    // how far open it is when the lists and the words start to come in
const PATIENCE = 5000; // ms. If it isn't over by then something went wrong, and nobody should be stuck between two looks

// way: from look/enter.js. onTop: it has reached the edges of the screen; onDone: it's over.
// Returns { step: what to do on every frame, cancel }
export function openFrom(way, { scene, app, canvas, onTop, onDone }) {
    const { picture } = way;
    const done = new Set();
    const once = (name, action) => {
        if (done.has(name)) return;
        done.add(name);
        action();
    };
    scene.openFrom(picture);
    canvas.style.opacity = 0;

    const finish = () => once('finish', () => {
        clearTimeout(rescue);
        scene.opening?.finish();
        canvas.style.opacity = '';
        app.removeAttribute('data-opening');
        once('covered', way.covered);
        once('top', onTop);
        onDone();
    });
    const rescue = setTimeout(finish, PATIENCE);

    const step = () => {
        const { opening } = scene;
        if (!opening) {
            finish();
            return;
        }
        const { y, h } = scene.frame;
        if (!done.has('covered')) canvas.style.opacity = Math.min(1, opening.time / COVERS);
        if (opening.time >= COVERS) once('covered', way.covered);
        way.aside(picture.y - y.x, y.x + h.x - picture.y - picture.h, opening.gone);
        if (opening.part > WORDS) once('words', () => app.removeAttribute('data-opening'));
        if (opening.isNearly) once('top', onTop);
    };
    return { step, cancel: () => clearTimeout(rescue) };
}
