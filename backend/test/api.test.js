import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { addDays, getAvailability, localNow, normalisePhone } from '../src/bookings.js';
import { openDb } from '../../db/index.js';

const tomorrow = addDays(localNow().date, 1);

// High limits, so that only the rate limit tests run into them.
const open = { windowMs: 60_000, limit: 1000 };
const noLimits = { api: open, attempts: open, bookings: open, manage: open };

async function start(t, limits = noLimits) {
  const server = createApp(openDb(':memory:'), { limits }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}/api`;
  return async (path, body) => {
    const res = await fetch(
      base + path,
      body && {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      },
    );
    return { status: res.status, headers: res.headers, data: await res.json() };
  };
}

const booking = (n, extra = {}) => ({
  date: tomorrow,
  time: '19:00',
  guests: 2,
  name: `Guest ${n}`,
  phone: `98765${String(n).padStart(5, '0')}`,
  ...extra,
});

test('menu is seeded', async (t) => {
  const api = await start(t);
  const { status, data } = await api('/menu');
  assert.equal(status, 200);
  assert.ok(data.length > 20);
  assert.equal(typeof data[0].veg, 'boolean');
});

test('assigns the smallest table that fits and never double books', async (t) => {
  const api = await start(t);
  const first = await api('/bookings', booking(1, { guests: 6 }));
  assert.equal(first.status, 201);
  assert.equal(first.data.table, 'T7');
  assert.equal((await api('/bookings', booking(2, { guests: 6 }))).data.table, 'T8');

  assert.equal((await api('/bookings', booking(3, { guests: 6 }))).status, 409);
  // 20:00 overlaps the 19:00 sitting; 20:30 starts as it ends.
  assert.equal((await api('/bookings', booking(4, { guests: 6, time: '20:00' }))).status, 409);
  assert.equal((await api('/bookings', booking(5, { guests: 6, time: '20:30' }))).status, 201);
});

test('availability shows full slots', async (t) => {
  const api = await start(t);
  for (let n = 1; n <= 8; n++) await api('/bookings', booking(n));
  const { data } = await api(`/availability?date=${tomorrow}&guests=2`);
  const at = (time) => data.find((s) => s.time === time).available;
  assert.equal(at('19:00'), false);
  assert.equal(at('20:00'), false);
  assert.equal(at('20:30'), true);
  assert.equal(at('12:00'), true);
  assert.deepEqual(
    data.map((s) => s.time),
    ['12:00', '12:30', '13:00', '13:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'],
  );
});

test('rejects bad input', async (t) => {
  const api = await start(t);
  const bad = [
    { date: '2000-01-01' },
    { date: `${new Date().getUTCFullYear() + 1}-02-31` },
    { date: addDays(localNow().date, 61) },
    { time: '16:00' },
    { guests: 0 },
    { guests: 7 },
    { guests: 2.5 },
    { name: ' ' },
    { phone: '12345' },
    { email: 'nope' },
  ];
  for (const extra of bad) {
    const { status, data } = await api('/bookings', booking(1, extra));
    assert.equal(status, 400, JSON.stringify(extra));
    assert.ok(data.error);
  }
  assert.equal((await api('/bookings', '{broken')).status, 400);
});

test('lookup and cancel need the matching phone, and cancelling frees the table', async (t) => {
  const api = await start(t);
  const { data: made } = await api('/bookings', booking(1, { guests: 6 }));
  await api('/bookings', booking(2, { guests: 6 }));

  const wrong = { code: made.code, phone: '9000000000' };
  assert.equal((await api('/bookings/lookup', wrong)).status, 404);
  assert.equal((await api('/bookings/cancel', wrong)).status, 404);

  const right = { code: made.code.toLowerCase(), phone: '+91 98765 00001' };
  assert.equal((await api('/bookings/lookup', right)).data.status, 'confirmed');
  assert.equal((await api('/bookings/cancel', right)).data.status, 'cancelled');
  assert.equal((await api('/bookings/cancel', right)).status, 409);
  assert.equal((await api('/bookings', booking(3, { guests: 6 }))).status, 201);
});

test('same phone cannot hold two overlapping bookings', async (t) => {
  const api = await start(t);
  assert.equal((await api('/bookings', booking(1))).status, 201);
  assert.equal((await api('/bookings', booking(1, { time: '19:30' }))).status, 409);
  assert.equal((await api('/bookings', booking(1, { time: '12:00' }))).status, 201);
});

test('times already passed today are unavailable (India time)', () => {
  const db = openDb(':memory:');
  // 08:00 UTC is 13:30 in India.
  const now = new Date('2030-05-10T08:00:00Z');
  const slots = getAvailability(db, '2030-05-10', 2, now);
  assert.equal(slots.find((s) => s.time === '13:30').available, false);
  assert.equal(slots.find((s) => s.time === '19:00').available, true);
});

test('phone numbers are normalised', () => {
  assert.equal(normalisePhone('+91-98765 43210'), '9876543210');
  assert.equal(normalisePhone('09876543210'), '9876543210');
  assert.equal(normalisePhone('9123456789'), '9123456789');
  assert.equal(normalisePhone('1234567890'), null);
});

test('one phone number can hold only two upcoming bookings', async (t) => {
  const api = await start(t);
  const later = addDays(tomorrow, 1);
  const first = await api('/bookings', booking(1));
  assert.equal((await api('/bookings', booking(1, { date: later }))).status, 201);
  const third = await api('/bookings', booking(1, { time: '12:00' }));
  assert.equal(third.status, 409);
  assert.match(third.data.error, /2 upcoming/);
  await api('/bookings/cancel', { code: first.data.code, phone: booking(1).phone });
  assert.equal((await api('/bookings', booking(1, { time: '12:00' }))).status, 201);
});

test('limits bookings made from one address, not counting rejected ones', async (t) => {
  const api = await start(t, {}); // the real limits
  for (let n = 0; n < 3; n++) {
    assert.equal((await api('/bookings', booking(n, { name: '' }))).status, 400);
  }
  for (let n = 1; n <= 5; n++) {
    assert.equal((await api('/bookings', booking(n))).status, 201);
  }
  const blocked = await api('/bookings', booking(6));
  assert.equal(blocked.status, 429);
  assert.match(blocked.data.error, /limit/i);
});

test('limits repeated attempts to guess a booking', async (t) => {
  const api = await start(t, {});
  const guess = { code: 'AAAAAAAA', phone: '9000000000' };
  for (let n = 0; n < 15; n++) {
    assert.equal((await api('/bookings/lookup', guess)).status, 404);
  }
  assert.equal((await api('/bookings/cancel', guess)).status, 429);
});

test('sends security headers', async (t) => {
  const api = await start(t);
  const { headers } = await api('/info');
  assert.match(headers.get('content-security-policy'), /fonts\.googleapis\.com/);
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('x-powered-by'), null);
});

test('odd input types and control characters are handled safely', async (t) => {
  const api = await start(t);
  const odd = { toString: 'x', valueOf: 'x' };
  assert.equal((await api('/bookings', booking(1, { guests: odd }))).status, 400);
  assert.equal((await api('/bookings', booking(1, { phone: odd }))).status, 400);
  assert.equal((await api('/bookings/lookup', { code: odd, phone: odd })).status, 404);
  const made = await api('/bookings', booking(1, { name: 'Ravi\u001b[2J Kumar' }));
  assert.equal(made.data.name, 'Ravi [2J Kumar');
});