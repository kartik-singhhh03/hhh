/**
 * Small in-memory cache with strict expiry.
 *
 * It lives inside one running server instance. Vercel may run several, and may
 * stop any of them, so this only reduces repeat calls. It is not shared storage.
 *
 * - Expired values are never returned, even when a reload fails.
 * - Failures are never stored.
 * - Simultaneous requests for one key share a single load.
 * - A TTL of 0 means "never cache" and always loads.
 */
export class TtlCache {
  #entries = new Map();
  #loading = new Map();
  #now;
  #maxEntries;

  constructor({ now = Date.now, maxEntries = 500 } = {}) {
    this.#now = now;
    this.#maxEntries = maxEntries;
  }

  /** @returns {Promise<{ value: any, fetchedAt: number, expiresAt: number }>} */
  async getOrLoad(key, ttlMs, load) {
    if (!(ttlMs > 0)) {
      const value = await load();
      return { value, fetchedAt: this.#now(), expiresAt: this.#now() };
    }

    const cached = this.#entries.get(key);
    if (cached && cached.expiresAt > this.#now()) return cached;
    this.#entries.delete(key);

    const pending = this.#loading.get(key);
    if (pending) return pending;

    // Age counts from when the request started, so data is never older than its TTL.
    const fetchedAt = this.#now();
    const promise = (async () => {
      const entry = { value: await load(), fetchedAt, expiresAt: fetchedAt + ttlMs };
      if (this.#entries.size >= this.#maxEntries) {
        this.#entries.delete(this.#entries.keys().next().value);
      }
      this.#entries.set(key, entry);
      return entry;
    })().finally(() => this.#loading.delete(key));

    this.#loading.set(key, promise);
    return promise;
  }

  clear() {
    this.#entries.clear();
  }
}
