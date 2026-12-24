import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

import { isCollegeDemo, isSyntheticDemo } from '../src/services/studentJourney.js';
import { authSession } from '../src/services/auth.js';

const validSessionPayload = () => ({
  account: {
    account_id: '11111111-1111-4111-8111-111111111111',
    email: 'demo-student@example.test',
  },
  idle_expires_at: new Date(Date.now() + 60_000).toISOString(),
  absolute_expires_at: new Date(Date.now() + 3600_000).toISOString(),
});

test('isCollegeDemo activates only for explicit college-demo mode', () => {
  assert.equal(isCollegeDemo('college-demo'), true);
  assert.equal(isCollegeDemo('synthetic'), false);
  assert.equal(isCollegeDemo(undefined), false);
  assert.equal(isCollegeDemo(''), false);
  assert.equal(isSyntheticDemo('college-demo'), false);
});

test('authSession.restore in college-demo retries cold-start 503 and authenticates without login', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    if (calls < 2) {
      return new Response(JSON.stringify({ detail: 'Starting' }), { status: 503 });
    }
    return new Response(JSON.stringify(validSessionPayload()), { status: 200 });
  });

  await authSession.restore({ demoMode: true, maxAttempts: 3, retryDelayMs: 5 });
  const snap = authSession.getSnapshot();
  assert.equal(calls, 2);
  assert.equal(snap.status, 'authenticated');
  assert.equal(snap.account?.email, 'demo-student@example.test');
});

test('authSession.restore in college-demo fails closed to unavailable on 401 (no auth bypass)', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    new Response(JSON.stringify({ detail: 'Not authenticated' }), { status: 401 })
  );

  await authSession.restore({ demoMode: true, maxAttempts: 3, retryDelayMs: 5 });
  const snap = authSession.getSnapshot();
  assert.equal(snap.status, 'unavailable');
  assert.equal(snap.account, null);
  assert.match(snap.error, /not enabled/i);
});

test('authSession.restore in production mode transitions to anonymous Login on 401 without retries', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(JSON.stringify({ detail: 'Not authenticated' }), { status: 401 });
  });

  await authSession.restore({ demoMode: false });
  const snap = authSession.getSnapshot();
  assert.equal(calls, 1);
  assert.equal(snap.status, 'anonymous');
  assert.equal(snap.account, null);
});

test('App.jsx never renders Login in College Demo Mode and preserves Login for production', async () => {
  const appSource = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8');
  assert.match(appSource, /collegeDemo && session\.status !== 'authenticated'/);
  assert.match(appSource, /if \(session\.status !== 'authenticated'\) return <Login notice=\{session\.error\} \/>;/);
});
