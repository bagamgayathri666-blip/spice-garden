import { useState } from 'react';
import { api, formatDate, formatTime } from '../api.js';

export default function MyBooking() {
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [booking, setBooking] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(path) {
    setError('');
    setBusy(true);
    try {
      setBooking(await api(path, { code, phone }));
      setConfirming(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const edit = (setter) => (e) => {
    setter(e.target.value);
    setBooking(null);
    setConfirming(false);
    setError('');
  };

  return (
    <section className="card narrow">
      <h1>My booking</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send('/bookings/lookup');
        }}
      >
        <label>
          Booking code
          <input value={code} onChange={edit(setCode)} required maxLength={20} />
        </label>
        <label>
          Mobile number used to book
          <input type="tel" value={phone} onChange={edit(setPhone)} required />
        </label>
        <button type="submit" className="button" disabled={busy}>
          Find booking
        </button>
      </form>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {booking && (
        <div className="result">
          <h2>
            {booking.name} <span className={`status ${booking.status}`}>{booking.status}</span>
          </h2>
          <p>
            {formatDate(booking.date)} at {formatTime(booking.time)}
          </p>
          <p>
            {booking.guests} {booking.guests === 1 ? 'guest' : 'guests'} · Table {booking.table}
          </p>
          {booking.notes && <p className="muted">{booking.notes}</p>}

          {booking.status === 'confirmed' &&
            (confirming ? (
              <div className="actions">
                <button type="button" className="button" disabled={busy} onClick={() => send('/bookings/cancel')}>
                  Yes, cancel it
                </button>
                <button type="button" className="button ghost" onClick={() => setConfirming(false)}>
                  Keep booking
                </button>
              </div>
            ) : (
              <button type="button" className="button ghost" onClick={() => setConfirming(true)}>
                Cancel booking
              </button>
            ))}
        </div>
      )}
    </section>
  );
}
