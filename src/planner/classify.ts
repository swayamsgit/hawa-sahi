import type { Cat, Mode } from './types';

const MODE_RULES: [Mode, RegExp][] = [
  ['two', /scooter|activa|bike|motorcycle|two.?wheeler|moped/],
  ['car', /\bcar\b|drive|driving|\bcab\b|taxi/],
  ['transit', /metro|\bbus\b|train|local (train|bus)/],
  ['auto', /\bauto\b|rickshaw|rikshaw/],
  ['walk', /\bwalk/],
];

const LOCK_PHRASES =
  /can'?t change|cannot change|can not change|fixed|mandatory|compulsory|zaroori|nahi badal|nahi ho sakta|\bmust\b|no choice|has to|hona hi/;

const COMMUTE_WORDS = /commute|nikal|jaana|jana\b|\bto work|\bto office|\bto college|travel/;

const OUTDOOR_WORDS =
  /cricket|football|badminton|park|jog|\brun\b|running|sair|playground|ground|cycling|khel|\bplay\b|evening walk|morning walk|\bwalk\b/;

// Order matters: the first matching rule wins.
const CATEGORY_RULES: [Cat, (t: string) => boolean][] = [
  ['school', (t) => /school|drop.?off|pick.?up|bachch|bacch|kids? to|tuition/.test(t)],
  [
    'errand',
    (t) =>
      /market|sabzi|sabji|mandi|kirana|grocer|chemist|dawai|medical store|shopping|bazaar|bazar|errand|vegetable/.test(
        t,
      ),
  ],
  ['outdoor', (t) => OUTDOOR_WORDS.test(t) && !/office|work|school/.test(t)],
  [
    'cook',
    (t) =>
      /cook|khana|khaana|dinner|lunch|breakfast|nashta|chulha|tandoor|roti|tadka|tiffin/.test(t) &&
      !/out|restaurant|order/.test(t),
  ],
  ['clean', (t) => /jhadu|jhaadu|sweep|safai|clean|mop|pocha|dusting/.test(t)],
  ['worship', (t) => /agarbatti|incense|dhoop|mosquito coil|puja|pooja|aarti/.test(t)],
];

/** Guesses the kind of activity, how the family travels, and whether they said it cannot change. */
export function classify(text: string): { cat: Cat; mode: Mode; locked: boolean } {
  const t = text.toLowerCase();
  const mode = MODE_RULES.find(([, re]) => re.test(t))?.[0] ?? 'none';
  const locked = LOCK_PHRASES.test(t);
  const matched = CATEGORY_RULES.find(([, test]) => test(t))?.[0];
  if (matched) return { cat: matched, mode, locked };
  if (mode !== 'none' || COMMUTE_WORDS.test(t)) return { cat: 'commute', mode, locked };
  if (/office|work|meeting|college|class|desk|shift/.test(t)) return { cat: 'work', mode, locked };
  return { cat: 'other', mode, locked };
}
