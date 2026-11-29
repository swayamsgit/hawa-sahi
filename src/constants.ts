import type { Cat, Household } from './engine';
import { SAMPLE } from './engine';
import type { Tab } from './types';

export const CAT_LABEL: Record<Cat, string> = {
  school: 'School',
  errand: 'Errand',
  outdoor: 'Outdoor play or exercise',
  cook: 'Cooking',
  clean: 'Cleaning',
  commute: 'Travel',
  work: 'Fixed work',
  worship: 'Puja with incense or coil',
  other: 'Other',
};

/** SVG path data for each activity category icon (24x24 grid). */
export const CAT_ICON_PATH: Record<Cat, string> = {
  school: 'M4 8l8-4 8 4-8 4zM7 10.5V15c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5',
  errand: 'M5 7h14l-1.5 10h-11zM9 7a3 3 0 0 1 6 0',
  outdoor: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M3 12h18',
  cook: 'M5 11h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM9 4c0 2-1 2-1 4M13 4c0 2-1 2-1 4M17 4c0 2-1 2-1 4',
  clean: 'M14 3l4 4-9 9-5 1 1-5zM13 8l3 3',
  commute: 'M6 17a2.5 2.5 0 1 0 0 .1M18 17a2.5 2.5 0 1 0 0 .1M8.5 17h7M6 14l2-5h5l3 5M13 9l-1-3h-2',
  work: 'M4 8h16v11H4zM9 8V5h6v3',
  worship: 'M12 3c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1-4 4-7zM6 20h12',
  other: 'M12 5v14M5 12h14',
};

export const HINGLISH = [
  'Aaj hawa saaf hai. Bindaas nikalo.',
  'Hawa theek hai. Bas dhyaan rakhna.',
  'Thodi bhaari hawa. Sensitive logon ka khayal rakho.',
  'Hawa kharab hai. Bahar ka plan halka karo.',
  'Bahut kharab hawa. Bachchon aur buzurgon ko andar rakho.',
  'Severe hawa. Jitna ho sake ghar ke andar raho.',
];

export const BAND_NOTE = [
  'Air is clean. Go about your day.',
  'Fine for most. Very sensitive people may feel it.',
  'Breathing trouble for people with lung, heart or asthma conditions.',
  'Most people may feel discomfort on long exposure.',
  'Respiratory illness on prolonged exposure. Cut outdoor time.',
  'Affects healthy people too. Stay indoors where you can.',
];

export const BAND_COLOR = ['#6FAE9D', '#9CC08A', '#D9C26A', '#D9A56A', '#C2703F', '#8A3B2E'];
export const DEFAULT_ACCENT = '#8fbfb0';
export const NO_BAND_COLOR = '#cfd8d3';

/** Open-Meteo WMO weather interpretation codes. */
export const WEATHER_CODE: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Heavy drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  80: 'Rain showers',
  81: 'Rain showers',
  82: 'Violent showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with hail',
};

export const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'day', label: 'Day', icon: 'M4 6h16M4 12h16M4 18h10' },
  { key: 'now', label: 'Now', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' },
  { key: 'air', label: 'Air', icon: 'M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7' },
  { key: 'plan', label: 'Plan', icon: 'M5 12l4 4 10-10' },
  { key: 'home', label: 'Home', icon: 'M4 11l8-7 8 7v9H4z' },
  { key: 'bands', label: 'Bands', icon: 'M5 20V10M10 20V5M15 20v-8M20 20V8' },
  { key: 'diary', label: 'Diary', icon: 'M6 3h12v18H6zM9 8h6M9 12h6' },
  { key: 'about', label: 'About', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.5' },
];

/** Tabs that live behind the "More" menu. */
export const SECONDARY_TABS: Tab[] = ['home', 'bands', 'diary', 'about'];

export const TAB_TITLE: Record<Tab, string> = {
  day: 'Your day',
  now: 'City right now',
  air: "Today's air",
  plan: 'Your plan',
  home: 'At home',
  bands: 'Know the bands',
  diary: 'My air diary',
  about: 'About Hawa Sahi',
};

export interface SampleDay {
  label: string;
  text: string;
  band: number;
  household: Household;
}

export const SAMPLE_DAYS: SampleDay[] = [
  {
    label: 'Use a sample family day',
    text: SAMPLE,
    band: 4,
    household: { vulnerable: true, wfh: false, transit: true, biomass: false },
  },
  {
    label: 'School-run day',
    text: [
      '7 am bachchon ko school chhodna scooter se',
      "9 am office, can't change",
      '1 pm lunch cooking',
      '4 pm kids ka football ground mein',
      '6 pm sabzi aur chemist',
      '8 pm dinner banana',
    ].join('\n'),
    band: 3,
    household: { vulnerable: true, wfh: false, transit: false, biomass: false },
  },
  {
    label: 'Work-from-home day',
    text: [
      '8 am jhadu pocha',
      "10 am work from home, can't change",
      '1 pm lunch cooking',
      '5:30 pm evening walk park mein',
      '7 pm dinner banana',
    ].join('\n'),
    band: 4,
    household: { vulnerable: false, wfh: true, transit: false, biomass: false },
  },
];

export const DIARY_LIMIT = 60;
