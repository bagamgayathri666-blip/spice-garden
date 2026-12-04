import { randomInt } from 'node:crypto';
import { restaurant } from './config.js';

export class BookingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Current date and minute of day at the restaurant, whatever the server's time zone is. */
export function localNow(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: restaurant.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minute: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Every start time that lets a booking finish before its sitting closes. */
export function allSlots() {
  return restaurant.sittings.flatMap(({ name, open, close }) => {
    const slots = [];
    const last = toMinutes(close) - restaurant.bookingMinutes;
    for (let m = toMinutes(open); m <= last; m += restaurant.slotMinutes) {
      slots.push({ sitting: name, minute: m });
    }
    return slots;
  });
}

export function maxGuests(db) {
  return db.prepare('SELECT MAX(seats) AS n FROM restaurant_tables').get().n;
}

function checkDate(date, now) {
  const valid =
    typeof date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
    addDays(date, 0) === date; // rejects dates such as 31 February
  if (!valid) throw new BookingError('Please choose a valid date.');
  const today = localNow(now).date;
  if (date < today) throw new BookingError('That date has already passed.');
  if (date > addDays(today, restaurant.maxDaysAhead)) {
    throw new BookingError(`Bookings open ${restaurant.maxDaysAhead} days in advance.`);
  }
}

function checkGuests(db, guests) {
  const max = maxGuests(db);
  if (!Number.isInteger(guests) || guests < 1 || guests > max) {
    throw new BookingError(`Guests must be between 1 and ${max}. Please call us for larger groups.`);
  }
}

/** Smallest free table that seats the party, so large tables stay open for large groups. */
function findTable(db, date, start, guests) {
  return db
    .prepare(
      `SELECT t.id, t.name, t.seats FROM restaurant_tables t
       WHERE t.seats >= ?
         AND NOT EXISTS (
           SELECT 1 FROM bookings b
           WHERE b.table_id = t.id AND b.date = ? AND b.status = 'confirmed'
             AND b.start_minute < ? AND b.end_minute > ?
         )
       ORDER BY t.seats, t.id
       LIMIT 1`,
    )
    .get(guests, date, start + restaurant.bookingMinutes, start);
}

const hasPassed = (date, minute, now) => {
  const current = localNow(now);
  return date === current.date && minute <= current.minute;
};

export function getAvailability(db, date, guests, now = new Date()) {
  checkDate(date, now);
  checkGuests(db, guests);
  return allSlots().map(({ sitting, minute }) => ({
    sitting,
    time: toTime(minute),
    available: !hasPassed(date, minute, now) && Boolean(findTable(db, date, minute, guests)),
  }));
}

/** Accepts 10-digit Indian mobile numbers, with or without +91 or a leading 0. */
export function normalisePhone(input) {
  if (typeof input !== 'string') return null;
  const digits = input.replace(/[\s()-]/g, '');
  const match = digits.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  return match ? match[1] : null;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () =>
  Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

// Control characters are removed so that typed text cannot disturb the staff's terminal listing.
const text = (value, max) =>
  typeof value === 'string' ? value.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').trim().slice(0, max) : '';

const toNumber = (value) =>
  typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;

const publicBooking = (row) => ({
  code: row.code,
  date: row.date,
  time: toTime(row.start_minute),
  guests: row.guests,
  name: row.customer_name,
  table: row.table_name,
  notes: row.notes,
  status: row.status,
});

const selectByCode = `
  SELECT b.*, t.name AS table_name FROM bookings b
  JOIN restaurant_tables t ON t.id = b.table_id
  WHERE b.code = ?`;

export function createBooking(db, input, now = new Date()) {
  const { date, time } = input;
  const guests = toNumber(input.guests);
  const name = text(input.name, 80);
  const phone = normalisePhone(input.phone);
  const email = text(input.email, 120);
  const notes = text(input.notes, 300);

  checkDate(date, now);
  checkGuests(db, guests);
  const slot = allSlots().find((s) => toTime(s.minute) === time);
  if (!slot) throw new BookingError('Please choose one of the listed times.');
  if (hasPassed(date, slot.minute, now)) throw new BookingError('That time has already passed.');
  if (name.length < 2) throw new BookingError('Please enter your name.');
  if (!phone) throw new BookingError('Please enter a valid 10-digit mobile number.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BookingError('Please enter a valid email address, or leave it empty.');
  }

  // The write lock stops two requests from taking the same table.
  db.exec('BEGIN IMMEDIATE');
  try {
    const duplicate = db
      .prepare(
        `SELECT 1 FROM bookings WHERE phone = ? AND date = ? AND status = 'confirmed'
           AND start_minute < ? AND end_minute > ?`,
      )
      .get(phone, date, slot.minute + restaurant.bookingMinutes, slot.minute);
    if (duplicate) {
      throw new BookingError('This number already has a booking around that time.', 409);
    }

    const current = localNow(now);
    const upcoming = db
      .prepare(
        `SELECT COUNT(*) AS n FROM bookings WHERE phone = ? AND status = 'confirmed'
           AND (date > ? OR (date = ? AND start_minute > ?))`,
      )
      .get(phone, current.date, current.date, current.minute).n;
    if (upcoming >= restaurant.maxUpcomingPerPhone) {
      throw new BookingError(
        `This number already has ${restaurant.maxUpcomingPerPhone} upcoming bookings.`,
        409,
      );
    }

    const table = findTable(db, date, slot.minute, guests);
    if (!table) throw new BookingError('Sorry, that time is fully booked.', 409);

    const code = newCode();
    db.prepare(
      `INSERT INTO bookings
         (code, table_id, date, start_minute, end_minute, guests, customer_name, phone, email, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      code,
      table.id,
      date,
      slot.minute,
      slot.minute + restaurant.bookingMinutes,
      guests,
      name,
      phone,
      email,
      notes,
    );
    db.exec('COMMIT');
    return publicBooking(db.prepare(selectByCode).get(code));
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** A booking is only shown to someone who knows both its code and its phone number. */
function findRow(db, code, phone) {
  const row = db.prepare(selectByCode).get(text(code, 20).toUpperCase());
  if (!row || row.phone !== normalisePhone(phone)) {
    throw new BookingError('No booking matches that code and phone number.', 404);
  }
  return row;
}

export function lookupBooking(db, { code, phone }) {
  return publicBooking(findRow(db, code, phone));
}

export function cancelBooking(db, { code, phone }, now = new Date()) {
  const row = findRow(db, code, phone);
  if (row.status === 'cancelled') throw new BookingError('This booking is already cancelled.', 409);
  const current = localNow(now);
  if (row.date < current.date || hasPassed(row.date, row.start_minute, now)) {
    throw new BookingError('This booking is in the past and cannot be cancelled.', 409);
  }
  db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(row.id);
  return publicBooking({ ...row, status: 'cancelled' });
}
