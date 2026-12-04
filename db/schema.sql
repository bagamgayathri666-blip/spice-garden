CREATE TABLE IF NOT EXISTS restaurant_tables (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL UNIQUE,
  seats INTEGER NOT NULL CHECK (seats > 0)
);

CREATE TABLE IF NOT EXISTS menu_items (
  id          INTEGER PRIMARY KEY,
  category    TEXT NOT NULL,
  name        TEXT NOT NULL,
  description TEXT NOT NULL,
  price       INTEGER NOT NULL,
  is_veg      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS bookings (
  id            INTEGER PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,
  table_id      INTEGER NOT NULL REFERENCES restaurant_tables(id),
  date          TEXT NOT NULL,           -- YYYY-MM-DD
  start_minute  INTEGER NOT NULL,        -- minutes after midnight
  end_minute    INTEGER NOT NULL,
  guests        INTEGER NOT NULL,
  customer_name TEXT NOT NULL,
  phone         TEXT NOT NULL,
  email         TEXT NOT NULL DEFAULT '',
  notes         TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS bookings_by_date ON bookings (date, status);
