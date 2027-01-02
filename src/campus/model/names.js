// Course names. eCampus sends capitals, and some are very long, so each course gets a tidy name,
// a short one and the initials students use anyway. By rule, apart from the few everyone calls something else.

const SMALL_WORDS = new Set(['and', 'of', 'the', 'its', 'for', 'to', 'in', 'with', 'using', 'a', 'an', 'on']);
// What students really say, where the rules come up with something else. By tidy name, in lower case
const KNOWN = {
    'theory of computation': 'TOC',
    'database management systems': 'DBMS',
    'probability and statistics': 'P&S',
    'computer organization and architecture': 'COA',
    english: 'Eng.'
};
const ROMAN = /^(i|ii|iii|iv|v|vi)$/;

export function tidyName(name) {
    return (name || '').trim().toLowerCase().split(/\s+/).filter(Boolean).map((word, i) => {
        if (ROMAN.test(word)) return word.toUpperCase();
        return i > 0 && SMALL_WORDS.has(word) ? word : word[0].toUpperCase() + word.slice(1);
    }).join(' ');
}

function initials(name) {
    return name.replace(/[^\w ]/g, '').split(' ')
        .filter(word => word && !SMALL_WORDS.has(word.toLowerCase()))
        .map(word => {
            if (/^[IV]+$/.test(word)) return ` ${word}`;
            return /^[A-Z]{2,}$/.test(word) ? word : word[0];
        })
        .join('');
}

// "Object Oriented Programming Laboratory" -> "OOP Lab"; long titles keep their first part
export function shortName(name) {
    let short = name.replace('Laboratory', 'Lab').replace(/ Programme$/, '');
    if (/ Lab$/.test(short)) {
        const about = short.replace(/ Lab$/, '');
        return about.split(' ').length > 2 ? `${KNOWN[about.toLowerCase()] || initials(about)} Lab` : short;
    }
    if (short.length > 22) short = short.split(',')[0];
    if (short.length > 22) {
        const first = short.split(/ (?:and|for|using|with|in) /)[0];
        if (first.length >= 8) short = first;
    }
    return short;
}

// name: the whole name, where the short one has lost a part of it
export function abbreviate(short, name = short) {
    const known = KNOWN[name.toLowerCase()];
    if (known) return known;
    if (/ Lab$/.test(short)) {
        const about = short.slice(0, -4);
        return `${about.includes(' ') ? initials(about) : abbreviate(about)} Lab`; // "Phys. Lab", not "P Lab"
    }
    if (short.split(' ').length > 1) return initials(short);
    if (short.length <= 6) return short;
    // "Prob." and "Calc." rather than "Proba." and "Calcu.", but still "Micro."
    const cut = short.slice(0, 5);
    return `${/[aeiou]$/.test(cut) && !/[^aeiou][rl][aeiou]$/i.test(cut) ? cut.slice(0, 4) : cut}.`;
}

const isVowel = (letter) => /[aeiouy]/i.test(letter || '');

// Soft hyphens where a long word may break: between consonants, never leaving fewer than three letters
export function softHyphens(text) {
    return text.split(' ').map(word => {
        if (word.length < 9) return word;
        let out = '';
        let last = 0;
        for (let i = 0; i < word.length; i++) {
            const pair = (word[i - 1] || '') + word[i];
            const canBreak = i - last >= 3 && word.length - i >= 3
                && isVowel(word[i + 1]) && !isVowel(word[i])
                && !/[tcps]h|[bcdfgpt]r|qu|ck/i.test(pair)
                && (isVowel(word[i - 1]) || isVowel(word[i - 2]) || isVowel(word[i - 3]));
            if (canBreak) {
                out += '\u00ad';
                last = i;
            }
            out += word[i];
        }
        return out;
    }).join(' ');
}

// "Parse S SHASHWATH ( 23Z362 )" -> "Shashwath": the name without initials or roll number, first name only
export function firstName(raw) {
    const words = String(raw || '').replace(/\s*\(.*\)\s*$/, '').trim().split(/\s+/).filter(word => word.length > 1);
    return words.length ? words[0][0].toUpperCase() + words[0].slice(1).toLowerCase() : '';
}

export function rollNumber(raw) {
    const match = /\(\s*([0-9]{2}[A-Za-z]+[0-9]+)\s*\)/.exec(String(raw || ''));
    return match ? match[1].toUpperCase() : '';
}

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;
