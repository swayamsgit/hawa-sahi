export type Tab = 'day' | 'now' | 'air' | 'plan' | 'home' | 'bands' | 'diary' | 'about';

export interface Place {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface HourlyPoint {
  t: string;
  v: number;
}

export interface Live {
  place: string;
  at: string;
  aqi: number | null;
  pm25: number | null;
  pm10: number | null;
  temp: number | null;
  feels: number | null;
  hum: number | null;
  wind: number | null;
  code: number | null;
  hours: HourlyPoint[];
}

/** One saved day in the diary. `d` is YYYY-MM-DD, `band` indexes BANDS. */
export interface DiaryEntry {
  d: string;
  band: number;
  changed: number;
  kept: number;
  locked: number;
}
