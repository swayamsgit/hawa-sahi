// Open-Meteo client. Network calls are thin; the response shaping is pure so it can be unit tested.
import type { Live, Place } from './types';

const AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const HOURS_SHOWN = 24;

export interface AirResponse {
  current?: { time?: string; us_aqi?: number | null; pm2_5?: number | null; pm10?: number | null };
  hourly?: { time?: string[]; us_aqi?: (number | null)[] };
}
export interface WeatherResponse {
  current?: {
    time?: string;
    temperature_2m?: number | null;
    apparent_temperature?: number | null;
    relative_humidity_2m?: number | null;
    weather_code?: number | null;
    wind_speed_10m?: number | null;
  };
}

export const placeLabel = (p: Pick<Place, 'name' | 'admin1' | 'country'>) =>
  [p.name, p.admin1, p.country].filter(Boolean).join(', ');

export const deviceLocation = (latitude: number, longitude: number): Place => ({
  name: `Your location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`,
  latitude,
  longitude,
});

export const isDeviceLocation = (name: string) => name.startsWith('Your location');

/** Combines the air-quality and weather responses for one place. Throws when both are empty. */
export function shapeLive(place: Place, air: AirResponse, weather: WeatherResponse): Live {
  if (!air.current && !weather.current) throw new Error('No data came back for this place.');
  const a = air.current ?? {};
  const w = weather.current ?? {};
  const times = air.hourly?.time ?? [];
  const values = air.hourly?.us_aqi ?? [];
  const now = (a.time ?? '').slice(0, 13);
  const start = Math.max(
    0,
    times.findIndex((t) => t >= now),
  );
  const hours = times
    .slice(start, start + HOURS_SHOWN)
    .map((t, i) => ({ t, v: values[start + i] }))
    .filter((h): h is { t: string; v: number } => h.v != null);
  return {
    place: placeLabel(place),
    at: w.time ?? a.time ?? '',
    aqi: a.us_aqi ?? null,
    pm25: a.pm2_5 ?? null,
    pm10: a.pm10 ?? null,
    temp: w.temperature_2m ?? null,
    feels: w.apparent_temperature ?? null,
    hum: w.relative_humidity_2m ?? null,
    wind: w.wind_speed_10m ?? null,
    code: w.weather_code ?? null,
    hours,
  };
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  return (await res.json()) as T;
}

export async function fetchLive(place: Place): Promise<Live> {
  const q = `latitude=${place.latitude}&longitude=${place.longitude}&timezone=auto`;
  const [air, weather] = await Promise.all([
    getJson<AirResponse>(`${AIR_URL}?${q}&current=us_aqi,pm2_5,pm10&hourly=us_aqi&forecast_days=2`),
    getJson<WeatherResponse>(
      `${WEATHER_URL}?${q}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m`,
    ),
  ]);
  return shapeLive(place, air, weather);
}

export async function searchPlaces(name: string): Promise<Place[]> {
  const url = `${GEOCODE_URL}?name=${encodeURIComponent(name.trim())}&count=5&language=en`;
  const data = await getJson<{ results?: Place[] }>(url);
  return data.results ?? [];
}
