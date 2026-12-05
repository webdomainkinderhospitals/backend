const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const Module = require('module');
const load = Module._load;
Module._load = function (request) {
  if (request === '../lib/prisma' || request === './prisma') return {};
  return load.apply(this, arguments);
};
const { authRouter } = require('../src/routes/auth');
const { enquiryRouter } = require('../src/routes/enquiries');
const { requireAuth } = require('../src/middleware/auth');
const { enquiryScope, inScope, hospitalName } = require('../src/lib/hospitalScope');
Module._load = load;

// Just enough of Prisma's `where` for these routes: equals, contains
// (insensitive), AND, OR, NOT.
function matches(row, where = {}) {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return cond.every((w) => matches(row, w));
    if (key === 'OR') return cond.some((w) => matches(row, w));
    if (key === 'NOT') return !matches(row, cond);
    if (cond && typeof cond === 'object' && 'contains' in cond) return String(row[key] || '').toLowerCase().includes(cond.contains.toLowerCase());
    return row[key] === cond;
  });
}
function table(rows) {
  return {
    findMany: async ({ where } = {}) => rows.filter((r) => matches(r, where)),
    findUnique: async ({ where }) => rows.find((r) => matches(r, where)) || null,
    create: async ({ data }) => { const row = { id: rows.length + 100, hospital: '', role: 'admin', ...data }; rows.push(row); return row; },
    update: async ({ where, data }) => Object.assign(rows.find((r) => r.id === where.id), data),
    delete: async ({ where }) => rows.splice(rows.findIndex((r) => r.id === where.id), 1),
    groupBy: async ({ where } = {}) => {
      const counts = {};
      for (const r of rows.filter((x) => matches(x, where))) counts[r.status] = (counts[r.status] || 0) + 1;
      return Object.entries(counts).map(([status, n]) => ({ status, _count: { _all: n } }));
    },
  };
}

async function serve() {
  const users = [{ id: 1, email: 'admin@kinder.test', name: 'Main', role: 'admin', hospital: '', passwordHash: await bcrypt.hash('main-pass-123', 4) }];
  const enquiries = [
    { id: 1, hospital: 'Kinder Kochi', status: 'new', name: 'A', phone: '1' },
    { id: 2, hospital: 'Kinder Hospitals Cherthala', status: 'new', name: 'B', phone: '2' },
    { id: 3, hospital: 'Kinder Alappuzha', status: 'contacted', name: 'C', phone: '3' },
    { id: 4, hospital: '', status: 'new', name: 'D', phone: '4' },
  ];
  const db = { adminUser: table(users), enquiry: table(enquiries) };
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRouter(db));
  app.use('/api/enquiries', enquiryRouter(db));
  app.get('/api/settings', requireAuth, (req, res) => res.json({ ok: true }));
  app.use((err, req, res, next) => res.status(500).json({ error: err.message }));
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = (path, { method = 'GET', body, token } = {}) =>
    fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }).then(async (r) => ({ status: r.status, json: await r.json() }));
  const login = async (email, password) => (await call('/auth/login', { method: 'POST', body: { email, password } })).json;
  return { call, login, users, enquiries, close: () => server.close() };
}

test('a hospital is named one way; its enquiries are found by its places', () => {
  assert.equal(hospitalName('kochi'), 'Kochi');
  assert.equal(hospitalName('Bengaluru'), '');
  assert.equal(enquiryScope(''), null);
  assert.ok(inScope('Cherthala', { hospital: 'Kinder Alappuzha' }));
  assert.ok(!inScope('Kochi', { hospital: 'Kinder Kollam' }));
  assert.ok(inScope('', { hospital: 'anything' }));
});

test('the main admin creates a hospital login, which then sees only its hospital', async () => {
  const s = await serve();
  try {
    const main = await s.login('admin@kinder.test', 'main-pass-123');
    assert.equal(main.user.hospital, '');
    const created = await s.call('/auth/hospital-logins', { method: 'POST', token: main.token, body: { hospital: 'cherthala', email: 'Cherthala.Admin@Kinder.test', password: 'a-good-pass' } });
    assert.equal(created.status, 201);
    assert.deepEqual([created.json.email, created.json.hospital, created.json.name], ['cherthala.admin@kinder.test', 'Cherthala', 'Kinder Cherthala']);
    assert.equal(s.users.at(-1).passwordHash.startsWith('$2'), true); // stored hashed, never as typed
    assert.equal((await s.call('/auth/hospital-logins', { method: 'POST', token: main.token, body: { hospital: 'Cherthala', email: 'cherthala.admin@kinder.test', password: 'another-pass' } })).status, 409);
    assert.equal((await s.call('/auth/hospital-logins', { method: 'POST', token: main.token, body: { hospital: 'Bengaluru', email: 'x@kinder.test', password: 'a-good-pass' } })).status, 400);
    assert.equal((await s.call('/auth/hospital-logins', { method: 'POST', token: main.token, body: { hospital: 'Kochi', email: 'k@kinder.test', password: 'short' } })).status, 400);

    const cher = await s.login('cherthala.admin@kinder.test', 'a-good-pass');
    assert.equal(cher.user.hospital, 'Cherthala');
    assert.equal(jwt.decode(cher.token).hospital, 'Cherthala');
    assert.equal((await s.call('/auth/me', { token: cher.token })).json.user.hospital, 'Cherthala');

    // its own hospital's requests (the Alappuzha clinic is Cherthala's), with counts to match
    const list = await s.call('/enquiries', { token: cher.token });
    assert.deepEqual(list.json.items.map((e) => e.id).sort(), [2, 3]);
    assert.deepEqual(list.json.counts, { new: 1, contacted: 1, confirmed: 0, closed: 0 });
    assert.equal((await s.call('/enquiries?q=Kochi', { token: cher.token })).json.items.length, 0); // a search stays inside the hospital
    assert.equal((await s.call('/enquiries?q=Kochi', { token: main.token })).json.items.length, 1);
    // the main admin still sees everything
    assert.equal((await s.call('/enquiries', { token: main.token })).json.items.length, 4);

    // works its own requests; another hospital's is not there; only the main admin deletes
    assert.equal((await s.call('/enquiries/2', { method: 'PATCH', token: cher.token, body: { status: 'contacted' } })).status, 200);
    assert.equal((await s.call('/enquiries/1', { method: 'PATCH', token: cher.token, body: { status: 'closed' } })).status, 404);
    assert.equal(s.enquiries[0].status, 'new');
    assert.equal((await s.call('/enquiries/2', { method: 'DELETE', token: cher.token })).status, 403);

    // nothing else in the admin opens for it, the logins list included
    assert.equal((await s.call('/settings', { token: cher.token })).status, 403);
    assert.equal((await s.call('/auth/hospital-logins', { token: cher.token })).status, 403);
    assert.equal((await s.call('/settings', { token: main.token })).status, 200);
  } finally { s.close(); }
});

test('a hospital login changes its own password; the main admin can reset or remove it, never a main account', async () => {
  const s = await serve();
  try {
    const main = await s.login('admin@kinder.test', 'main-pass-123');
    const { json: kochi } = await s.call('/auth/hospital-logins', { method: 'POST', token: main.token, body: { hospital: 'Kochi', email: 'kochi@kinder.test', password: 'first-pass-1' } });
    const k = await s.login('kochi@kinder.test', 'first-pass-1');
    assert.equal((await s.call('/auth/change-password', { method: 'POST', token: k.token, body: { currentPassword: 'first-pass-1', newPassword: 'second-pass-2' } })).status, 200);
    assert.ok((await s.login('kochi@kinder.test', 'second-pass-2')).token);

    assert.equal((await s.call(`/auth/hospital-logins/${kochi.id}`, { method: 'PATCH', token: main.token, body: { password: 'reset-pass-3' } })).status, 200);
    assert.ok((await s.login('kochi@kinder.test', 'reset-pass-3')).token);
    assert.equal((await s.call('/auth/hospital-logins/1', { method: 'PATCH', token: main.token, body: { password: 'hijack-pass' } })).status, 404);
    assert.equal((await s.call('/auth/hospital-logins/1', { method: 'DELETE', token: main.token })).status, 404);
    const listed = await s.call('/auth/hospital-logins', { token: main.token });
    assert.deepEqual(listed.json.users.map((u) => u.email), ['kochi@kinder.test']);
    assert.deepEqual(listed.json.hospitals, ['Kochi', 'Cherthala', 'Aranmula', 'Kollam']);
    assert.equal((await s.call(`/auth/hospital-logins/${kochi.id}`, { method: 'DELETE', token: main.token })).status, 200);
    assert.equal((await s.login('kochi@kinder.test', 'reset-pass-3')).token, undefined);
  } finally { s.close(); }
});
