// For restaurant staff: prints today's and upcoming confirmed bookings.
import { localNow, toTime } from './bookings.js';
import { openDb } from '../../db/index.js';

const rows = openDb()
  .prepare(
    `SELECT b.date, b.start_minute, t.name AS table_name, b.guests, b.customer_name, b.phone, b.notes, b.code
     FROM bookings b JOIN restaurant_tables t ON t.id = b.table_id
     WHERE b.status = 'confirmed' AND b.date >= ?
     ORDER BY b.date, b.start_minute, t.id`,
  )
  .all(localNow().date);

if (rows.length === 0) {
  console.log('No upcoming bookings.');
} else {
  console.table(
    rows.map((r) => ({
      date: r.date,
      time: toTime(r.start_minute),
      table: r.table_name,
      guests: r.guests,
      name: r.customer_name,
      phone: r.phone,
      notes: r.notes,
      code: r.code,
    })),
  );
}
