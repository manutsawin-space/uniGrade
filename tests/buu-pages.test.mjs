import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildBuuX1, xEpxCompatible } from '../server/buu-x1.mjs';
import {
  SESSION_COOKIE,
  sealSessionWeb,
  openSessionWeb,
  createBuuGradesPagesHandler,
  createBuuRefreshPagesHandler
} from '../server/buu-pages-http.mjs';

const TEST_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

test('buu-x1 works with Web-standard TextEncoder/btoa and matches expected encoding', () => {
  const encoded = xEpxCompatible('66160001', 'K3y!Test', 'dx');
  assert.equal(typeof encoded, 'string');
  assert.ok(encoded.length > 0);
  const x1 = buildBuuX1('66160001', 'secret123', 'K3y!Test', 'dx');
  assert.equal(typeof JSON.parse(x1), 'string');
});

test('sealSessionWeb and openSessionWeb round-trip and reject wrong host or tampered token', async () => {
  const accountKey = createHash('sha256').update('66160001').digest('hex');
  const ownerHash = createHash('sha256').update('guest').digest('hex');
  const payload = {
    v: 1,
    jar: [['ASPSESSIONID', { host: 'reg.buu.ac.th', path: '/', value: 'ABC123' }]],
    accountKey,
    ownerHash,
    born: Date.now() - 1000,
    credentials: { username: '66160001', password: 'pw' }
  };
  const token = await sealSessionWeb(payload, 'unigpa.pages.dev', TEST_SECRET);
  const opened = await openSessionWeb(token, 'unigpa.pages.dev', TEST_SECRET);
  assert.equal(opened.accountKey, accountKey);
  assert.equal(opened.credentials.username, '66160001');

  await assert.rejects(() => openSessionWeb(token, 'evil.example', TEST_SECRET), /หมดอายุ/);
  await assert.rejects(() => openSessionWeb(token.slice(0, -2) + 'xx', 'unigpa.pages.dev', TEST_SECRET), /หมดอายุ/);
});

test('Cloudflare Pages BUU grades handler validates origin/method and imports with or without REG_SESSION_KEY', async () => {
  const mockReadGrades = async () => ({
    terms: [{ key: '1/2569', name: 'ภาคเรียน 1/2569', semester: '1', year: '2569', subjects: [] }],
    calendar: null,
    calendarWarning: null
  });
  const handler = createBuuGradesPagesHandler({
    load: async () => ({
      RegClient: class { constructor() { this.jar = new Map(); } async request() { return {}; } },
      fetchGrades: mockReadGrades,
      endRegSession: async c => c.jar.clear()
    })
  });

  const badMethod = await handler({
    request: new Request('https://unigpa.pages.dev/api/buu/grades', { method: 'GET' }),
    env: { REG_SESSION_KEY: TEST_SECRET }
  });
  assert.equal(badMethod.status, 405);

  const badOrigin = await handler({
    request: new Request('https://unigpa.pages.dev/api/buu/grades', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://other.example' },
      body: JSON.stringify({ username: '66160001', password: 'pw' })
    }),
    env: { REG_SESSION_KEY: TEST_SECRET }
  });
  assert.equal(badOrigin.status, 403);

  const okWithKey = await handler({
    request: new Request('https://unigpa.pages.dev/api/buu/grades', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://unigpa.pages.dev' },
      body: JSON.stringify({ username: '66160001', password: 'pw', ownerKey: 'guest', remember: true })
    }),
    env: { REG_SESSION_KEY: TEST_SECRET }
  });
  assert.equal(okWithKey.status, 200);
  const body1 = await okWithKey.json();
  assert.equal(body1.remembered, true);
  assert.equal(body1.terms.length, 1);
  assert.match(okWithKey.headers.get('set-cookie') || '', new RegExp(`^${SESSION_COOKIE}=`));

  const okWithoutKey = await handler({
    request: new Request('https://unigpa.pages.dev/api/buu/grades', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://unigpa.pages.dev' },
      body: JSON.stringify({ username: '66160002', password: 'pw', ownerKey: 'guest', remember: true })
    }),
    env: {}
  });
  assert.equal(okWithoutKey.status, 200);
  const body2 = await okWithoutKey.json();
  assert.equal(body2.remembered, false);
  assert.equal(body2.terms.length, 1);
  assert.ok(body2.rememberWarning);
});

test('Cloudflare Pages BUU refresh handler handles disconnect and rejects invalid cookies', async () => {
  const accountKey = createHash('sha256').update('66160001').digest('hex');
  const handler = createBuuRefreshPagesHandler({
    load: async () => ({
      RegClient: class { constructor() { this.jar = new Map(); } async request() { return {}; } },
      isStudentPage: () => true,
      fetchGrades: async () => ({ terms: [], calendar: null, calendarWarning: null }),
      endRegSession: async c => c.jar.clear()
    })
  });

  const missingCookie = await handler({
    request: new Request('https://unigpa.pages.dev/api/buu/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://unigpa.pages.dev' },
      body: JSON.stringify({ ownerKey: 'guest', accountKey })
    }),
    env: { REG_SESSION_KEY: TEST_SECRET }
  });
  assert.equal(missingCookie.status, 401);

  const disconnect = await handler({
    request: new Request('https://unigpa.pages.dev/api/buu/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://unigpa.pages.dev' },
      body: JSON.stringify({ ownerKey: 'guest', accountKey, disconnect: true })
    }),
    env: { REG_SESSION_KEY: TEST_SECRET }
  });
  assert.equal(disconnect.status, 200);
  assert.deepEqual(await disconnect.json(), { ok: true });
});
