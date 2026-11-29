import { classify } from './classify';
import type { Activity } from './types';

const SPLITTER = /\n|;|\bphir\b|\bthen\b|\band then\b|\bfir\b/i;
const CLOCK = /(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|baje|bje)?/i;
const DAY_WORDS = /\b(subah|subha|shaam|sham|dopahar|raat|morning|evening|afternoon|night)\b/gi;
const DEFAULT_START = 9 * 60;

type DayWord = 'am' | 'noon' | 'pm' | 'night';
const DAY_WORD_MINUTES: Record<DayWord, number> = { am: 8 * 60, noon: 13 * 60, pm: 18 * 60, night: 21 * 60 };

function dayWordOf(t: string): DayWord | null {
  if (/subah|subha|morning|savere/.test(t)) return 'am';
  if (/dopahar|afternoon|lunch/.test(t)) return 'noon';
  if (/shaam|sham|evening|sandhya/.test(t)) return 'pm';
  if (/raat|night/.test(t)) return 'night';
  return null;
}

/** Turns an hour on a 12 or 24 hour clock into 0-23, using am/pm or a word like "shaam" when present. */
function resolveHour(hour: number, suffix: string | undefined, dayWord: DayWord | null) {
  if (suffix === 'am' || suffix === 'pm') {
    if (suffix === 'pm' && hour < 12) return { hour: hour + 12, guessed: false };
    if (suffix === 'am' && hour === 12) return { hour: 0, guessed: false };
    return { hour, guessed: false };
  }
  if (dayWord === 'am') return { hour: hour === 12 ? 0 : hour, guessed: false };
  if (dayWord === 'pm' || dayWord === 'night') return { hour: hour < 12 ? hour + 12 : hour, guessed: false };
  if (dayWord === 'noon') return { hour: hour < 7 ? hour + 12 : hour, guessed: false };
  // Nothing to go on: assume 1 to 6 means the afternoon or evening.
  return { hour: hour >= 1 && hour <= 6 ? hour + 12 : hour, guessed: true };
}

function readTime(t: string, previous: number | undefined) {
  const clock = t.match(CLOCK);
  const dayWord = dayWordOf(t);
  if (clock) {
    const hour = parseInt(clock[1], 10);
    const minute = clock[2] ? parseInt(clock[2], 10) : 0;
    if (hour > 24) return { minutes: 0, guessed: true };
    const resolved = resolveHour(hour, clock[3], dayWord);
    return { minutes: resolved.hour * 60 + minute, guessed: resolved.guessed };
  }
  if (dayWord) return { minutes: DAY_WORD_MINUTES[dayWord], guessed: true };
  return { minutes: previous ?? DEFAULT_START, guessed: true };
}

function labelOf(raw: string): string {
  const text = raw
    .replace(CLOCK, '')
    .replace(DAY_WORDS, '')
    .replace(/^[\s\-–,:·.]+|[\s,:·.]+$/g, '')
    .replace(/\s{2,}/g, ' ');
  const label = text || raw;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Rule-based reader. Handles "8am scooter to office", "shaam 5 baje cricket", one item per line, ';' or 'phir'/'then'. */
export function parseRoutine(input: string): Activity[] {
  const parts = input
    .split(SPLITTER)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: Activity[] = [];
  parts.forEach((raw, idx) => {
    const { minutes, guessed } = readTime(raw.toLowerCase(), out[out.length - 1]?.minutes);
    const c = classify(raw);
    out.push({
      id: `a${idx}-${Math.random().toString(36).slice(2, 6)}`,
      minutes,
      text: labelOf(raw),
      cat: c.cat,
      mode: c.mode,
      locked: c.locked,
      guessed: guessed || undefined,
    });
  });
  return out.sort((a, b) => a.minutes - b.minutes);
}
