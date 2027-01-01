// "Can I skip this?" in one line.
import { attendanceOf, whyMissing } from './attendance.js';
import { plural } from './names.js';

// What a course would look like with some more hours missed
export const afterBunking = (entry, course, hours) => attendanceOf(course.attendance, { ...entry.counts, bunk: entry.counts.bunk + hours });

// The same answer in a few words, for a desktop's heading
export function quickAdvice(item, entry, isPlanned, resource) {
    if (!item.counts) return 'Not part of attendance';
    if (!entry) return whyMissing(resource);
    const { now } = entry;
    const some = (count) => (count ? plural(count, 'bunk') : 'no bunks');
    if (isPlanned) return now.safe ? `Bunked, ${some(now.bunks)} left` : `Bunked, down to ${now.percent}%`;
    if (!now.started) return 'First class, worth showing up';
    if (!now.safe) return `Go, attend the next ${now.attendNext}`;
    const after = afterBunking(entry, item.course, item.hours);
    if (!after.safe) return now.bunks ? `Go, it takes ${item.hours} of your ${plural(now.bunks, 'bunk')}` : 'Go, no bunks left';
    if (now.bunks === 0) return `Only your exemption covers it`;
    return after.bunks === 0 ? 'You can bunk it, your last one' : `Bunk it, ${plural(now.bunks, 'bunk')} left`;
}

// resource: the attendance request, to say why there is no entry
export function adviceFor(item, entry, isPlanned, resource) {
    if (!item.counts) return "This one isn't part of your attendance.";
    if (!entry) return `${whyMissing(resource)}.`;
    const { now } = entry;
    if (isPlanned) {
        return now.safe ? `Bunked. You'd have ${now.bunks ? plural(now.bunks, 'bunk') : 'no bunks'} left after it.` : `Bunked. You'd drop to ${now.percent}%.`;
    }
    if (!now.started) return 'The first class. Worth showing up.';
    if (!now.safe) return `Go. ${now.attendNext} in a row gets you to 75%.`;
    const after = afterBunking(entry, item.course, item.hours);
    if (!after.safe) return now.bunks ? `Go. It's ${item.hours} hours and you have ${plural(now.bunks, 'bunk')} left.` : 'Go. You have no bunks left.';
    if (now.bunks === 0) return `Only your exemption covers it, at ${after.percent}%.`;
    if (after.bunks === 0) return "You can bunk it. It's your last one.";
    return `You can bunk it. ${plural(now.bunks, 'bunk')} left${item.hours > 1 ? `, this uses ${item.hours}` : ''}.`;
}
