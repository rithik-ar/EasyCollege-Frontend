const KEY = 'campus_tips';

export const tipsSeen = () => localStorage.getItem(KEY) === 'done';
export const markTipsSeen = () => localStorage.setItem(KEY, 'done');
