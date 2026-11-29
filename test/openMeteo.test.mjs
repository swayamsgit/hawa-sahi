import test from 'node:test';
import assert from 'node:assert/strict';
import { M, stubFetch, jsonResponse } from './helpers.mjs';

const place = { name: 'Bhubaneswar', admin1: 'Odisha', country: 'India', latitude: 20.27, longitude: 85.84 };
const hourly = (n) => ({
  time: Array.from({ length: n }, (_, i) => `2026-11-30T${String(i % 24).padStart(2, '0')}:00`),
  us_aqi: Array.from({ length: n }, (_, i) => 100 + i),
});

test('placeLabel joins the parts that exist', () => {
  assert.equal(M.placeLabel(place), 'Bhubaneswar, Odisha, India');
  assert.equal(M.placeLabel({ name: 'Delhi' }), 'Delhi');
});

test('device locations are labelled with rounded coordinates and recognised', () => {
  const p = M.deviceLocation(20.2712, 85.8399);
  assert.equal(p.name, 'Your location (20.27, 85.84)');
  assert.ok(M.isDeviceLocation(p.name));
  assert.ok(!M.isDeviceLocation('Delhi'));
});

test('shapeLive throws when both responses are empty', () => {
  assert.throws(() => M.shapeLive(place, {}, {}), /No data came back/);
});

test('shapeLive merges air and weather and starts the hours at the current hour', () => {
  const live = M.shapeLive(
    place,
    { current: { time: '2026-11-30T05:15', us_aqi: 154, pm2_5: 60, pm10: 90 }, hourly: hourly(48) },
    {
      current: {
        time: '2026-11-30T05:30',
        temperature_2m: 22,
        apparent_temperature: 21,
        relative_humidity_2m: 55,
        weather_code: 3,
        wind_speed_10m: 7,
      },
    },
  );
  assert.equal(live.place, 'Bhubaneswar, Odisha, India');
  assert.equal(live.at, '2026-11-30T05:30');
  assert.deepEqual([live.aqi, live.pm25, live.pm10], [154, 60, 90]);
  assert.deepEqual([live.temp, live.feels, live.hum, live.wind, live.code], [22, 21, 55, 7, 3]);
  assert.equal(live.hours.length, 24);
  assert.equal(live.hours[0].t, '2026-11-30T05:00');
});

test('shapeLive drops hours with no value and tolerates missing fields', () => {
  const air = {
    current: { time: '2026-11-30T00:00' },
    hourly: { time: ['2026-11-30T00:00', '2026-11-30T01:00'], us_aqi: [null, 80] },
  };
  const live = M.shapeLive(place, air, {});
  assert.deepEqual(live.hours, [{ t: '2026-11-30T01:00', v: 80 }]);
  assert.deepEqual([live.aqi, live.temp, live.code], [null, null, null]);
  assert.equal(live.at, '2026-11-30T00:00');
});

test('fetchLive calls both Open-Meteo hosts with the place coordinates', async () => {
  const stub = stubFetch((url) =>
    jsonResponse(
      url.includes('air-quality')
        ? { current: { us_aqi: 90 }, hourly: hourly(3) }
        : { current: { temperature_2m: 20 } },
    ),
  );
  try {
    const live = await M.fetchLive(place);
    assert.equal(live.aqi, 90);
    assert.equal(live.temp, 20);
    assert.equal(stub.calls.length, 2);
    for (const c of stub.calls) assert.match(c.url, /latitude=20\.27&longitude=85\.84&timezone=auto/);
    assert.ok(stub.calls.some((c) => c.url.startsWith('https://air-quality-api.open-meteo.com/')));
    assert.ok(stub.calls.some((c) => c.url.startsWith('https://api.open-meteo.com/')));
  } finally {
    stub.restore();
  }
});

test('searchPlaces encodes the name and returns an empty list when nothing matches', async () => {
  const stub = stubFetch((url) => jsonResponse(url.includes('Nowhere') ? {} : { results: [place] }));
  try {
    assert.deepEqual(await M.searchPlaces(' New Delhi '), [place]);
    assert.match(stub.calls[0].url, /name=New%20Delhi&count=5/);
    assert.deepEqual(await M.searchPlaces('Nowhere'), []);
  } finally {
    stub.restore();
  }
});
