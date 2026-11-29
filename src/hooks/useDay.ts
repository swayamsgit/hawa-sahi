import { useEffect, useState } from 'react';
import { BANDS } from '../engine';
import type { Band, Household } from '../engine';
import { KEYS, readJson, writeJson } from '../storage';

interface SavedDay {
  text?: string;
  band?: number | null;
  hh?: Household;
}

export const EMPTY_HOUSEHOLD: Household = { vulnerable: false, wfh: false, transit: false, biomass: false };

function loadDay() {
  const saved = readJson<SavedDay | null>(KEYS.day, null);
  if (!saved?.text) return { text: '', band: null, hh: EMPTY_HOUSEHOLD };
  return {
    text: saved.text,
    band: saved.band != null ? (BANDS[saved.band] ?? null) : null,
    hh: saved.hh ? { ...EMPTY_HOUSEHOLD, ...saved.hh } : EMPTY_HOUSEHOLD,
  };
}

/** The user's routine text, chosen band and household answers, persisted on this device. */
export function useDay() {
  const [initial] = useState(loadDay);
  const [text, setText] = useState(initial.text);
  const [band, setBand] = useState<Band | null>(initial.band);
  const [hh, setHh] = useState<Household>(initial.hh);

  useEffect(() => {
    writeJson(KEYS.day, { text, band: band?.i ?? null, hh });
  }, [text, band, hh]);

  return { text, setText, band, setBand, hh, setHh };
}
