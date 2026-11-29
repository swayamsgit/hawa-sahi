import test from 'node:test';
import assert from 'node:assert/strict';
import { A, stubFetch, jsonResponse } from './helpers.mjs';

test('aiAvailable is true only when the server says enabled', async () => {
  let stub = stubFetch(() => jsonResponse({ enabled: true }));
  assert.equal(await A.aiAvailable(), true);
  stub.restore();
  stub = stubFetch(() => jsonResponse({ enabled: false }));
  assert.equal(await A.aiAvailable(), false);
  stub.restore();
  stub = stubFetch(() => jsonResponse({}, 500));
  assert.equal(await A.aiAvailable(), false);
  stub.restore();
  stub = stubFetch(() => {
    throw new Error('offline');
  });
  assert.equal(await A.aiAvailable(), false);
  stub.restore();
});

test('readRoutineWithAI posts the text, adds ids and sorts by time', async () => {
  const stub = stubFetch(() =>
    jsonResponse({
      activities: [
        { minutes: 600, text: 'Office', cat: 'work', mode: 'none', locked: true },
        { minutes: 420, text: 'Jhadu', cat: 'clean', mode: 'none' },
      ],
    }),
  );
  try {
    const acts = await A.readRoutineWithAI('/api', 'routine text');
    assert.deepEqual(
      acts.map((a) => a.text),
      ['Jhadu', 'Office'],
    );
    assert.deepEqual(
      acts.map((a) => a.locked),
      [false, true],
    );
    assert.ok(acts.every((a) => /^g\d-[a-z0-9]+$/.test(a.id)));
    assert.equal(stub.calls[0].url, '/api/read');
    assert.deepEqual(JSON.parse(stub.calls[0].init.body), { text: 'routine text' });
  } finally {
    stub.restore();
  }
});

test('readRoutineWithAI turns server errors into readable messages', async () => {
  for (const [status, message] of [
    [502, 'GenAI is unavailable right now.'],
    [503, 'GenAI is unavailable right now.'],
    [429, 'GenAI request failed (429).'],
  ]) {
    const stub = stubFetch(() => jsonResponse({}, status));
    try {
      await assert.rejects(A.readRoutineWithAI('/api', 'x'), { message });
    } finally {
      stub.restore();
    }
  }
});

test('readRoutineWithAI rejects a response with no activities array', async () => {
  const stub = stubFetch(() => jsonResponse({ activities: 'nope' }));
  try {
    await assert.rejects(A.readRoutineWithAI('/api', 'x'), { message: 'GenAI returned no routine.' });
  } finally {
    stub.restore();
  }
});

test('explainWithAI sends only rows that have a reason and returns the rewrites', async () => {
  const stub = stubFetch(() => jsonResponse({ rewrites: { a: 'calm words' } }));
  try {
    const plan = [
      { id: 'a', why: 'Reason A' },
      { id: 'b', why: '' },
    ];
    assert.deepEqual(await A.explainWithAI('/api', plan, 'sample'), { a: 'calm words' });
    assert.deepEqual(JSON.parse(stub.calls[0].init.body), {
      sample: 'sample',
      items: [{ id: 'a', why: 'Reason A' }],
    });
  } finally {
    stub.restore();
  }
});

test('explainWithAI returns an empty map when the server sends none', async () => {
  const stub = stubFetch(() => jsonResponse({}));
  try {
    assert.deepEqual(await A.explainWithAI('/api', [], 's'), {});
  } finally {
    stub.restore();
  }
});
