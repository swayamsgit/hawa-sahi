import test from 'node:test'; import assert from 'node:assert/strict';
import { build } from 'esbuild';
await build({ entryPoints: ['src/engine.ts'], bundle: true, format: 'esm', outfile: 'test/.engine.mjs', logLevel: 'silent' });
const E = await import('./.engine.mjs');
const hh = { vulnerable: false, wfh: false, transit: false, biomass: false };
test('parses a Hinglish routine into timed activities', () => {
  const a = E.parseRoutine('shaam 5 baje kids ka cricket park mein');
  assert.equal(a.length, 1); assert.equal(a[0].cat, 'outdoor'); assert.equal(a[0].minutes, 17 * 60);
});
test('six AQI bands exist and map readings in order', () => {
  assert.equal(E.BANDS.length, 6);
  const lo = E.bandFromReading(40), hi = E.bandFromReading(450);
  assert.ok(lo && hi && lo.i < hi.i);
});
test('a locked activity is never moved', () => {
  const acts = E.parseRoutine('8 am scooter to office, can\'t change');
  const plan = E.replan(acts, E.BANDS[5], hh);
  assert.ok(plan.some(p => p.status === 'LOCKED'));
});
test('every plan row carries a reason', () => {
  const plan = E.replan(E.parseRoutine(E.SAMPLE), E.BANDS[4], hh);
  assert.ok(plan.length > 0);
  for (const p of plan) assert.ok(p.why && p.why.length > 0);
});
