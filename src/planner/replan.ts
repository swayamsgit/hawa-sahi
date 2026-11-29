// Rebuilds a family's day under the official advisory for the day's AQI band.
// Nothing here computes an AQI. The band comes from an official reading the family types in.
import type { Activity, Band, Household, PlanItem, Status } from './types';

const MIDDAY = 13 * 60;
/** NCDC: morning and late evening are the worst hours. */
const inWorstHours = (m: number) => m < 9 * 60 + 30 || m >= 17 * 60 + 30;

const BIOMASS_WORDS = /lakdi|lakri|wood|coal|koyla|kande|uple|gobar|dung|kerosene|mitti ke tel/i;
const NO_CHANGE = 'No change needed at this level.';

interface Context {
  /** Band index, 0 (Good) to 5 (Severe). */
  b: number;
  /** Poor, Very Poor or Severe. */
  poorUp: boolean;
  hh: Household;
  /** Movable errands are batched into one midday trip, led by the first one. */
  errandLeaderId?: string;
  errandNames: string[];
}

type Rule = (a: Activity, base: PlanItem, ctx: Context) => PlanItem;

const change = (base: PlanItem, patch: Partial<PlanItem>): PlanItem => ({ ...base, ...patch });

const lockedItem = (base: PlanItem, advice: string, src: string[]): PlanItem =>
  change(base, {
    status: 'LOCKED' as Status,
    why: `You said this can't change, so it stays. ${advice}`,
    src,
  });

function indoorSwap(text: string): string {
  return /cricket|football|badminton|khel|play|ground/i.test(text)
    ? 'Indoor game at home'
    : 'Indoor movement at home: yoga, stretching or skipping';
}

const outdoor: Rule = (a, base, { b, hh }) => {
  if (b <= 1 && !(b === 1 && hh.vulnerable)) {
    return change(base, {
      why: 'Air is in a range where the advisory asks nothing special of the general population.',
      src: ['S2'],
    });
  }
  // A lock wins over every outdoor change: the activity stays where the family put it, with advice for doing it.
  if (a.locked) {
    const advice =
      b >= 3
        ? 'The advisory says avoid outdoor physical exertion on days like this, so keep it as short and light as you can.'
        : 'The advisory asks for less strenuous outdoor exertion at this level, so keep it light.';
    return lockedItem(base, advice, ['S2']);
  }
  if (b === 1) {
    return change(base, {
      status: 'TRIMMED',
      afterText: `${a.text}, lighter and shorter`,
      why: 'For vulnerable family members the advisory asks for less prolonged or strenuous outdoor exertion.',
      src: ['S2'],
      tags: ['exposure'],
    });
  }
  if (b === 2 && !hh.vulnerable) {
    return change(base, {
      status: 'TRIMMED',
      afterText: `${a.text}, shorter and less strenuous`,
      why: 'At Moderate the advisory asks the general population to do less prolonged or strenuous outdoor exertion.',
      src: ['S2'],
      tags: ['exposure'],
    });
  }
  const why =
    b === 2
      ? 'At Moderate the advisory asks vulnerable people to avoid prolonged or strenuous outdoor exertion.'
      : inWorstHours(a.minutes)
        ? 'On Poor to Severe days the advisory says avoid outdoor physical exertion, especially in the morning and late evening.'
        : 'On Poor to Severe days the advisory says avoid outdoor physical exertion.';
  return change(base, {
    status: 'MOVED',
    afterText: indoorSwap(a.text),
    why,
    src: ['S2'],
    tags: ['exposure'],
  });
};

const commute: Rule = (a, base, { b, poorUp, hh }) => {
  const ownVehicle = a.mode === 'two' || a.mode === 'car' || a.mode === 'auto';
  if (!poorUp) {
    return change(base, {
      why: 'Nothing in the advisory asks you to change a commute at this level.',
      src: ['S2'],
    });
  }
  if (a.locked) {
    return lockedItem(
      base,
      'If you choose a mask, a well-fitted N95 or N99 may help for a short exposure; cloth and paper masks do not. Avoid slow, heavy-traffic roads where you can.',
      ['S2'],
    );
  }
  if (b >= 4 && hh.wfh) {
    return change(base, {
      status: 'SWAPPED',
      afterText: 'Work from home today',
      why: "Delhi's advisory for Very Poor air lists working from home where possible. You told us someone can.",
      src: ['S1'],
      tags: ['exposure', 'emissions'],
    });
  }
  if (ownVehicle && hh.transit) {
    return change(base, {
      status: 'SWAPPED',
      afterText: 'Metro or bus instead of your own vehicle',
      why: 'Vehicle exhaust is a listed source of outdoor air pollution, so this lowers what the family puts out. It is an emissions change, not an exposure change: the walk to the stop is still outdoors.',
      src: ['S2'],
      tags: ['emissions'],
    });
  }
  const car = a.mode === 'car';
  return change(base, {
    afterText: `${a.text}${car ? ' with AC on re-circulate' : ''}`,
    why: `No swap offered: you did not say one is available. Advice for the trip itself: avoid slow, heavy-traffic roads${car ? ', AC on re-circulate' : ''}; a well-fitted N95 is an optional extra, cloth does not count.`,
    src: ['S2'],
    tags: ['exposure'],
  });
};

const errand: Rule = (a, base, { poorUp, errandLeaderId, errandNames }) => {
  if (!poorUp) return change(base, { why: NO_CHANGE, src: ['S2'] });
  if (a.locked) {
    return lockedItem(
      base,
      'Go in the middle of the day if you can and wear a well-fitted N95 if you choose a mask.',
      ['S2'],
    );
  }
  if (a.id === errandLeaderId) {
    return change(base, {
      status: 'MOVED',
      afterMinutes: MIDDAY,
      afterText: `One midday trip: ${errandNames.join(' + ')}`,
      why: 'The advisory points away from morning and late-evening hours on poor days, and fewer outings means less time outside. Batched into one trip in the afternoon window.',
      src: ['S2'],
      tags: ['exposure'],
    });
  }
  return change(base, {
    status: 'MOVED',
    afterMinutes: MIDDAY,
    afterText: 'Folded into the midday trip',
    why: 'Same trip as above, so you go out once.',
    src: ['S2'],
    tags: ['exposure'],
  });
};

const cook: Rule = (a, base, { poorUp, hh }) => {
  const late = inWorstHours(a.minutes);
  const burnsBiomass = hh.biomass || BIOMASS_WORDS.test(a.text);
  let ventilation = '';
  if (poorUp) {
    ventilation = late
      ? ' Keep external doors and windows shut in these morning and evening hours.'
      : ' If the home needs air, the advisory allows ventilating between 12 and 4.';
  }
  if (burnsBiomass) {
    return change(base, {
      status: 'TRIMMED',
      afterText: `${a.text}: use gas or electric today if you can`,
      why: `This is an indoor source of particles and the plan does not make it safe. The advisory names gas or electricity as the clean fuels, and a clean cook stove if you have no other option.${ventilation}`.trim(),
      src: ['S2', 'S3'],
      tags: ['exposure', 'emissions'],
    });
  }
  if (!poorUp) return change(base, { why: NO_CHANGE, src: ['S2'] });
  return change(base, {
    status: 'TRIMMED',
    afterText: `${a.text}, exhaust fan or chimney on`,
    why: `Cooking is an indoor source of particles.${ventilation}`.trim(),
    src: ['S2', 'S3'],
    tags: ['exposure'],
  });
};

const clean: Rule = (a, base, { poorUp }) => {
  if (!poorUp) return change(base, { why: NO_CHANGE, src: ['S2'] });
  const mopOnly = /pocha|mop/i.test(a.text) && !/jhadu|jhaadu|sweep/i.test(a.text);
  if (mopOnly)
    return change(base, { why: 'Wet mopping is what the advisory recommends. Keep it.', src: ['S2'] });
  return change(base, {
    status: 'TRIMMED',
    afterText: /pocha/i.test(a.text) ? 'Wet mop only, skip dry sweeping' : 'Wet mop instead of sweeping',
    why: 'The advisory says wet mop rather than sweep or dry-dust indoors, so dust is not put back in the air.',
    src: ['S2'],
    tags: ['exposure'],
  });
};

const worship: Rule = (a, base, { poorUp }) =>
  change(base, {
    status: poorUp ? 'TRIMMED' : 'KEPT',
    afterText: poorUp ? `${a.text}, no incense or coil smoke in closed rooms` : a.text,
    why: 'The advisory asks you not to burn incense sticks or mosquito coils in closed premises.',
    src: ['S2'],
    tags: poorUp ? ['exposure'] : [],
  });

const school: Rule = (_a, base, { poorUp }) =>
  change(base, {
    why: poorUp
      ? 'School stays. One thing to ask: whether outdoor sports or assembly are on today, since the advisory says avoid outdoor physical exertion. Children under 5 are vulnerable under the advisory.'
      : 'School runs as usual at this level.',
    src: ['S2'],
  });

const fixedOrOther: Rule = (a, base) =>
  a.locked
    ? change(base, {
        status: 'LOCKED',
        why: "You said this can't change, so the rest of the day is planned around it.",
        src: [],
      })
    : change(base, { why: 'Indoor or fixed. Nothing to change.', src: [] });

const RULES: Record<Activity['cat'], Rule> = {
  outdoor,
  commute,
  errand,
  cook,
  clean,
  worship,
  school,
  work: fixedOrOther,
  other: fixedOrOther,
};

export function replan(acts: Activity[], band: Band, hh: Household): PlanItem[] {
  const movableErrands = acts.filter((a) => a.cat === 'errand' && !a.locked);
  const ctx: Context = {
    b: band.i,
    poorUp: band.i >= 3,
    hh,
    errandLeaderId: movableErrands[0]?.id,
    errandNames: movableErrands.map((a) =>
      a.text.replace(/^(go to|going to|jana|jaana)\s+/i, '').toLowerCase(),
    ),
  };
  return acts
    .map((a): PlanItem => {
      const base: PlanItem = {
        id: a.id,
        before: a,
        status: 'KEPT',
        afterMinutes: a.minutes,
        afterText: a.text,
        why: '',
        src: [],
        tags: [],
      };
      return RULES[a.cat](a, base, ctx);
    })
    .sort((x, y) => x.afterMinutes - y.afterMinutes);
}
