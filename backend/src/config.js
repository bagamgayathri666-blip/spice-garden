// Restaurant settings. Change these to match the real restaurant.
export const restaurant = {
  name: 'Spice Garden',
  location: 'Andhra Pradesh',
  timeZone: 'Asia/Kolkata',
  // Each sitting: guests may book from `open`, and must finish by `close`.
  sittings: [
    { name: 'Lunch', open: '12:00', close: '15:00' },
    { name: 'Dinner', open: '19:00', close: '23:00' },
  ],
  slotMinutes: 30, // gap between bookable start times
  bookingMinutes: 90, // how long a table is held
  maxDaysAhead: 60,
  maxUpcomingPerPhone: 2, // bookings one mobile number may hold at a time
};

