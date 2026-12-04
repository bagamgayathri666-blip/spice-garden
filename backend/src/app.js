import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { restaurant } from './config.js';
import { createLimiters, securityHeaders } from './security.js';
import {
  BookingError,
  addDays,
  cancelBooking,
  createBooking,
  getAvailability,
  localNow,
  lookupBooking,
  maxGuests,
} from './bookings.js';

const clientDist = fileURLToPath(new URL('../../frontend/dist', import.meta.url));

export function createApp(db, { limits, trustProxy = false } = {}) {
  const app = express();
  const limit = createLimiters(limits);
  // Behind a hosting proxy, this makes req.ip the visitor's address instead of the proxy's.
  app.set('trust proxy', trustProxy);
  app.use(securityHeaders());
  app.use('/api', limit.api);
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/info', (req, res) => {
    const today = localNow().date;
    res.json({
      name: restaurant.name,
      location: restaurant.location,
      sittings: restaurant.sittings,
      maxGuests: maxGuests(db),
      minDate: today,
      maxDate: addDays(today, restaurant.maxDaysAhead),
    });
  });

  app.get('/api/menu', (req, res) => {
    const rows = db
      .prepare('SELECT id, category, name, description, price, is_veg FROM menu_items ORDER BY id')
      .all();
    res.json(rows.map(({ is_veg, ...item }) => ({ ...item, veg: Boolean(is_veg) })));
  });

  app.get('/api/availability', (req, res) => {
    res.json(getAvailability(db, req.query.date, Number(req.query.guests)));
  });

  app.post('/api/bookings', limit.attempts, limit.bookings, (req, res) => {
    res.status(201).json(createBooking(db, req.body ?? {}));
  });

  // POST, so that phone numbers never appear in URLs or server logs.
  app.post('/api/bookings/lookup', limit.manage, (req, res) => {
    res.json(lookupBooking(db, req.body ?? {}));
  });

  app.post('/api/bookings/cancel', limit.manage, (req, res) => {
    res.json(cancelBooking(db, req.body ?? {}));
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // In production the same server delivers the built frontend.
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(join(clientDist, 'index.html'));
    });
  }

  app.use((error, req, res, next) => {
    if (error instanceof BookingError) {
      return res.status(error.status).json({ error: error.message });
    }
    if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
      return res.status(error.status).json({ error: 'Invalid request.' });
    }
    console.error(error);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  return app;
}
