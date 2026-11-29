import type { Band } from './types';

export const BANDS: Band[] = [
  { i: 0, name: 'Good', lo: 0, hi: 50 },
  { i: 1, name: 'Satisfactory', lo: 51, hi: 100 },
  { i: 2, name: 'Moderate', lo: 101, hi: 200 },
  { i: 3, name: 'Poor', lo: 201, hi: 300 },
  { i: 4, name: 'Very Poor', lo: 301, hi: 400 },
  { i: 5, name: 'Severe', lo: 401, hi: 500 },
];

/** Looks a typed official reading up in CPCB's published category ranges. It never derives an index. */
export function bandFromReading(n: number): Band | null {
  if (!Number.isFinite(n) || n < 0 || n > 500) return null;
  // Whole-number ranges in the published table leave gaps such as 50.5, so compare against each band's upper edge.
  return BANDS.find((b) => n <= b.hi) ?? null;
}

export const SOURCES: Record<string, { label: string; url: string; what: string }> = {
  S1: {
    label: 'Delhi AQI health advisory',
    url: 'https://aqi.delhi.gov.in/health',
    what: "Category ranges and precautions on India's National AQI scale (CPCB).",
  },
  S2: {
    label: 'NCDC advisory on air pollution and health',
    url: 'https://ncdc.mohfw.gov.in/uploads/pdf/air6.pdf',
    what: 'Ministry of Health advice by AQI category, ventilation, cooking, cleaning, masks.',
  },
  S3: {
    label: 'WHO: household air pollution and health',
    url: 'https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health',
    what: 'Why indoor sources (cooking fuel, smoke) matter at home.',
  },
};

export function fmt(m: number): string {
  const h24 = Math.floor(m / 60) % 24;
  const mm = m % 60;
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h24 < 12 ? 'am' : 'pm'}`;
}
