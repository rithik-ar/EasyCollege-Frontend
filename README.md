# EasyCollege Frontend

EasyCollege gives PSG Tech students and parents a friendlier view of their eCampus data. This repository is the web app: a React single-page app built with Vite.

What it shows:

- **Attendance**, course by course, with how many classes you can skip or need to attend, and a simulator for "what if I skip or attend the next few classes".
- **GPA and CGPA**, with a semester-by-semester trend and the option to leave courses out to see the effect.
- **Internal (CA) marks**, with converted totals and, for supported layouts, what you need in the next test.
- **Today's timetable** on the dashboard, with each remaining class marked as safe to skip or not.

The app has **two looks**: the current one, and a new one where each course is a building on a campus. See [The new look](#the-new-look).

The data comes from EasyCollege's API, which signs in to eCampus on the user's behalf. The API is a separate service and is not part of this repository; this app only calls it and renders what it returns, plus a few calculations that run in the browser.

## Getting started

You need Node.js 22 (what CI uses; Vite 7 requires 20.19+ or 22.12+) and a running EasyCollege API to point the app at.

```bash
npm install
cp .env.example .env      # then set VITE_API_BASE_URL
npm run dev               # http://localhost:5173
```

## Configuration

Settings come from `.env` (git-ignored; start from [.env.example](.env.example)).

| Variable | Required | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Origin of the EasyCollege API, without a trailing slash, e.g. `http://localhost:5050` |
| `VITE_GA_MEASUREMENT_ID` | No | Google Analytics 4 ID. Analytics only starts when it is set. |
| `VITE_NEW_LOOK_OFFER` | No | `true` offers the new look to every student. Anything else leaves it reachable only at `/?look=new`. |

Vite builds `VITE_` variables into the JavaScript bundle, so they are visible to anyone using the app and a change needs a rebuild. Only put public values in them.

## Scripts

```bash
npm run dev        # dev server with hot reload (http://localhost:5173)
npm run build      # production build → dist/
npm run preview    # serve dist/ locally
npm run lint       # ESLint
npm test           # unit tests (node:test, no extra dependencies)
node dev/server.js # a stand-in API on http://localhost:5050 with made-up students
```

The stand-in API needs no eCampus account. Sign in with any roll number from `dev/students.js` and any password except `wrong`.

## Technology

| Purpose | Library |
|---|---|
| UI | React 19 (plain JavaScript `.jsx`, no TypeScript) |
| Build and dev server | Vite 7 with `@vitejs/plugin-react-swc` |
| Routing | react-router-dom 7 (`BrowserRouter`) |
| Animation and icons | framer-motion, lucide-react |
| Charts | chart.js with react-chartjs-2 (CGPA page) |
| Analytics | react-ga4 |
| Installable app (PWA) | vite-plugin-pwa |
| Linting | ESLint 9 flat config ([eslint.config.js](eslint.config.js)) |

Styling is plain CSS: global styles in `src/index.css`, plus a `.css` file next to most pages and components.

## Project structure

```
├── index.html                 Mounts #root and loads src/main.jsx
├── vite.config.js             React plugin and PWA manifest
├── eslint.config.js
├── .env.example               Configuration template
├── public/                    App icon in every size, and the new look's home screen manifest
├── tests/                     Unit tests (npm test)
├── dev/                       Stand-in API with made-up students, for development
├── test.js                    Prints two example attendance-predictor results
└── src/
    ├── main.jsx               React root
    ├── App.jsx                Picks the look; the current look's route table
    ├── look/                  Which look a student sees, the offer, the feedback question
    ├── campus/                The new look (loaded only when used)
    ├── index.css              Global styles
    ├── components/            Navbar, PrivateRoute, Modal, analytics tracker
    ├── utils/
    │   ├── attendanceSimulation.js   Attendance predictor (pure functions)
    │   ├── internalsSimulation.js    Internals column mapping, totals and CA2 target (pure functions)
    │   └── session.js                Signing the user out when their session stops working
    └── pages/                 One component per route
```

## Routes

| Path | Page | Needs sign-in |
|---|---|---|
| `/` | Login (goes straight to `/dashboard` when already signed in) | No |
| `/dashboard` | Dashboard | Yes |
| `/attendance` | Attendance | Yes |
| `/gpa` | GPA | Yes |
| `/cgpa` | CGPA | Yes |
| `/internals` | Internals | Yes |
| `/feedback` | Redirects to the external feedback form | Yes |
| `/about` | About | No |
| anything else | Not found | No |

Pages that need sign-in are wrapped in `PrivateRoute`, which sends visitors without a session to `/`.

The new look uses the same paths, plus `/timetable` and `/profile`. In the current look those two redirect to `/dashboard`.

## The new look

`src/App.jsx` shows either the pages below or `src/campus/CampusApp.jsx`, which is a separate chunk, so students on the current look don't wait for it. It is fetched in the background once a student may switch. If it fails to load or breaks, `src/look/LookBoundary.jsx` offers the current look instead.

| Folder in `src/campus/` | What it holds |
|---|---|
| `scene/` | The campus itself, drawn on one canvas. It knows nothing about React or attendance: it takes a plain "view" object (buildings, heights, labels, camera shot) and moves there on springs. |
| `model/` | Pure functions from API data to what is shown. The rules come from `src/utils/`, never from here. |
| `data/` | One provider that loads every endpoint, keeps the answers in memory, holds what is being tried out on the open page, and signs out on a `401`. |
| `shell/` | The frame around the pages: sign-in, controls, tips, and `SceneHost`, which lines the canvas up with the page. |
| `phone/`, `desktop/` | One component per page for each layout. Desktop starts at 1000px wide and 520px tall. |
| `ui/` | Parts both layouts share. `LiveFigure` is any number that changes, `Becomes` writes what a what-if makes of one (72 → 74%). |
| `styles/` | `base.css`, `phone.css`, `desktop.css`. All classes start with `cp-`. |

How the canvas and the page stay lined up: a page marks where its heading ends with `data-head` and the room it leaves for the campus with `data-stage` (`src/campus/ui/Stage.jsx`). `SceneHost` measures both and gives the scene that space.

On a desktop every page is the campus over what it's about. The scene draws what can be pointed at: `hit` finds the building or hill under the pointer (`hill-0` for the first semester), `placeOf` says where it stands, and `desktop/Peek.jsx` opens a small card there. In Marks, `view.open` names the building that shows its marks where it stands (`bandsOf`, `drawParts`); `view.marked` is the one the page is about. `desktop/Swap.jsx` lets the old contents fade while the new ones arrive.

The hills are `Range` in `scene/hills.js`, with the GPA and the CGPA drawn through them as two lines (`drawRuns`): `semesters` is `null` in the view until the results are in, and a change of GPA or of the semesters moves them smoothly. `planHills` decides, for where the camera is going, how a GPA becomes a height (high enough for every dot and figure to clear the campus in front) and on which side of its dot a figure is written; `Range` eases towards that plan, so nothing jumps when it changes. The lines start over each time the page opens (`run`, in seconds): `glide` is their pace, and `whenAt` is the same the other way round, so a dot knows when they reach it. A line ends exactly at its tip, between two of its points (`stroke`), or it hops where it slows down. The height of the whole range on a page (`hillHeight`) is worked out for where the camera is going, and a spring takes them there; worked out on the way, it would jump where one page's rule takes over from another's.

The home page needs all four answers, so opening the app loads the timetable and attendance first, then marks and CGPA.

Motion in the scene and the sheets runs on `Beat` (`scene/motion.js`), not on raw frame times: Safari rounds those to whole milliseconds, which makes steady movement wobble. After about three seconds without a change the scene drops to 30 frames a second, because only clouds and reflections still drift. The phone's profile (`phone/Room.jsx`) is a layer with a small canvas of its own over the page it was opened from. It is built once, a moment after the page has settled, and waits inside the letter, so a tap only has to open it. The opening is worked out in advance (`ui/planned.js`) and played by the browser: a round window scales up and the room inside it scales the other way, so it stands still. Sheets and dialogs (`ui/useSheet.js`) move the same way, and only follow the finger directly while it holds them. Don't use `clip-path` there or move it from JavaScript frame by frame: phones can't keep up with a mask as large as the screen, although a computer shows nothing wrong. The campus isn't drawn while the room or a tall sheet covers it (`cover` in `SceneContext`). While a sheet is open nothing behind it can be reached, which `Shell.jsx` says in one place (`isBehind`): the room lies over every page all the time, so if it were ever left reachable it would swallow every tap. The room starts smaller than the screen, so its canvas is larger than the screen (`beyond` in `drawProfile`).

The phone's own bars carry on the page (`scene/edge.js`, which explains each browser's rules). Chrome on Android reads a `theme-color` tag for the top, and the page asks to be drawn behind the gesture bar and to shrink for the keyboard. iPhone Safari samples thin fixed strips along the edges, one in the sky's top colour and one along the bottom (black, or a sheet's colour while one is open), and it keeps the last colour it saw, so both have to be there all the time. Check iPhone changes in the simulator, because no other browser shows them. Chrome on iPhones, and on Android in the dark theme, paints its bars in a colour of its own: `barColours` knows which, and `ui/Bars.jsx` lets the page start and end in it.

A figure that changes shows its true value at once and turns over as one piece (`scene/labels.js` on the canvas, `ui/LiveFigure.jsx` in the page). It never counts through numbers in between, and it only changes, without turning, while a + is held. Where one switch changes many figures (the grading), `LiveFigure`'s `after` lets them turn softly, one after the other. Two sides that trade places through a switch between them (⇄ in the estimate) use `ui/passThrough.js`: copies of the old words go into the switch, then the new ones come out of it, and nothing else moves.

Rows that open (`.cp-drawer`) go through `useFolds`: the list is laid out once, for the end, and everything slides there from where it was. Don't animate their height, that lays the whole list out again for every frame.

A line that isn't always there (`FoldingLine` in `ui/PageState.jsx`) opens a gap for itself instead of pushing the page down in one frame. Direct children of `.cp-body` fade while a page refreshes, and that rule sets `transition`: anything there that moves in another way has to name both, as `.cp-fold` does in `base.css`.

In a what-if, only what was pressed is lit, and a result is written as old → new. `ui/Becomes.jsx` does that where the line has room: the real figure keeps its place and the new one comes out of it, while `ui/Glide.jsx` lets the words beside it slide. Where the new figure must not move (a table column, a mark's box), `ui/Was.jsx` hangs the old one in front of it. Under the buildings, `tried` in the view lights the course's name (`drawTried` in `scene/labels.js`). The colour is `--cp-try` with its edge and text, in `base.css`. The canvas reads it from there (`SceneHost`), so changing it there changes it everywhere.

A what-if belongs to the page it was tried on. `StudentProvider.jsx` clears it while rendering the next page, so that page never shows any of it, and `Shell.jsx` gives a page that fades out the figures it had. Home can open the timetable at certain classes: it passes their ids along as navigation state, and `ui/usePointOut.js` scrolls to them and lights them up once.

The week (`ui/WeekGrid.jsx`) lays out both versions of every cell, slim and open, at their final widths, so words never reflow while a day opens. The layout itself never changes either: opening a day only slides layers (transforms, started by `slideDays`), so it stays smooth on a busy phone. Don't animate widths or grid columns there. `phone/fold.js` moves a day's classes between the list and the week.

When a request fails, `ui/PageState.jsx` says what happened and offers a retry. The API answers 404 both when eCampus is struggling and when it has nothing to list yet, so for that answer the page mentions both.

`src/look/install.js` decides whether and how a phone is offered the installed app. On iPhones the new look swaps in `public/home-screen.webmanifest`, whose address (`/?start=new`) opens the installed app on the new sign-in page.

`src/look/TryLook.jsx` is the strip under today's classes on the current home page that leads to the new look, with the student's own courses drawn in it. It shows to whoever may switch (`useCanSwitch`).

Going in is one movement. `src/look/enter.js` measures the small campus that was pressed (its buildings carry `data-house`), and `App.jsx` keeps the current page on screen while the new look mounts over it. `scene/opening.js` then takes the scene from that picture to its real place: one progress carries the frame, the ground and every building. `shell/entrance.js` runs it on the scene's clock, moves the current page aside with it and lets the words in; until then `data-opening` holds every CSS animation at its start. Nothing else happens meanwhile: new data waits for `whenArrived()`. `src/look/handover.js` passes on what the current home page has loaded or is still loading, in memory only.

Don't clip the canvas to a round shape: iPhones then draw everything through a mask, three times slower. `Scene.js` clips straight and takes the corners off afterwards (`cutCorners`).

`phone/walk.js` moves an open course to the next one. The old page lies over the new one for a moment, invisible except for the words that leave. Words are matched by `data-walk`, rows by `data-walk-row`.

The grading regulation is saved the way Fast Mode is: every figure is worked out in the browser, so `setRegulation` changes the page first and saves behind it, one request at a time. The last tap wins, and it goes back if saving fails.

A mark is changed the same way in both layouts: `ui/useMark.js` holds what −, + and typing do, `ui/MarkEditor.jsx` (phone) and `desktop/MarkBoxes.jsx` only lay it out.

Home on a phone never scrolls. `phone/HomePage.jsx` measures itself and steps through `FITS` (fewer classes, then tighter spacing) until it fits. The page behind (`html.cp-on`) can't scroll either while the new look is up.

After logging out nobody's data is there, but the campus stays: `syncBuildings` in the scene turns the standing buildings into nameless ones of the same height, and `shell/Shell.jsx` holds the page's view, with the lights out, until the sign-in page takes over.

`src/look/look.js` holds the choice. It is saved to the account when the API supports it and copied to this browser so the first frame is right. If the API doesn't, the browser copy is all there is and no one is asked anything.

## Pages

These are the current look's pages.

| Page | API endpoint | What it does |
|---|---|---|
| **Login** | `POST /api/login` | Student or Parent sign-in with eCampus credentials. Uppercases the roll number, stores the session, then opens the dashboard. |
| **Dashboard** | `/api/timetable` and `/api/attendance`, in parallel | Greeting and today's remaining classes. Back-to-back periods of the same course are grouped, and each group is marked as safe to skip or not from the attendance results. Cards link to the other pages. |
| **Attendance** | `/api/attendance` | Per-course table, colour-coded (75% and above is good, 65% and above is borderline, lower is low). The **simulator** adds hypothetical attended, skipped or exempted classes and recomputes the result in the browser with the same 75% / 65% rules as the API (`src/utils/attendanceSimulation.js`). Percentages are rounded up, as eCampus shows them. An exempted class counts towards total and absent hours and towards the "with exemption" percentage, not the physical one. Courses whose data predates the exemption fields show "Reload to predict" instead of controls. The Med Bunks search stops at 70. Simulator inputs stay in the page; they are never stored or sent anywhere. |
| **GPA** | `/api/gpa` | Latest-semester courses. Leave courses out to recalculate the GPA locally. Shows an explanation the first time. |
| **CGPA** | `/api/cgpa` | Totals, a per-semester SGPA and CGPA table, a course list with exclusions, and a trend chart. Shows an explanation the first time. The **semester estimator** lets a student pick expected grades for the courses they're studying and shows that semester's GPA and the resulting CGPA (`src/utils/cgpaEstimate.js`). It also takes a **target CGPA** and shows the semester GPA needed to reach it, or that it's out of reach, or already safe with any pass grade. A ⇄ button flips that row the other way: type a semester GPA and see the CGPA it gives. Grade points depend on the student's grading regulation (`src/utils/grading.js`). Picks stay in the page; they are never stored or sent anywhere. |
| **Internals** | `/api/internals` | CA marks per course: the Total against its real maximum, the converted mark, and a breakdown. The calculations are in `src/utils/internalsSimulation.js`. Table layouts differ by programme: layouts verified against real data (`SIMULATOR_TABLE_IDS`) get the simulator and the "needed in CA2 for one more mark" figure; other layouts show the component breakdown from the API. For the `8^2260` layout, T1 and T2 are shown and entered as percentages. |
| **About**, **Not found** | none | Static pages |

The **Navbar** also handles:

- **Fast Mode:** a toggle (`POST /api/settings/opt-in`) that lets the API serve recent results from its cache instead of signing in to eCampus every time, which is much faster. It reads the account's real setting from `POST /api/settings` when the app loads, so every device shows the same state.
- **Feedback:** a form that sends `POST /api/submit-feedback`.
- **Logout:** clears the session from the browser.

## Talking to the API

- **Base URL:** `import.meta.env.VITE_API_BASE_URL`. There is no shared API client; each page builds its own `fetch` call. Some files fall back to `http://localhost:5050` or the page's own origin when the variable is missing, so always set it.
- **Requests:** data requests are `POST` with the JSON body `{ auth_token, force_refresh }`. The refresh button on a data page sends `force_refresh: true` to skip the Fast Mode cache. Skeletons appear only on the first load: during a refresh the data stays on screen but greyed out (`.refresh-haze`, driven by `aria-busy`), the refresh icon spins (`src/components/RefreshIcon.jsx`), and values update as the haze clears. If a refresh fails, the last data stays and a short message appears in place of the cache note.
- **Errors:** the page shows the response's `error` message, keeping any data it already had on screen.
- **Signing in again:** a `401` from a data request means the session no longer works, most often because the password was changed on eCampus. The page calls `signInAgain()` from `src/utils/session.js`, which clears the session (the same keys as Logout) and opens the sign-in page with the message. Pages never retry these requests: each retry would be another failed eCampus sign-in, and eCampus locks an account after five in a day.

## Browser storage

There is no global state library, and the current look uses no React context. The session lives in `localStorage`.

| Key | Set by | Cleared by | Holds |
|---|---|---|---|
| `user` | Login | Logout, sign-in again | Display name from eCampus (JSON string) |
| `auth_token` | Login | Logout, sign-in again | Session token sent with every data request |
| `fastMode` | Navbar | Logout, sign-in again | Last known Fast Mode state, shown until the account's setting arrives |
| `gpa_modal_shown`, `cgpa_modal_shown` | GPA, CGPA | Never | Show each explanation only once |
| `look` | The look switch | Never | `old` or `new`: the look this browser used last, also used on the sign-in page |
| `look_unsent` | The look switch | Once saved to the account | A choice the API hasn't received yet |
| `campus_tips` | New look | Never | The three tips have been seen |
| `install_ask` | New look | Never | Whether installing was offered, how often "Not now" was the answer, and when |
| `campus_calm` | New look | Never | "Less motion" is on |

Marks, attendance and grades are never written to browser storage.

Logout also removes the old keys `credentials` and `login_type`, which nothing sets any more.

## Testing

`npm test` runs `tests/**/*.test.js` with Node's built-in `node:test`:

- **Attendance predictor** (`src/utils/attendanceSimulation.js`, the same functions the page uses), checked against hand-worked expected results in `../test_data/attendance_cases.json`.
- **Internals calculations** (`src/utils/internalsSimulation.js`), checked against real eCampus rows: totals match eCampus's own, CA2 targets reach the next mark, and the simulator is offered only for verified layouts.

- **The new look** (`tests/campus/`): the figures behind every page match the shared rules, and unexpected API answers are caught.
- **The look switch** (`tests/look.test.js`): who is offered it, the private link, and choices made offline.
- **Installing** (`tests/install.test.js`): which way works on which phone, and when it's asked.

There are no component or browser tests. `node test.js` prints two example predictor results.

## Deployment

The app is a standard Vite build: `npm run build` writes static files to `dist/`. It is deployed on Vercel, with `VITE_API_BASE_URL` pointing at the production API.

When deploying:

- Set `VITE_API_BASE_URL` (and `VITE_GA_MEASUREMENT_ID` if you use analytics) in the host's environment variables **before** building.
- The app uses `BrowserRouter`, so the host must serve `index.html` for unknown paths. Reload a page such as `/attendance` on the deployed site; if it returns 404, add a rewrite to `index.html`.
- `vite.config.js` holds the PWA manifest (name, theme colours, icon). The service worker updates itself (`registerType: 'autoUpdate'`) and also runs during `npm run dev`, which generates the ignored `dev-dist/` folder.

## Unused and incomplete functionality

| Item | Status | Notes |
|---|---|---|
| `src/components/FeedbackWidget.jsx` | Unused | Nothing imports it; the Navbar has its own feedback form. |
| `src/App.css` | Unused | Never imported. |
| `src/assets/react.svg` | Unused | Vite template leftover. |
| `public/vite.svg` | Unused | The template's icon. The app icon is `icon.svg` and the sizes made from it. |
| `localStorage` keys `credentials`, `login_type` | Legacy | Only removed at logout; never set. |
| `test.js` | Standalone script | Not run by any npm script; `npm test` is the real check. |
| `dev-dist/` | Generated | Output of the PWA dev mode, ignored by git and ESLint. |
