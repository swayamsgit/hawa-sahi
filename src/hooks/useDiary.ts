import { useState } from 'react';
import { BANDS } from '../engine';
import { DIARY_LIMIT } from '../constants';
import { KEYS, readJson, writeJson } from '../storage';
import type { DiaryEntry } from '../types';

const isEntry = (e: unknown): e is DiaryEntry => {
  const x = e as Partial<DiaryEntry> | null;
  return (
    !!x &&
    typeof x.d === 'string' &&
    Number.isInteger(x.band) &&
    x.band! >= 0 &&
    x.band! < BANDS.length &&
    typeof x.changed === 'number' &&
    typeof x.kept === 'number' &&
    typeof x.locked === 'number'
  );
};

function loadDiary(): DiaryEntry[] {
  const raw = readJson<unknown>(KEYS.diary, []);
  return Array.isArray(raw) ? raw.filter(isEntry) : [];
}

/** Saved plans, newest first, stored on this device only. */
export function useDiary() {
  const [entries, setEntries] = useState<DiaryEntry[]>(loadDiary);

  const save = (next: DiaryEntry[]) => {
    setEntries(next);
    writeJson(KEYS.diary, next);
  };

  return {
    entries,
    add: (entry: DiaryEntry) =>
      save([entry, ...entries.filter((x) => x.d !== entry.d)].slice(0, DIARY_LIMIT)),
    remove: (day: string) => save(entries.filter((x) => x.d !== day)),
    clear: () => save([]),
  };
}
