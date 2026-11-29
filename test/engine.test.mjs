import test from 'node:test';
import assert from 'node:assert/strict';
import { E, hh } from './helpers.mjs';

const plan = (text, band, h = hh()) => E.replan(E.parseRoutine(text), E.BANDS[band], h);
const only = (text, band, h) => plan(text, band, h)[0];

test.describe('bandFromReading', () => {
  test('maps every published band edge to the right band', () => {
    const cases = [
      [0, 'Good'],
      [50, 'Good'],
      [51, 'Satisfactory'],
      [100, 'Satisfactory'],
      [101, 'Moderate'],
      [200, 'Moderate'],
      [201, 'Poor'],
      [300, 'Poor'],
      [301, 'Very Poor'],
      [400, 'Very Poor'],
      [401, 'Severe'],
      [500, 'Severe'],
    ];
    for (const [n, name] of cases) assert.equal(E.bandFromReading(n).name, name, `reading ${n}`);
  });
  test('a decimal between two whole-number ranges still lands in a band', () => {
    assert.equal(E.bandFromReading(50.5).name, 'Satisfactory');
  });
  test('rejects readings outside 0 to 500 and non-numbers', () => {
    for (const n of [-1, 501, NaN, Infinity, undefined]) assert.equal(E.bandFromReading(n), null);
  });
  test('band ranges are contiguous and ordered', () => {
    E.BANDS.forEach((b, i) => {
      assert.equal(b.i, i);
      if (i) assert.equal(b.lo, E.BANDS[i - 1].hi + 1);
    });
  });
});

test.describe('fmt', () => {
  test('formats 12 hour clock edges', () => {
    assert.equal(E.fmt(0), '12 am');
    assert.equal(E.fmt(12 * 60), '12 pm');
    assert.equal(E.fmt(13 * 60 + 5), '1:05 pm');
    assert.equal(E.fmt(7 * 60 + 30), '7:30 am');
    assert.equal(E.fmt(24 * 60), '12 am');
  });
});

test.describe('classify', () => {
  const c = (t) => E.classify(t);
  test('travel modes', () => {
    assert.equal(c('scooter to office').mode, 'two');
    assert.equal(c('drive to work').mode, 'car');
    assert.equal(c('metro to college').mode, 'transit');
    assert.equal(c('auto to school').mode, 'auto');
    assert.equal(c('walk to market').mode, 'walk');
    assert.equal(c('lunch').mode, 'none');
  });
  test('"local market" is an errand, not a train', () => {
    assert.equal(c('local market').mode, 'none');
    assert.equal(c('local train to office').mode, 'transit');
  });
  test('categories', () => {
    assert.equal(c('kids ka cricket park mein').cat, 'outdoor');
    assert.equal(c('sabzi aur chemist').cat, 'errand');
    assert.equal(c('lunch cooking').cat, 'cook');
    assert.equal(c('jhadu pocha').cat, 'clean');
    assert.equal(c('agarbatti and puja').cat, 'worship');
    assert.equal(c('school drop-off').cat, 'school');
    assert.equal(c('team meeting').cat, 'work');
    assert.equal(c('nap').cat, 'other');
  });
  test('locking phrases in English and Hinglish', () => {
    for (const t of [
      "can't change",
      'cannot change',
      'mandatory',
      'zaroori hai',
      'nahi badal sakta',
      'must attend',
    ])
      assert.equal(c('office ' + t).locked, true, t);
    assert.equal(c('mustard shopping').locked, false);
  });
  test('work-related outdoor words stay out of the outdoor category', () => {
    assert.notEqual(c('office park meeting').cat, 'outdoor');
  });
});

test.describe('parseRoutine', () => {
  test('reads am/pm, 24h-style and Hinglish day words', () => {
    const a = E.parseRoutine(
      '8 am scooter to office\nshaam 5 baje cricket\nsubah 7 baje jhadu\nraat 9 baje khana\n10:30 pm sleep',
    );
    const by = Object.fromEntries(a.map((x) => [x.text.split(' ')[0].toLowerCase(), x.minutes]));
    assert.equal(by.scooter, 8 * 60);
    assert.equal(by.cricket, 17 * 60);
    assert.equal(by.jhadu, 7 * 60);
    assert.equal(by.khana, 21 * 60);
    assert.equal(by.sleep, 22 * 60 + 30);
  });
  test('12 am and 12 pm', () => {
    const a = E.parseRoutine('12 am night shift\n12 pm lunch');
    assert.deepEqual(
      a.map((x) => x.minutes),
      [0, 12 * 60],
    );
  });
  test('flags a guessed am/pm and does not flag an explicit one', () => {
    const [g] = E.parseRoutine('5 cricket');
    assert.equal(g.guessed, true);
    assert.equal(g.minutes, 17 * 60);
    const [k] = E.parseRoutine('5 pm cricket');
    assert.equal(k.guessed, undefined);
  });
  test('splits on newline, semicolon and "phir"', () => {
    assert.equal(E.parseRoutine('8 am a; 9 am b phir 10 am c\n11 am d').length, 4);
  });
  test('a line with no time inherits the previous time, or 9 am first', () => {
    const a = E.parseRoutine('walk in park');
    assert.equal(a[0].minutes, 9 * 60);
    const b = E.parseRoutine('3 pm chemist\nsabzi');
    assert.equal(b[1].minutes, 15 * 60);
  });
  test('output is sorted by time and ids are unique', () => {
    const a = E.parseRoutine('9 pm c\n7 am a\n1 pm b');
    assert.deepEqual(
      a.map((x) => x.minutes),
      [7 * 60, 13 * 60, 21 * 60],
    );
    assert.equal(new Set(a.map((x) => x.id)).size, 3);
  });
  test('empty and whitespace-only input give no activities', () => {
    assert.deepEqual(E.parseRoutine(''), []);
    assert.deepEqual(E.parseRoutine('  \n ; '), []);
  });
  test('capitalises the label and strips the time words', () => {
    assert.equal(E.parseRoutine('8 am scooter to office')[0].text, 'Scooter to office');
  });
  test('out-of-range hours do not produce NaN', () => {
    for (const a of E.parseRoutine('99 office')) assert.ok(Number.isFinite(a.minutes));
  });
});

test.describe('replan: outdoor', () => {
  const play = 'shaam 5 baje kids ka cricket park mein';
  test('Good keeps it', () => assert.equal(only(play, 0).status, 'KEPT'));
  test('Satisfactory trims only for vulnerable households', () => {
    assert.equal(only(play, 1).status, 'KEPT');
    assert.equal(only(play, 1, hh({ vulnerable: true })).status, 'TRIMMED');
  });
  test('Moderate trims for everyone but moves for vulnerable households', () => {
    assert.equal(only(play, 2).status, 'TRIMMED');
    assert.equal(only(play, 2, hh({ vulnerable: true })).status, 'MOVED');
  });
  test('Poor and worse moves it indoors with a matching game', () => {
    for (const b of [3, 4, 5]) assert.match(only(play, b).afterText, /Indoor game/);
    assert.match(only('6 am jog in park', 3).afterText, /yoga/);
  });
  test('a locked outdoor item is kept and told to keep it short', () => {
    const p = only("5 pm football ground, can't change", 4);
    assert.equal(p.status, 'LOCKED');
    assert.match(p.why, /short and light/);
    assert.equal(only("5 pm football ground, can't change", 2).status, 'LOCKED');
  });
});

test.describe('replan: commute', () => {
  const ride = '8 am scooter to office';
  test('no change below Poor', () => assert.equal(only(ride, 2).status, 'KEPT'));
  test('swaps to metro or bus when transit exists', () => {
    const p = only(ride, 3, hh({ transit: true }));
    assert.equal(p.status, 'SWAPPED');
    assert.deepEqual(p.tags, ['emissions']);
  });
  test('without transit it keeps the trip and gives trip advice, no swap', () => {
    const p = only(ride, 3);
    assert.equal(p.status, 'KEPT');
    assert.match(p.why, /No swap offered/);
  });
  test('car trips mention AC recirculation', () =>
    assert.match(only('8 am drive to office', 3).afterText, /re-circulate/));
  test('Very Poor with work from home swaps to WFH, Poor does not', () => {
    assert.equal(only(ride, 4, hh({ wfh: true })).afterText, 'Work from home today');
    assert.notEqual(only(ride, 3, hh({ wfh: true })).afterText, 'Work from home today');
  });
  test('a locked commute stays', () =>
    assert.equal(
      only("8 am scooter to office, can't change", 5, hh({ transit: true, wfh: true })).status,
      'LOCKED',
    ));
});

test.describe('replan: errands, cooking, cleaning, worship, school', () => {
  test('errands batch into one midday trip', () => {
    const p = plan('9 am sabzi\n6 pm chemist', 3);
    assert.equal(p.length, 2);
    assert.ok(p.every((x) => x.afterMinutes === 13 * 60));
    assert.ok(p.some((x) => /One midday trip/.test(x.afterText)));
    assert.ok(p.some((x) => x.afterText === 'Folded into the midday trip'));
  });
  test('a locked errand is left where it is', () => {
    const p = plan("6 pm sabzi, can't change\n9 am chemist", 3);
    const s = p.find((x) => /Sabzi/i.test(x.before.text));
    assert.equal(s.status, 'LOCKED');
    assert.equal(s.afterMinutes, 18 * 60);
  });
  test('errands unchanged when air is fine', () => assert.equal(only('9 am sabzi', 1).status, 'KEPT'));
  test('cooking: fan at Poor, nothing at Good, fuel advice for biomass at any band', () => {
    assert.match(only('1 pm lunch cooking', 3).afterText, /exhaust fan/);
    assert.equal(only('1 pm lunch cooking', 0).status, 'KEPT');
    const b = only('1 pm lunch cooking', 0, hh({ biomass: true }));
    assert.equal(b.status, 'TRIMMED');
    assert.match(b.afterText, /gas or electric/);
    assert.equal(only('1 pm lakdi ke chulhe pe khana', 0).status, 'TRIMMED');
  });
  test('cooking in morning or late evening says keep windows shut; midday allows 12 to 4', () => {
    assert.match(only('8 pm dinner banana', 3).why, /doors and windows shut/);
    assert.match(only('1 pm lunch cooking', 3).why, /between 12 and 4/);
  });
  test('cleaning: sweeping becomes wet mop, mopping is kept', () => {
    assert.match(only('7 am jhadu', 3).afterText, /Wet mop/);
    assert.equal(only('7 am pocha', 3).status, 'KEPT');
    assert.equal(only('7 am jhadu', 0).status, 'KEPT');
  });
  test('worship: no incense in closed rooms at Poor and worse only', () => {
    assert.match(only('7 am agarbatti puja', 3).afterText, /no incense/);
    assert.equal(only('7 am agarbatti puja', 1).status, 'KEPT');
  });
  test('school stays, with a question about outdoor sports on poor days', () => {
    assert.equal(only('7 am school drop-off', 4).status, 'KEPT');
    assert.match(only('7 am school drop-off', 4).why, /outdoor sports/);
  });
  test('fixed work is kept; a locked "other" activity is LOCKED', () => {
    assert.equal(only('9 am office meeting', 5).status, 'KEPT');
    assert.equal(only("9 am nap, can't change", 5).status, 'LOCKED');
  });
});

test.describe('replan: invariants over every band and household', () => {
  const households = [
    hh(),
    hh({ vulnerable: true }),
    hh({ wfh: true, transit: true }),
    hh({ vulnerable: true, wfh: true, transit: true, biomass: true }),
  ];
  const texts = [
    E.SAMPLE,
    "8 am scooter to office, can't change\n5 pm football ground\n6 pm sabzi",
    '7 am jhadu\n8 am agarbatti puja\n1 pm lunch cooking',
  ];
  test('every row has a reason, valid status, valid sources and sorted times', () => {
    for (const t of texts)
      for (let b = 0; b < 6; b++)
        for (const h of households) {
          const p = E.replan(E.parseRoutine(t), E.BANDS[b], h);
          assert.equal(p.length, E.parseRoutine(t).length);
          p.forEach((r, i) => {
            assert.ok(r.why.length > 0, 'reason');
            assert.ok(['KEPT', 'MOVED', 'SWAPPED', 'TRIMMED', 'LOCKED'].includes(r.status));
            r.src.forEach((s) => assert.ok(E.SOURCES[s], 'source ' + s));
            if (i) assert.ok(p[i - 1].afterMinutes <= r.afterMinutes);
          });
        }
  });
  test('a locked activity never changes time and never becomes MOVED or SWAPPED', () => {
    for (let b = 0; b < 6; b++)
      for (const h of households) {
        for (const r of E.replan(
          E.parseRoutine(
            "8 am scooter to office, can't change\n5 pm football, can't change\n6 pm sabzi, can't change",
          ),
          E.BANDS[b],
          h,
        )) {
          assert.equal(r.status === 'LOCKED' || r.status === 'KEPT', true, `${r.before.text} at band ${b}`);
          assert.equal(r.afterMinutes, r.before.minutes);
        }
      }
  });
  test('replan does not mutate its input', () => {
    const a = E.parseRoutine(E.SAMPLE);
    const copy = JSON.stringify(a);
    E.replan(a, E.BANDS[5], hh({ vulnerable: true }));
    assert.equal(JSON.stringify(a), copy);
  });
  test('exposure and emissions are tracked separately', () => {
    const r = only('8 am scooter to office', 3, hh({ transit: true }));
    assert.deepEqual(r.tags, ['emissions']);
    assert.deepEqual(only('5 pm football ground', 4).tags, ['exposure']);
  });
  test('a clean-air day changes nothing', () => {
    assert.ok(
      E.replan(E.parseRoutine(E.SAMPLE), E.BANDS[0], hh())
        .filter((p) => p.status !== 'LOCKED')
        .every((p) => p.status === 'KEPT' || p.status === 'TRIMMED'),
    );
  });
});

test.describe('homeHacks and summarize', () => {
  test('tips scale with the band', () => {
    assert.equal(E.homeHacks(E.BANDS[0], hh()).length, 1);
    assert.equal(E.homeHacks(E.BANDS[2], hh()).length, 1);
    assert.ok(E.homeHacks(E.BANDS[4], hh()).length >= 6);
  });
  test('vulnerable household gets an extra tip only on Poor or worse', () => {
    assert.equal(
      E.homeHacks(E.BANDS[4], hh({ vulnerable: true })).length,
      E.homeHacks(E.BANDS[4], hh()).length + 1,
    );
    assert.equal(
      E.homeHacks(E.BANDS[1], hh({ vulnerable: true })).length,
      E.homeHacks(E.BANDS[1], hh()).length,
    );
  });
  test('every tip cites a known source', () => {
    for (const b of E.BANDS)
      for (const t of E.homeHacks(b, hh({ vulnerable: true }))) assert.ok(E.SOURCES[t.src]);
  });
  test('summary counts add up', () => {
    const p = plan(E.SAMPLE, 4, hh({ vulnerable: true, transit: true }));
    const s = E.summarize(p);
    assert.equal(s.total, p.length);
    assert.equal(s.moved + s.swapped + s.trimmed + s.kept + s.locked, s.total);
    assert.equal(s.exposure, p.filter((x) => x.tags.includes('exposure')).length);
  });
  test('summary of an empty plan is all zeros', () =>
    assert.deepEqual(E.summarize([]), {
      total: 0,
      moved: 0,
      swapped: 0,
      trimmed: 0,
      kept: 0,
      locked: 0,
      exposure: 0,
      emissions: 0,
    }));
});

test('sources point to official https URLs', () => {
  for (const s of Object.values(E.SOURCES)) assert.match(s.url, /^https:\/\//);
});
