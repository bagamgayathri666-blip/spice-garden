# Spice Garden – restaurant booking

A three-tier web application.

| Tier     | Technology                       | Folder         |
| -------- | -------------------------------- | -------------- |
| Frontend | React + Vite                     | `frontend/`    |
| Backend  | Node.js + Express                | `backend/`     |
| Database | SQLite (built into Node.js)      | `db/`          |

Requires Node.js 24 or newer. No database server to install.

## Folders

- `frontend/` - React pages and styles
- `backend/` - Express API, booking rules and tests
- `db/` - schema (`schema.sql`), starting data, connection code and the database file (`db/data/`)

## Run it

```
npm install
npm run dev
```

Open http://localhost:5180. The API runs on port 4000.

For a single production server:

```
npm run build
npm start
```

Then open http://localhost:4000.

## Other commands

- `npm test` – backend tests
- `npm run bookings` – list upcoming bookings (for restaurant staff)

## Features

- Menu with a vegetarian filter
- Live table availability; the smallest free table that fits is assigned automatically
- No double booking
- Spam protection and security headers (see below)- View or cancel a booking with its code and the phone number used

## Security

- Per IP address: 5 bookings an hour, 30 booking attempts and 15 view or cancel attempts per
  15 minutes, and 300 API requests per 15 minutes (`backend/src/security.js`). Counts reset when
  the server restarts.
- One mobile number can hold at most 2 upcoming bookings (`backend/src/config.js`).
- Security headers, including a content security policy, via Helmet. A new external script, font
  or image source must be added to the policy.
- When hosted behind a proxy, set the environment variable `TRUST_PROXY=1`. Without it, all
  visitors share one limit. Do not set it if there is no proxy.

## Booking rules

- Lunch 12:00–3:00 PM and dinner 7:00–11:00 PM (India time), every day
- Start times every 30 minutes; a table is held for 90 minutes
- 8 tables: three for 2, three for 4, two for 6
- Up to 60 days in advance

## API

| Method | Path                   | Purpose                             |
| ------ | ---------------------- | ----------------------------------- |
| GET    | `/api/info`            | Restaurant details and date limits  |
| GET    | `/api/menu`            | Menu items                          |
| GET    | `/api/availability`    | Time slots for `date` and `guests`  |
| POST   | `/api/bookings`        | Create a booking                    |
| POST   | `/api/bookings/lookup` | View a booking (`code`, `phone`)    |
| POST   | `/api/bookings/cancel` | Cancel a booking (`code`, `phone`)  |

## Changing settings

- Hours and booking rules: `backend/src/config.js`
- Tables and the sample menu (`db/tables-data.js`, `db/menu-data.js`) are loaded only when
  the database is first created. To reload them, stop the server and delete `db/data/`.
  **This also deletes all bookings.**
- The restaurant name and location also appear in the frontend (`frontend/index.html`,
  `frontend/src/App.jsx`, `frontend/src/pages/Home.jsx`).

## Before putting it online

The menu and prices are sample data. Phone numbers are not verified (no OTP), so the limits above
slow down fake bookings but cannot stop them all. There is no SMS/email confirmation, admin login
or automatic backup. Serve the site over HTTPS only.
