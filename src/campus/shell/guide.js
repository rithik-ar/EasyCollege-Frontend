// The guide. On a phone: four short tips on the real home page, then one on each other page the first time it's opened,
// about the thing people miss there. On a desktop: three on the home page.

export const CAMPUS = '[data-stage]';
const DESKTOP = [
    { at: CAMPUS, text: 'Each building is one of your courses. The taller it is, the better your attendance.' },
    { at: '[data-tip=fast]', text: 'Fast Mode keeps a copy of your results so pages open faster. Your profile is right next to it.' },
    { at: '[data-tip=profile]', text: "Don't like the new look? You can switch back any time from your profile." }
];
// hasOldLook: the button for it stands on the home page. If not, the way back is in the profile
const homeTips = (hasOldLook) => [
    { at: CAMPUS, text: 'Each building is one of your courses. Taller means better attendance, and red ones need you in class.' },
    { at: '[data-tip=fast]', text: 'Fast Mode keeps a copy of your results so pages open faster. We recommend keeping it on.' },
    { at: '[data-tip=profile]', text: hasOldLook ? 'Your profile is here: grading, contact us, logging out and the rest.' : 'Your profile is here: grading, contact us, logging out and the way back to the old look.' },
    ...(hasOldLook ? [{ at: '[data-tip=look]', text: 'Want the old look back? One tap, any time.' }] : [])
];
const PAGES = {
    timetable: [{ at: '.cp-row .cp-button:not(:disabled)', text: 'Press Bunk to see what skipping a class does to your attendance. Nothing gets saved.' }],
    attendance: [{ at: '.cp-counters', text: 'Press + to see where you land if you attend or bunk the next few.' }],
    marks: [{ at: '.cp-marklist li', text: "Open a course and fill in marks you don't have yet, to see your total." }],
    cgpa: [{ at: '.cp-estimate', text: 'Pick the grades you expect and see what your CGPA becomes.' }]
};
export const hasTipsFor = (page, desktop) => page === 'home' || (!desktop && page in PAGES);
export const tipsFor = (page, desktop, hasOldLook) => (page !== 'home' ? PAGES[page] : desktop ? DESKTOP : homeTips(hasOldLook));

// ---- what was seen ----

// Which parts of the guide were seen in this browser. On a phone: 'home' and one for each other page. A desktop still has
// its three tips, kept where they always were
const KEY = 'campus_guide';
const KEY_DESKTOP = 'campus_tips';

const read = () => (localStorage.getItem(KEY) || '').split(' ').filter(Boolean);

export const tipsSeen = (page, desktop) => (desktop ? localStorage.getItem(KEY_DESKTOP) === 'done' : read().includes(page));
export function markTipsSeen(page, desktop) {
    if (desktop) localStorage.setItem(KEY_DESKTOP, 'done');
    else localStorage.setItem(KEY, [...new Set([...read(), page])].join(' '));
}
