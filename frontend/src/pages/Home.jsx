import { Link } from 'react-router-dom';
import { formatTime } from '../api.js';

export default function Home({ info }) {
  return (
    <>
      <section className="hero">
        <p className="eyebrow">Andhra Pradesh</p>
        <h1>Home-style spice, served warm</h1>
        <p>
          Andhra favourites, dum biryani, Chinese and continental plates. Pick a time and your table
          will be waiting.
        </p>
        <div className="actions">
          <Link to="/book" className="button">
            Book a table
          </Link>
          <Link to="/menu" className="button ghost">
            See the menu
          </Link>
        </div>
      </section>

      <section className="cards">
        {info?.sittings.map((s) => (
          <article className="card" key={s.name}>
            <h2>{s.name}</h2>
            <p>
              {formatTime(s.open)} – {formatTime(s.close)}
            </p>
            <p className="muted">Every day</p>
          </article>
        ))}
        <article className="card">
          <h2>Groups</h2>
          <p>Book online for up to {info?.maxGuests ?? 6} guests</p>
          <p className="muted">For larger parties, please call us.</p>
        </article>
      </section>
    </>
  );
}
