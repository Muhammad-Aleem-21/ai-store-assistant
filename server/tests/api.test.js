// Boot-level checks that do not need a database: routing and auth guards.
const test = require('node:test');
const assert = require('node:assert');

process.env.JWT_SECRET = 'test-secret';
const app = require('../server');

let server;
let base;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const get = (path, headers = {}) => fetch(base + path, { headers });

test('health endpoint is public', async () => {
  const res = await get('/api/health');
  assert.strictEqual(res.status, 200);
});

for (const path of ['/api/products', '/api/ai/status', '/api/ai-results', '/api/dashboard', '/api/auth/me']) {
  test(`${path} requires a login`, async () => {
    const res = await get(path);
    assert.strictEqual(res.status, 401);
  });
}

test('a forged token is rejected', async () => {
  const res = await get('/api/products', { Authorization: 'Bearer not.a.real.token' });
  assert.strictEqual(res.status, 401);
});

test('AI generation endpoints require a login', async () => {
  for (const p of ['description', 'recommendations', 'inventory', 'faq', 'insights']) {
    const res = await fetch(`${base}/api/ai/${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.strictEqual(res.status, 401, p);
  }
});

test('unknown API routes return JSON 404', async () => {
  const res = await get('/api/nope');
  assert.strictEqual(res.status, 404);
  assert.match((await res.json()).message, /Not found/);
});

test('invalid JSON body gives a 400, not a crash', async () => {
  const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  assert.strictEqual(res.status, 400);
});
