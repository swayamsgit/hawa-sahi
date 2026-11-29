// Pure helpers used by the interface. No DOM, so they are unit tested directly.
import { fmt } from './engine';
import type { Band, PlanItem } from './engine';

export const toTime = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const fromTime = (s: string) => { const [h, m] = s.split(':').map(Number); return (h || 0) * 60 + (m || 0); };

// US EPA scale labels for the modelled Now page. Second item is the index of the closest colour in the India band palette.
export const usCat = (n: number): [string, number] => n <= 50 ? ['Good', 0] : n <= 100 ? ['Moderate', 2] : n <= 150 ? ['Unhealthy for sensitive groups', 3] : n <= 200 ? ['Unhealthy', 4] : n <= 300 ? ['Very unhealthy', 4] : ['Hazardous', 5];
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function planText(band: Band, plan: PlanItem[]) { return `Hawa Sahi plan (${band.name} day)\n` + plan.map(p => `${fmt(p.before.minutes)} ${p.before.text} -> ${p.status === 'KEPT' || p.status === 'LOCKED' ? p.status.toLowerCase() : fmt(p.afterMinutes) + ' ' + p.afterText}`).join('\n'); }

// Builds an .ics file with one event per plan row and a 10 minute reminder. `day` is YYYY-MM-DD (defaults to today).
export function buildIcs(band: Band, plan: PlanItem[], date: string = todayStr()) {
    const day = date.replace(/-/g, ''), t = (m: number) => `${day}T${String(Math.floor(m / 60) % 24).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;
    const esc = (x: string) => x.replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n');
    const ev = plan.map((p, i) => { const keep = p.status === 'KEPT' || p.status === 'LOCKED'; const m = keep ? p.before.minutes : p.afterMinutes; const title = keep ? p.before.text : p.afterText;
        return ['BEGIN:VEVENT', `UID:hawa-${day}-${i}@hawa-sahi`, `DTSTAMP:${day}T000000Z`, `DTSTART:${t(m)}`, `DTEND:${t(m + 30)}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(`Hawa Sahi, ${band.name} day. ${p.why || ''}`)}`, 'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', 'DESCRIPTION:Hawa Sahi', 'END:VALARM', 'END:VEVENT'].join('\r\n'); });
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hawa Sahi//EN', ...ev, 'END:VCALENDAR'].join('\r\n');
}
