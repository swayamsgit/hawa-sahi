import test from 'node:test';
import assert from 'node:assert/strict';
import { E, U, hh } from './helpers.mjs';

test('toTime and fromTime round-trip and tolerate bad input', () => {
  for (const m of [0, 5, 60, 7 * 60 + 30, 23 * 60 + 59]) assert.equal(U.fromTime(U.toTime(m)), m);
  assert.equal(U.toTime(24 * 60 + 5), '00:05');
  assert.equal(U.fromTime(''), 0);
  assert.equal(U.fromTime('x:y'), 0);
});
test('usCat labels follow the US EPA breakpoints', () => {
  const cases = [
    [0, 'Good'],
    [50, 'Good'],
    [51, 'Moderate'],
    [100, 'Moderate'],
    [101, 'Unhealthy for sensitive groups'],
    [150, 'Unhealthy for sensitive groups'],
    [151, 'Unhealthy'],
    [200, 'Unhealthy'],
    [201, 'Very unhealthy'],
    [300, 'Very unhealthy'],
    [301, 'Hazardous'],
  ];
  for (const [n, l] of cases) assert.equal(U.usCat(n)[0], l, String(n));
  assert.ok(U.usCat(120)[1] >= 0 && U.usCat(999)[1] <= 5);
});
test('todayStr is YYYY-MM-DD', () => assert.match(U.todayStr(), /^\d{4}-\d{2}-\d{2}$/));
const p = () =>
  E.replan(
    E.parseRoutine("8 am scooter to office, can't change\n5 pm cricket park\n6 pm sabzi"),
    E.BANDS[3],
    hh(),
  );
test('planText names the band and shows moved and kept rows', () => {
  const t = U.planText(E.BANDS[3], p());
  assert.match(t, /^Hawa Sahi plan \(Poor day\)/);
  assert.match(t, /locked/);
  assert.match(t, /->/);
  assert.equal(t.split('\n').length, 4);
});
test('buildIcs is a valid calendar with one event and one reminder per row', () => {
  const ics = U.buildIcs(E.BANDS[3], p(), '2026-11-29');
  const rows = p().length;
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0'));
  assert.ok(ics.endsWith('END:VCALENDAR'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, rows);
  assert.equal((ics.match(/END:VEVENT/g) || []).length, rows);
  assert.equal((ics.match(/BEGIN:VALARM/g) || []).length, rows);
  assert.match(ics, /DTSTART:20261129T\d{6}/);
  assert.match(ics, /TRIGGER:-PT10M/);
  assert.equal(new Set(ics.match(/UID:[^\r]+/g)).size, rows);
});
test('buildIcs escapes commas, semicolons, backslashes and newlines in text', () => {
  const plan = E.replan(
    [{ id: 'x', minutes: 600, text: 'a, b; c\\d', cat: 'other', mode: 'none', locked: false }],
    E.BANDS[1],
    hh(),
  );
  const ics = U.buildIcs(E.BANDS[1], plan, '2026-11-29');
  assert.match(ics, /SUMMARY:a\\, b\\; c\\\\d/);
  assert.ok(!/[^\r]\n/.test(ics), 'no bare newline inside a field');
});
