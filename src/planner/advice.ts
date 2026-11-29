import type { Band, Hack, Household, PlanItem, Status } from './types';

export function homeHacks(band: Band, hh: Household): Hack[] {
  const b = band.i;
  const out: Hack[] = [];
  if (b >= 3) {
    out.push(
      {
        text: 'Keep external doors and windows shut in the morning and late-evening hours. If the home needs air, open them between 12 and 4.',
        src: 'S2',
      },
      { text: 'Wet mop instead of sweeping or dry dusting.', src: 'S2' },
      {
        text: 'No incense sticks, mosquito coils, or burning in closed rooms. No smoking indoors.',
        src: 'S2',
      },
      {
        text: "If you use an air purifier, follow the maker's guidance and clean or replace filters. Avoid ozone-generating purifiers.",
        src: 'S2',
      },
      { text: 'Running the AC? Use re-circulate mode, at home or in a car.', src: 'S2' },
      {
        text: 'Rinse eyes with running water and gargle with warm water. Keep to water, fruit and vegetables. See a doctor for breathlessness, chest discomfort, dizziness or eye irritation.',
        src: 'S2',
      },
    );
  } else if (b === 2) {
    out.push({ text: 'Wet mop instead of sweeping. Skip incense and coils in closed rooms.', src: 'S2' });
  } else {
    out.push({
      text: 'Nothing special needed. Wet mopping and no indoor burning are still good habits.',
      src: 'S2',
    });
  }
  if (hh.vulnerable && b >= 3) {
    out.push({
      text: 'Vulnerable members (children under 5, older people, pregnancy, asthma or heart conditions): stay indoors and keep activity low, keep prescribed medicines handy, and get medical advice if symptoms worsen.',
      src: 'S2',
    });
  }
  return out;
}

export function summarize(plan: PlanItem[]) {
  const count = (s: Status) => plan.filter((p) => p.status === s).length;
  return {
    total: plan.length,
    moved: count('MOVED'),
    swapped: count('SWAPPED'),
    trimmed: count('TRIMMED'),
    kept: count('KEPT'),
    locked: count('LOCKED'),
    exposure: plan.filter((p) => p.tags.includes('exposure')).length,
    emissions: plan.filter((p) => p.tags.includes('emissions')).length,
  };
}

export const SAMPLE = `7:30 am jhadu pocha
8 am scooter to office
9 am office, can't change
12:30 pm lunch cooking
shaam 5 baje kids ka cricket park mein
6 pm sabzi aur chemist
8 pm dinner banana`;
