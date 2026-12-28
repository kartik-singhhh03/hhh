/**
 * The only place in the browser that loads property data.
 *
 * - One request per address, however many components ask for it.
 * - A request is cancelled when nobody is waiting for it any more.
 * - Failures are never remembered.
 */
const LIST_PATH = "/api/properties";
const MAX_AGE_MS = 5 * 60_000; // the server's limit for prices
const MIN_AGE_MS = 30_000; // tolerates a wrong clock on the visitor's device
const CANCEL_DELAY_MS = 50; // lets a remounting component rejoin its request

const cache = new Map(); // path → { data, expiresAt }
const requests = new Map(); // path → { promise, controller, waiting }

export class PropertiesApiError extends Error {
  constructor(code, status) {
    super(code);
    this.name = "PropertiesApiError";
    this.code = code;
    this.notFound = status === 404 || status === 400;
  }
}

export const propertyListPath = () => LIST_PATH;
export const propertyPath = (id) => `${LIST_PATH}/${encodeURIComponent(id)}`;

/** A property page address needs a plain positive number. */
export const isPropertyId = (value) => /^[1-9]\d{0,14}$/.test(String(value ?? ""));

function isExpectedShape(path, body) {
  if (path === LIST_PATH) return Array.isArray(body?.properties);
  // The answer must be the property that was asked for, never another one.
  return isPropertyId(body?.property?.id) && propertyPath(body.property.id) === path;
}

async function request(path, signal) {
  let response;
  try {
    response = await fetch(path, { headers: { Accept: "application/json" }, signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new PropertiesApiError("NETWORK_ERROR", 0);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new PropertiesApiError(body?.error?.code ?? "UNAVAILABLE", response.status);
  if (!isExpectedShape(path, body)) throw new PropertiesApiError("UNEXPECTED_RESPONSE", 502);
  return body;
}

export function readCached(path) {
  const entry = cache.get(path);
  if (entry && entry.expiresAt > Date.now()) return entry;
  cache.delete(path);
  return null;
}

function remember(path, data) {
  // Incomplete or stale answers are shown, but asked for again soon.
  const shortLived = data.stale || data.partial;
  const left = Date.parse(data.expiresAt) - Date.now();
  const age = shortLived || Number.isNaN(left) ? MIN_AGE_MS : Math.min(MAX_AGE_MS, Math.max(MIN_AGE_MS, left));
  const entry = { data, expiresAt: Date.now() + age };
  cache.set(path, entry);
  return entry;
}

/** @returns {{ promise: Promise<{ data: object, expiresAt: number }>, cancel: () => void }} */
export function loadPath(path) {
  const cached = readCached(path);
  if (cached) return { promise: Promise.resolve(cached), cancel() {} };

  let current = requests.get(path);
  if (!current) {
    const controller = new AbortController();
    current = { controller, waiting: 0 };
    const started = current;
    current.promise = request(path, controller.signal)
      .then((data) => remember(path, data))
      .finally(() => {
        if (requests.get(path) === started) requests.delete(path);
      });
    current.promise.catch(() => {}); // every waiting component handles its own error
    requests.set(path, current);
  }

  const shared = current;
  shared.waiting += 1;
  let active = true;
  return {
    promise: shared.promise,
    cancel() {
      if (!active) return;
      active = false;
      shared.waiting -= 1;
      setTimeout(() => {
        if (shared.waiting > 0 || requests.get(path) !== shared) return;
        requests.delete(path);
        shared.controller.abort();
      }, CANCEL_DELAY_MS);
    },
  };
}

/** For tests. */
export function clearPropertyCache() {
  cache.clear();
  requests.clear();
}
