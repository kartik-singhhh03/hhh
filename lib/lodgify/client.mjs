import { LODGIFY_API_ORIGIN, LODGIFY_CLIENT } from "../config/system.mjs";
import { LodgifyError } from "./errors.mjs";
import { log as defaultLog } from "./logger.mjs";
import { toQuoteRefusal } from "./normalizeQuote.mjs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** Runs at most `limit` tasks at once. The rest wait their turn. */
function createLimiter(limit) {
  let active = 0;
  const waiting = [];
  const release = () => {
    active -= 1;
    waiting.shift()?.();
  };
  return async (task) => {
    if (active >= limit) await new Promise((resolve) => waiting.push(resolve));
    active += 1;
    try {
      return await task();
    } finally {
      release();
    }
  };
}

function assertId(id) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new LodgifyError("INVALID_PROPERTY_DATA");
}

function errorForStatus(status) {
  if (status === 401 || status === 403) return "LODGIFY_AUTH_ERROR";
  if (status === 429 || status >= 500) return "LODGIFY_UNAVAILABLE";
  // Redirects are never followed, because they could carry the key elsewhere.
  if (status >= 300 && status < 400) return "LODGIFY_UNAVAILABLE";
  return "LODGIFY_INVALID_DATA"; // 404 and other request errors
}

/**
 * Read-only client for the documented Lodgify API. Server-side only.
 * It exposes named operations, never a way to call an arbitrary address.
 */
export function createLodgifyClient({
  apiKey,
  fetchImpl = globalThis.fetch,
  log = defaultLog,
  options = {},
} = {}) {
  const key = typeof apiKey === "string" ? apiKey.trim() : "";
  // Header-unsafe characters would make fetch throw an error that quotes the key.
  const keyIsUsable = /^[\x21-\x7e]+$/.test(key);
  const settings = { ...LODGIFY_CLIENT, ...options };
  const limit = createLimiter(settings.maxConcurrency);

  async function attempt(url, readRefusal) {
    const controller = new AbortController();
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new LodgifyError("LODGIFY_TIMEOUT"));
        controller.abort();
      }, settings.timeoutMs);
    });

    const request = (async () => {
      const response = await fetchImpl(url, {
        method: "GET",
        headers: { "X-ApiKey": key, Accept: "application/json" },
        redirect: "manual",
        signal: controller.signal,
      });
      if (response.status === 400 && readRefusal) {
        const refusal = readRefusal(await response.text().then(JSON.parse).catch(() => null));
        if (refusal) throw refusal;
      }
      if (response.status !== 200) {
        await response.body?.cancel?.().catch(() => {});
        throw new LodgifyError(errorForStatus(response.status), { upstreamStatus: response.status });
      }
      const text = await response.text();
      if (text.length > settings.maxBodyBytes) {
        throw new LodgifyError("LODGIFY_INVALID_DATA", { upstreamStatus: 200 });
      }
      try {
        return JSON.parse(text);
      } catch {
        throw new LodgifyError("LODGIFY_INVALID_DATA", { upstreamStatus: 200 });
      }
    })();
    request.catch(() => {}); // the timeout may already have settled the race

    try {
      return await Promise.race([request, timeout]);
    } catch (error) {
      if (error instanceof LodgifyError) throw error;
      throw new LodgifyError("LODGIFY_UNAVAILABLE"); // network failure; original text is dropped
    } finally {
      clearTimeout(timer);
    }
  }

  /** Rate limiting is not retried: a quick repeat would make it worse. */
  const isTransient = (error) =>
    error.code === "LODGIFY_TIMEOUT" ||
    (error.code === "LODGIFY_UNAVAILABLE" &&
      (error.upstreamStatus === null || error.upstreamStatus >= 500));

  async function read(operation, path, query, { requestId, propertyId, validate, readRefusal }) {
    if (!keyIsUsable) {
      log("error", { requestId, operation, code: "LODGIFY_CONFIGURATION_ERROR" });
      throw new LodgifyError("LODGIFY_CONFIGURATION_ERROR");
    }
    const url = new URL(path, LODGIFY_API_ORIGIN);
    for (const [name, value] of Object.entries(query)) url.searchParams.set(name, String(value));
    if (url.origin !== LODGIFY_API_ORIGIN) throw new LodgifyError("LODGIFY_CONFIGURATION_ERROR");

    return limit(async () => {
      for (let tries = 0; ; tries += 1) {
        const started = Date.now();
        try {
          const body = await attempt(url.href, readRefusal);
          if (!validate(body)) throw new LodgifyError("LODGIFY_INVALID_DATA", { upstreamStatus: 200 });
          log("info", { requestId, operation, propertyId, status: 200, durationMs: Date.now() - started });
          return body;
        } catch (error) {
          const retry = tries < settings.maxRetries && isTransient(error);
          // A refused stay is a normal answer, not a fault.
          log(retry ? "warn" : error.httpStatus < 500 ? "info" : "error", {
            requestId,
            operation,
            propertyId,
            status: error.upstreamStatus,
            durationMs: Date.now() - started,
            code: error.code,
          });
          if (!retry) throw error;
          await sleep(settings.retryDelayMs);
        }
      }
    });
  }

  return Object.freeze({
    /** Every property in the account, across all pages. */
    async listProperties({ requestId } = {}) {
      const found = new Map();
      for (let page = 1; page <= settings.maxPages; page += 1) {
        const body = await read(
          "listProperties",
          "/v2/properties",
          { page, size: settings.pageSize, includeCount: true },
          { requestId, validate: (b) => isObject(b) && Array.isArray(b.items) },
        );
        const before = found.size;
        for (const item of body.items) found.set(item?.id ?? Symbol("no id"), item);

        const total = Number.isInteger(body.count) ? body.count : null;
        if (total !== null && found.size >= total) break;
        if (total === null && body.items.length < settings.pageSize) break;
        if (found.size === before) {
          // Lodgify promised more than it returned. Record it; do not loop.
          log("warn", { requestId, operation: "listProperties", code: "LODGIFY_INVALID_DATA" });
          break;
        }
      }
      return [...found.values()];
    },

    async getRooms(propertyId, { requestId } = {}) {
      assertId(propertyId);
      return read("getRooms", `/v2/properties/${propertyId}/rooms`, {}, {
        requestId,
        propertyId,
        validate: (b) => Array.isArray(b) && b.every(isObject),
      });
    },

    /**
     * Lodgify's rate settings also hold private promotion codes, fees and
     * internal rules. Only these five values leave this function.
     */
    async getStaySettings(propertyId, { requestId } = {}) {
      assertId(propertyId);
      const body = await read("getStaySettings", "/v2/rates/settings", { houseId: propertyId }, {
        requestId,
        propertyId,
        validate: isObject,
      });
      return {
        checkInHour: body.check_in_hour ?? null,
        checkOutHour: body.check_out_hour ?? null,
        currencyCode: body.currency_code ?? null,
        bookingWindowDays: body.booking_window_days ?? null,
        advanceNoticeDays: body.advance_notice_days ?? null,
      };
    },

    /** Free and taken periods, for the nights from `start` to `end`. */
    async getAvailability(propertyId, { start, end }, { requestId } = {}) {
      assertId(propertyId);
      return read("getAvailability", `/v2/availability/${propertyId}`, { start, end }, {
        requestId,
        propertyId,
        validate: Array.isArray,
      });
    },

    /**
     * Minimum and maximum stay per night. The same answer also holds prices and
     * private promotion codes, so only these values leave this function.
     */
    async getStayRules(propertyId, { roomTypeId, start, end }, { requestId } = {}) {
      assertId(propertyId);
      assertId(roomTypeId);
      const body = await read("getStayRules", "/v2/rates/calendar", {
        HouseId: propertyId, RoomTypeId: roomTypeId, StartDate: start, EndDate: end,
      }, {
        requestId,
        propertyId,
        validate: (b) => isObject(b) && Array.isArray(b.calendar_items),
      });
      const limits = (item, field) =>
        (Array.isArray(item?.prices) ? item.prices : []).map((p) => p?.[field]).filter((n) => Number.isSafeInteger(n) && n > 0);
      return body.calendar_items.map((item) => {
        // Several prices are steps by length of stay, so the widest range counts.
        const [min, max] = [limits(item, "min_stay"), limits(item, "max_stay")];
        return {
          date: item?.date ?? null,
          minNights: min.length ? Math.min(...min) : null,
          maxNights: max.length ? Math.max(...max) : null,
        };
      });
    },

    /**
     * A fresh price for one stay. The parameter names are the ones verified
     * against the live API. This only reads; it reserves nothing.
     */
    async getQuote(propertyId, { roomTypeId, arrival, departure, adults }, { requestId } = {}) {
      assertId(propertyId);
      assertId(roomTypeId);
      return read("getQuote", `/v2/quote/${propertyId}`, {
        arrival,
        departure,
        "roomTypes[0].Id": roomTypeId,
        "roomTypes[0].guest_breakdown.adults": adults,
      }, {
        requestId,
        propertyId,
        validate: Array.isArray,
        readRefusal: (body) => toQuoteRefusal(body, propertyId),
      });
    },
  });
}
