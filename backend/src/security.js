import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';

const MINUTE = 60 * 1000;

// Requests allowed per visitor IP address in each time window.
export const defaultLimits = {
  api: { windowMs: 15 * MINUTE, limit: 300 }, // any API request
  attempts: { windowMs: 15 * MINUTE, limit: 30 }, // tries at booking, successful or not
  bookings: { windowMs: 60 * MINUTE, limit: 5 }, // bookings actually made
  manage: { windowMs: 15 * MINUTE, limit: 15 }, // view or cancel, to stop code guessing
};

export const securityHeaders = () =>
  helmet({
    contentSecurityPolicy: {
      directives: {
        'style-src': ["'self'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        // Redirecting to HTTPS is the host's job; this would break plain-HTTP testing.
        'upgrade-insecure-requests': null,
      },
    },
  });

function limiter(options, message) {
  return rateLimit({
    ...options,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: message },
  });
}

/** Counters are kept in memory, so they reset when the server restarts. */
export function createLimiters(limits = {}) {
  const set = { ...defaultLimits, ...limits };
  return {
    api: limiter(set.api, 'Too many requests. Please wait a few minutes.'),
    attempts: limiter(set.attempts, 'Too many booking attempts. Please wait a few minutes.'),
    bookings: limiter(
      { ...set.bookings, skipFailedRequests: true },
      'Booking limit reached. Please try again later or call the restaurant.',
    ),
    manage: limiter(set.manage, 'Too many attempts. Please wait a few minutes.'),
  };
}
