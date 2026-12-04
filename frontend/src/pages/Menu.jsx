import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Menu() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [vegOnly, setVegOnly] = useState(false);

  useEffect(() => {
    api('/menu').then(setItems).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="alert">{error}</p>;
  if (!items) return <p>Loading the menu…</p>;

  const shown = vegOnly ? items.filter((i) => i.veg) : items;
  const categories = [...new Set(shown.map((i) => i.category))];

  return (
    <>
      <div className="page-head">
        <h1>Our menu</h1>
        <label className="toggle">
          <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} />
          Vegetarian only
        </label>
      </div>

      <div className="menu">
        {categories.map((category) => (
          <section className="card" key={category}>
            <h2>{category}</h2>
            <ul>
              {shown
                .filter((i) => i.category === category)
                .map((item) => (
                  <li key={item.id}>
                    <div className="dish">
                      <span
                        className={item.veg ? 'diet veg' : 'diet nonveg'}
                        role="img"
                        aria-label={item.veg ? 'Vegetarian' : 'Non-vegetarian'}
                      />
                      <strong>{item.name}</strong>
                      <span className="price">₹{item.price}</span>
                    </div>
                    <p className="muted">{item.description}</p>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
