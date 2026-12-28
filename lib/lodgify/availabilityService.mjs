import { CACHE_TTL_MS, CALENDAR_NIGHTS } from "../config/system.mjs";
import { addDays, countNights, toDayNumber, todayInDubai } from "../shared/stayDates.mjs";
import { indexDays, findStayProblem } from "../shared/stayRules.mjs";
import { TtlCache } from "./cache.mjs";
import { LodgifyError } from "./errors.mjs";
import { normalizeAvailability } from "./normalizeAvailability.mjs";

/** Errors that must be reported, not worked around. */
const FATAL = new Set(["LODGIFY_CONFIGURATION_ERROR", "LODGIFY_AUTH_ERROR"]);

/** The booking calendar of one property. A failure is an error, never a free date. */
export function createAvailabilityService({ client, properties, cache = new TtlCache(), now = Date.now }) {
  async function load(propertyId, today, { requestId }) {
    const { roomTypeId, maxGuests, bookingWindowDays, advanceNoticeDays } = await properties.getQuoteTerms(propertyId, { requestId });
    const nights = Math.min(bookingWindowDays ?? CALENDAR_NIGHTS, CALENDAR_NIGHTS);
    const range = { roomTypeId, start: today, end: addDays(today, nights - 1) };
    const [body, rules] = await Promise.all([
      client.getAvailability(propertyId, range, { requestId }),
      // Without stay rules the calendar still works: Lodgify checks them again
      // when it prices the stay. None are made up here.
      client.getStayRules(propertyId, range, { requestId }).catch((error) => {
        if (FATAL.has(error?.code)) throw error;
        return null; // the client has already logged it
      }),
    ]);
    const calendar = normalizeAvailability(body, rules, {
      propertyId, roomTypeId, firstNight: today, nights, firstArrival: addDays(today, advanceNoticeDays ?? 0),
    });
    return { propertyId, maxGuests, ...calendar };
  }

  return Object.freeze({
    /**
     * The whole booking window, or the part from `startDate` to `endDate`.
     * May be up to 60 seconds old.
     */
    async getCalendar({ propertyId, startDate = null, endDate = null }, { requestId } = {}) {
      if (!Number.isSafeInteger(propertyId) || propertyId <= 0) throw new LodgifyError("INVALID_PROPERTY_ID");
      const today = todayInDubai(now());
      const wantsPart = startDate !== null || endDate !== null;
      if (wantsPart && (toDayNumber(startDate) === null || !(countNights(startDate, endDate) >= 0) || startDate < today)) {
        throw new LodgifyError("INVALID_DATE_RANGE");
      }
      const { value, fetchedAt, expiresAt } = await cache.getOrLoad(`calendar:${propertyId}:${today}`, CACHE_TTL_MS.availability, () =>
        load(propertyId, today, { requestId }),
      );
      if (wantsPart && endDate >= value.lastDeparture) throw new LodgifyError("OUTSIDE_BOOKING_WINDOW", { propertyId });
      const days = wantsPart ? value.days.filter(({ date }) => date >= startDate && date <= endDate) : value.days;
      return { calendar: { ...value, days }, fetchedAt, expiresAt };
    },

    /** Checks one stay against a calendar loaded this moment, never a saved one. */
    async assertBookable({ propertyId, arrival, departure, guests }, { requestId } = {}) {
      const calendar = await load(propertyId, todayInDubai(now()), { requestId });
      if (calendar.maxGuests !== null && guests > calendar.maxGuests) throw new LodgifyError("TOO_MANY_GUESTS", { propertyId });
      const problem = findStayProblem(calendar, indexDays(calendar.days), arrival, departure);
      if (problem) throw new LodgifyError(problem.code, { propertyId, details: problem.details });
    },
  });
}
