import { CACHE_TTL_MS, STALE_FACTS_MAX_AGE_MS } from "../config/system.mjs";
import { TtlCache } from "./cache.mjs";
import { LodgifyError } from "./errors.mjs";
import { log as defaultLog } from "./logger.mjs";
import { normalizeProperty } from "./normalizeProperty.mjs";

/** Errors that affect every request, so hiding them per property would mislead. */
const FATAL = new Set(["LODGIFY_CONFIGURATION_ERROR", "LODGIFY_AUTH_ERROR"]);
/** Outages in which the last good facts may stand in, without their prices. */
const OUTAGE = new Set(["LODGIFY_TIMEOUT", "LODGIFY_UNAVAILABLE"]);

const withoutPrice = (property) => ({ ...property, startingPrice: null });

/**
 * Results carry `partial` (some details are missing) and `stale` (Lodgify is
 * down, so these are earlier facts with every price removed).
 */
export function createPropertyService({ client, cache = new TtlCache(), log = defaultLog, now = Date.now }) {
  let lastGoodList = null; // { properties, fetchedAt }

  /** Returns null when a detail call fails, so one property cannot hide the rest. */
  async function detail(key, load) {
    try {
      return (await cache.getOrLoad(key, CACHE_TTL_MS.propertyDetails, load)).value;
    } catch (error) {
      if (!(error instanceof LodgifyError) || FATAL.has(error.code)) throw error;
      return null; // the client has already logged it
    }
  }

  /** The current catalogue: active properties only, straight from Lodgify. */
  async function loadCatalogue(requestId) {
    const entry = await cache.getOrLoad("properties", CACHE_TTL_MS.propertyList, () =>
      client.listProperties({ requestId }),
    );
    return { ...entry, active: entry.value.filter((item) => item?.is_active === true) };
  }

  /** @returns {Promise<{ property: object | null, complete: boolean }>} */
  async function build(item, requestId) {
    const id = item.id;
    try {
      if (!Number.isSafeInteger(id) || id <= 0) throw new LodgifyError("INVALID_PROPERTY_DATA");
      const [rooms, staySettings] = await Promise.all([
        detail(`rooms:${id}`, () => client.getRooms(id, { requestId })),
        detail(`stay:${id}`, () => client.getStaySettings(id, { requestId })),
      ]);
      return { property: normalizeProperty({ item, rooms, staySettings }), complete: Boolean(rooms && staySettings) };
    } catch (error) {
      if (FATAL.has(error?.code)) throw error;
      const code = error instanceof LodgifyError ? error.code : "INVALID_PROPERTY_DATA";
      log("warn", { requestId, operation: "normalizeProperty", propertyId: Number.isSafeInteger(id) ? id : undefined, code });
      return { property: null, complete: false };
    }
  }

  function staleList(error) {
    const usable = OUTAGE.has(error?.code) && lastGoodList && now() - lastGoodList.fetchedAt < STALE_FACTS_MAX_AGE_MS;
    if (!usable) throw error;
    return lastGoodList;
  }

  /** An active property from the current catalogue, or a 404. */
  function findActive(catalogue, id) {
    const item = catalogue.active.find((candidate) => candidate.id === id);
    if (!item) throw new LodgifyError("PROPERTY_NOT_FOUND", { propertyId: id });
    return item;
  }

  return Object.freeze({
    /**
     * What a quote or calendar needs to know about a property. For server use only. Unlike
     * the pages, it never falls back to earlier facts when Lodgify is down.
     */
    async getQuoteTerms(id, { requestId } = {}) {
      const { property } = await build(findActive(await loadCatalogue(requestId), id), requestId);
      if (!property?.roomTypeId) throw new LodgifyError("INVALID_PROPERTY_DATA", { propertyId: id });
      const stay = await detail(`stay:${id}`, () => client.getStaySettings(id, { requestId }));
      const whole = (value, min) => (Number.isSafeInteger(value) && value >= min ? value : null);
      return {
        roomTypeId: property.roomTypeId,
        maxGuests: property.maxGuests,
        bookingWindowDays: whole(stay?.bookingWindowDays, 1),
        advanceNoticeDays: whole(stay?.advanceNoticeDays, 0),
      };
    },

    /** Name and area of a listed home, without the calls for its details. During an outage, from the last good list. */
    async getListing(id, { requestId } = {}) {
      let catalogue;
      try {
        catalogue = await loadCatalogue(requestId);
      } catch (error) {
        const known = staleList(error).properties.find((property) => property.id === id);
        if (!known) throw error; // cannot tell "unknown" from "down"
        return { name: known.name, city: known.city };
      }
      const { name, city } = normalizeProperty({ item: findActive(catalogue, id) });
      return { name, city };
    },

    async listPublicProperties({ requestId } = {}) {
      let catalogue;
      try {
        catalogue = await loadCatalogue(requestId);
      } catch (error) {
        const { properties, fetchedAt } = staleList(error);
        return { properties: properties.map(withoutPrice), partial: false, stale: true, fetchedAt, expiresAt: now() };
      }

      const built = await Promise.all(catalogue.active.map((item) => build(item, requestId)));
      const properties = built.map((b) => b.property).filter(Boolean).sort((a, b) => a.id - b.id);
      if (catalogue.active.length > 0 && properties.length === 0) throw new LodgifyError("INVALID_PROPERTY_DATA");

      const partial = built.some((b) => !b.complete);
      if (!partial || !lastGoodList) lastGoodList = { properties, fetchedAt: catalogue.fetchedAt };
      return { properties, partial, stale: false, fetchedAt: catalogue.fetchedAt, expiresAt: catalogue.expiresAt };
    },

    /** One property, only if it is in the current catalogue. */
    async getPublicProperty(id, { requestId } = {}) {
      if (!Number.isSafeInteger(id) || id <= 0) throw new LodgifyError("INVALID_PROPERTY_ID");
      let catalogue;
      try {
        catalogue = await loadCatalogue(requestId);
      } catch (error) {
        const { properties, fetchedAt } = staleList(error);
        const known = properties.find((property) => property.id === id);
        if (!known) throw error; // cannot tell "unknown" from "down"
        return { property: withoutPrice(known), partial: false, stale: true, fetchedAt, expiresAt: now() };
      }

      const { property, complete } = await build(findActive(catalogue, id), requestId);
      if (!property) throw new LodgifyError("INVALID_PROPERTY_DATA", { propertyId: id });
      return { property, partial: !complete, stale: false, fetchedAt: catalogue.fetchedAt, expiresAt: catalogue.expiresAt };
    },
  });
}
