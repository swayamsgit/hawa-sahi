import { useMemo, useState } from 'react';
import { homeHacks, parseRoutine, replan, summarize } from '../engine';
import type { Activity, Band, Household } from '../engine';
import { PROXY_URL, explainWithAI, readRoutineWithAI } from '../ai';

const byTime = (a: Activity, b: Activity) => a.minutes - b.minutes;
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

interface PlannerInput {
  text: string;
  band: Band | null;
  hh: Household;
  /** True when GenAI is available and the user has left it on. */
  useGemini: boolean;
}

/** Turns the routine text into activities, then into a plan. Owns edits, AI rewrites and status notes. */
export function usePlanner({ text, band, hh, useGemini }: PlannerInput) {
  const [acts, setActs] = useState<Activity[]>([]);
  const [built, setBuilt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [rewrites, setRewrites] = useState<Record<string, string>>({});

  const plan = useMemo(
    () =>
      band ? replan(acts, band, hh).map((p) => (rewrites[p.id] ? { ...p, why: rewrites[p.id] } : p)) : [],
    [acts, band, hh, rewrites],
  );
  const summary = useMemo(() => summarize(plan), [plan]);
  const hacks = useMemo(() => (band ? homeHacks(band, hh) : []), [band, hh]);

  const build = async () => {
    setRewrites({});
    setNote('');
    setBusy(true);
    let list: Activity[] | null = null;
    if (useGemini) {
      try {
        list = await readRoutineWithAI(PROXY_URL, text);
        setNote('Routine read by Gemini.');
      } catch (e) {
        setNote(`${messageOf(e)} Used the built-in reader instead.`);
      }
    }
    setActs(list ?? parseRoutine(text));
    setBuilt(true);
    setBusy(false);
  };

  const reword = async () => {
    setBusy(true);
    try {
      const next = await explainWithAI(PROXY_URL, plan, text);
      setRewrites(next);
      setNote(
        `Gemini reworded ${Object.keys(next).length} of ${plan.length} explanations. Any rewrite that changed a number was thrown out.`,
      );
    } catch (e) {
      setNote(messageOf(e));
    }
    setBusy(false);
  };

  const update = (id: string, patch: Partial<Activity>) => {
    setRewrites({});
    setActs((list) =>
      list
        .map((a) =>
          a.id === id ? { ...a, ...patch, guessed: patch.minutes !== undefined ? undefined : a.guessed } : a,
        )
        .sort(byTime),
    );
  };

  const toggleLock = (id: string) => update(id, { locked: !acts.find((a) => a.id === id)?.locked });
  const remove = (id: string) => setActs((list) => list.filter((a) => a.id !== id));
  const add = () => {
    const fresh: Activity = {
      id: `n${Date.now()}`,
      minutes: 12 * 60,
      text: 'New activity',
      cat: 'other',
      mode: 'none',
      locked: false,
    };
    setActs((list) => [...list, fresh].sort(byTime));
  };
  const reset = () => {
    setActs([]);
    setBuilt(false);
    setNote('');
    setRewrites({});
  };

  return {
    acts,
    built,
    busy,
    note,
    setNote,
    plan,
    summary,
    hacks,
    build,
    reword,
    update,
    toggleLock,
    remove,
    add,
    reset,
  };
}
