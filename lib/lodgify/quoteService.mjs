import { countNights, toDayNumber, todayInDubai } from "../shared/stayDates.mjs";
import { LodgifyError } from "./errors.mjs";
import { log as defaultLog } from "./logger.mjs";
import { normalizeQuote } from "./normalizeQuote.mjs";

/**
 * Prices one stay. Every call asks Lodgify again: a quote is never stored,
 * reused, estimated or recalculated here.
 */
export function createQuoteService({ client, properties, log = defaultLog, now = Date.now }) {
  return Object.freeze({
    /**
     * @param {{ propertyId: number, arrival: string, departure: string, guests: number }} request
     * @returns {Promise<{ quote: object, fetchedAt: number }>}
     */
    async getQuote({ propertyId, arrival, departure, guests }, { requestId } = {}) {
      // Cheap checks first, so a bad request never costs a Lodgify call.
      if (!Number.isSafeInteger(propertyId) || propertyId <= 0) throw new LodgifyError("INVALID_PROPERTY_ID");
      const nights = countNights(arrival, departure);
      if (nights === null || nights < 1) throw new LodgifyError("INVALID_STAY_DATES");
      if (!Number.isSafeInteger(guests) || guests < 1) throw new LodgifyError("INVALID_GUEST_COUNT");
      const daysAhead = toDayNumber(arrival) - toDayNumber(todayInDubai(now()));
      if (daysAhead < 0) throw new LodgifyError("ARRIVAL_IN_PAST");

      const { roomTypeId, maxGuests, bookingWindowDays } = await properties.getQuoteTerms(propertyId, { requestId });
      if (maxGuests !== null && guests > maxGuests) throw new LodgifyError("TOO_MANY_GUESTS", { propertyId });
      // Only a clear case is refused here. Lodgify decides everything else.
      if (bookingWindowDays !== null && daysAhead > bookingWindowDays) {
        throw new LodgifyError("OUTSIDE_BOOKING_WINDOW", { propertyId });
      }

      const body = await client.getQuote(propertyId, { roomTypeId, arrival, departure, adults: guests }, { requestId });
      const fetchedAt = now();
      const quote = normalizeQuote(body, { propertyId, roomTypeId, arrival, departure, nights, guests });
      if (!quote.breakdown) {
        log("warn", { requestId, operation: "readQuoteBreakdown", propertyId, code: "INVALID_QUOTE_DATA" });
      }
      return { quote, fetchedAt };
    },
  });
}
