// Pure helpers used by the interface. No DOM, so they are unit tested directly.
import { fmt } from './engine';
import type { Band, PlanItem } from './engine';

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Minutes since midnight to "HH:MM". */
export const toTime = (m: number) => `${pad2(Math.floor(m / 60) % 24)}:${pad2(m % 60)}`;

/** "HH:MM" to minutes since midnight. Bad input counts as zero. */
export const fromTime = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** US EPA scale labels for the modelled Now page, with the index of the closest colour in the India band palette. */
export const usCat = (n: number): [string, number] => {
  if (n <= 50) return ['Good', 0];
  if (n <= 100) return ['Moderate', 2];
  if (n <= 150) return ['Unhealthy for sensitive groups', 3];
  if (n <= 200) return ['Unhealthy', 4];
  if (n <= 300) return ['Very unhealthy', 4];
  return ['Hazardous', 5];
};

export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

const isKept = (p: PlanItem) => p.status === 'KEPT' || p.status === 'LOCKED';

/** Plain text version of the plan, for copying or sharing. */
export function planText(band: Band, plan: PlanItem[]) {
  const lines = plan.map((p) => {
    const after = isKept(p) ? p.status.toLowerCase() : `${fmt(p.afterMinutes)} ${p.afterText}`;
    return `${fmt(p.before.minutes)} ${p.before.text} -> ${after}`;
  });
  return `Hawa Sahi plan (${band.name} day)\n` + lines.join('\n');
}

const escapeIcs = (x: string) => x.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');

/** Builds an .ics file with one event per plan row and a 10 minute reminder. `date` is YYYY-MM-DD (defaults to today). */
export function buildIcs(band: Band, plan: PlanItem[], date: string = todayStr()) {
  const day = date.replace(/-/g, '');
  const stamp = (m: number) => `${day}T${pad2(Math.floor(m / 60) % 24)}${pad2(m % 60)}00`;
  const events = plan.map((p, i) => {
    const kept = isKept(p);
    const start = kept ? p.before.minutes : p.afterMinutes;
    const title = kept ? p.before.text : p.afterText;
    return [
      'BEGIN:VEVENT',
      `UID:hawa-${day}-${i}@hawa-sahi`,
      `DTSTAMP:${day}T000000Z`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(start + 30)}`,
      `SUMMARY:${escapeIcs(title)}`,
      `DESCRIPTION:${escapeIcs(`Hawa Sahi, ${band.name} day. ${p.why || ''}`)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT10M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Hawa Sahi',
      'END:VALARM',
      'END:VEVENT',
    ].join('\r\n');
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hawa Sahi//EN', ...events, 'END:VCALENDAR'].join(
    '\r\n',
  );
}
