import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatTime } from '../api.js';

const emptyDetails = { name: '', phone: '', email: '', notes: '' };

export default function Book({ info }) {
  const [date, setDate] = useState(info.minDate);
  const [guests, setGuests] = useState(2);
  const [slots, setSlots] = useState(null);
  const [time, setTime] = useState('');
  const [details, setDetails] = useState(emptyDetails);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const [version, setVersion] = useState(0); // bump to reload the time slots

  useEffect(() => {
    let current = true; // ignore replies for a date or party size no longer selected
    setSlots(null);
    setTime('');
    if (!date) return;
    api(`/availability?date=${date}&guests=${guests}`)
      .then((data) => current && setSlots(data))
      .catch((e) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [date, guests, version]);

  const update = (field) => (e) => setDetails({ ...details, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      setConfirmed(await api('/bookings', { date, time, guests, ...details }));
    } catch (err) {
      setError(err.message);
      setVersion((v) => v + 1); // someone else may have just taken the table
    } finally {
      setBusy(false);
    }
  }

  if (confirmed) {
    return (
      <section className="card narrow confirmation">
        <h1>Your table is booked</h1>
        <p>
          {formatDate(confirmed.date)} at {formatTime(confirmed.time)}
        </p>
        <p>
          {confirmed.guests} {confirmed.guests === 1 ? 'guest' : 'guests'} · Table {confirmed.table}
        </p>
        <p>Booking code</p>
        <p className="code">{confirmed.code}</p>
        <p className="muted">
          Save this code. You need it, with your phone number, to view or cancel the booking.
        </p>
        <Link to="/my-booking" className="button ghost">
          View or cancel
        </Link>
      </section>
    );
  }

  const sittings = [...new Set(slots?.map((s) => s.sitting))];

  return (
    <form className="card narrow" onSubmit={submit}>
      <h1>Book a table</h1>

      <div className="row">
        <label>
          Date
          <input
            type="date"
            value={date}
            min={info.minDate}
            max={info.maxDate}
            required
            onChange={(e) => {
              setError('');
              setDate(e.target.value);
            }}
          />
        </label>
        <label>
          Guests
          <select
            value={guests}
            onChange={(e) => {
              setError('');
              setGuests(Number(e.target.value));
            }}
          >
            {Array.from({ length: info.maxGuests }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'guest' : 'guests'}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset>
        <legend>Time</legend>
        {!slots && <p className="muted">{date ? 'Checking free tables…' : 'Choose a date.'}</p>}
        {slots && !slots.some((s) => s.available) && (
          <p className="muted">No tables left on this day. Please try another date.</p>
        )}
        {sittings.map((sitting) => (
          <div key={sitting}>
            <h3>{sitting}</h3>
            <div className="slots">
              {slots
                .filter((s) => s.sitting === sitting)
                .map((s) => (
                  <button
                    type="button"
                    key={s.time}
                    disabled={!s.available}
                    aria-pressed={time === s.time}
                    onClick={() => setTime(s.time)}
                  >
                    {formatTime(s.time)}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </fieldset>

      <label>
        Your name
        <input value={details.name} onChange={update('name')} autoComplete="name" required minLength={2} maxLength={80} />
      </label>
      <label>
        Mobile number
        <input type="tel" value={details.phone} onChange={update('phone')} autoComplete="tel" required placeholder="10-digit number" />
      </label>
      <label>
        Email (optional)
        <input type="email" value={details.email} onChange={update('email')} autoComplete="email" maxLength={120} />
      </label>
      <label>
        Special requests (optional)
        <textarea value={details.notes} onChange={update('notes')} maxLength={300} rows={3} />
      </label>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="button" disabled={!time || busy}>
        {busy ? 'Booking…' : time ? `Confirm for ${formatTime(time)}` : 'Choose a time'}
      </button>
    </form>
  );
}
