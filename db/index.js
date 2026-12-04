import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tables } from './tables-data.js';
import { menu } from './menu-data.js';

export const defaultDbPath = fileURLToPath(new URL('./data/restaurant.db', import.meta.url));

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

function seed(db) {
  if (db.prepare('SELECT COUNT(*) AS n FROM restaurant_tables').get().n === 0) {
    const insert = db.prepare('INSERT INTO restaurant_tables (name, seats) VALUES (?, ?)');
    for (const t of tables) insert.run(t.name, t.seats);
  }
  if (db.prepare('SELECT COUNT(*) AS n FROM menu_items').get().n === 0) {
    const insert = db.prepare(
      'INSERT INTO menu_items (category, name, description, price, is_veg) VALUES (?, ?, ?, ?, ?)',
    );
    for (const [category, name, description, price, veg] of menu) {
      insert.run(category, name, description, price, veg ? 1 : 0);
    }
  }
}

export function openDb(path = defaultDbPath) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(schema);
  seed(db);
  return db;
}
