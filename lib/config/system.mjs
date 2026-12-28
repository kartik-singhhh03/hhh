/**
 * Internal system configuration. Server-side only.
 * Nothing here is business information, and nothing here is a secret.
 */

/** Fixed on purpose. Never read the API host from input or the environment. */
export const LODGIFY_API_ORIGIN = "https://api.lodgify.com";

export const LODGIFY_CLIENT = Object.freeze({
  timeoutMs: 6_000, // one attempt, including reading the body
  maxRetries: 1, // transient read failures only
  retryDelayMs: 250,
  maxConcurrency: 3,
  pageSize: 50, // Lodgify's documented maximum
  maxPages: 20,
  maxBodyBytes: 5_000_000,
});

/** How long data may be reused. 0 means it must never be cached. */
export const CACHE_TTL_MS = Object.freeze({
  propertyList: 5 * 60_000, // includes starting prices
  propertyDetails: 15 * 60_000, // photos, amenities, capacity, check-in times
  availability: 60_000, // booking calendar; checkout always loads a new one
  quote: 0, // every quote asks Lodgify again
});

/**
 * How long the last good facts and photos may stand in when Lodgify is down.
 * Prices are removed from them, so an old price is never shown.
 */
export const STALE_FACTS_MAX_AGE_MS = 24 * 60 * 60_000;

/** Nights in the calendar: the range checked with Lodgify, and its limit today. */
export const CALENDAR_NIGHTS = 90;

/** Calls per visitor address and per server instance. See rateLimiter.mjs. */
export const RATE_LIMITS = Object.freeze({
  properties: { limit: 300, windowMs: 60_000 }, // generous: many phones can share one address
  availability: { limit: 60, windowMs: 60_000 },
  quote: { limit: 20, windowMs: 60_000 },
  checkout: { limit: 10, windowMs: 60_000 },
  search: { limit: 12, windowMs: 60_000 }, // one search prices every home
});

/**
 * Enquiry forms: messages per visitor address, and the largest request. Confirmation
 * emails go to an address that anyone can type in, so they have limits of their own:
 * per recipient, and for all recipients together.
 */
export const ENQUIRY_LIMITS = Object.freeze({
  confirmation: Object.freeze({ limit: 2, windowMs: 60 * 60_000 }), allConfirmations: Object.freeze({ limit: 40, windowMs: 60 * 60_000 }),
  rate: Object.freeze({ limit: 5, windowMs: 10 * 60_000 }), maxBodyBytes: 20_000 });

/** CDN lifetime when a result is incomplete or stale. */
export const PARTIAL_RESULT_TTL_SECONDS = 30;
