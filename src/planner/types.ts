export type Cat =
  'school' | 'errand' | 'outdoor' | 'cook' | 'clean' | 'commute' | 'work' | 'worship' | 'other';
export type Mode = 'two' | 'car' | 'transit' | 'auto' | 'walk' | 'none';

export interface Activity {
  id: string;
  minutes: number;
  text: string;
  cat: Cat;
  mode: Mode;
  locked: boolean;
  /** True when am or pm had to be guessed from the number alone. */
  guessed?: boolean;
}

export interface Household {
  vulnerable: boolean;
  wfh: boolean;
  transit: boolean;
  biomass: boolean;
}

export type Status = 'KEPT' | 'MOVED' | 'SWAPPED' | 'TRIMMED' | 'LOCKED';

export interface PlanItem {
  id: string;
  before: Activity;
  status: Status;
  afterMinutes: number;
  afterText: string;
  why: string;
  /** Keys into SOURCES. */
  src: string[];
  tags: ('exposure' | 'emissions')[];
  note?: string;
}

export interface Band {
  i: number;
  name: string;
  lo: number;
  hi: number;
}

export interface Hack {
  text: string;
  src: string;
  when?: number;
}
