import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { api } from './api.js';
import Home from './pages/Home.jsx';
import Menu from './pages/Menu.jsx';
import Book from './pages/Book.jsx';
import MyBooking from './pages/MyBooking.jsx';

export default function App() {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const { pathname } = useLocation();

  // Refreshed on each page change so the bookable dates do not go stale.
  useEffect(() => {
    window.scrollTo(0, 0);
    api('/info')
      .then((data) => {
        setInfo(data);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, [pathname]);

  return (
    <>
      <header className="site-header">
        <Link to="/" className="brand">
          Spice Garden
        </Link>
        <nav>
          <NavLink to="/menu">Menu</NavLink>
          <NavLink to="/my-booking">My booking</NavLink>
          <NavLink to="/book" className="button small">
            Book a table
          </NavLink>
        </nav>
      </header>

      <main>
        {error && !info && <p className="alert">{error}</p>}
        <Routes>
          <Route path="/" element={<Home info={info} />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/book" element={info ? <Book info={info} /> : <p>Loading…</p>} />
          <Route path="/my-booking" element={<MyBooking />} />
          <Route path="*" element={<Home info={info} />} />
        </Routes>
      </main>

      <footer>Spice Garden · Andhra Pradesh</footer>
    </>
  );
}
