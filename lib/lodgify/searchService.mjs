import { countNights, todayInDubai } from "../shared/stayDates.mjs";
import { findStayProblem, indexDays } from "../shared/stayRules.mjs";
import { LodgifyError } from "./errors.mjs";

/** Errors that concern the whole search. Everything else concerns one home. */
const FATAL = new Set(["LODGIFY_CONFIGURATION_ERROR", "LODGIFY_AUTH_ERROR"]);

/**
 * Finds the homes that are free for one stay, among all that Lodgify lists. It uses
 * the same calendar and the same fresh quote as the page of a home, so the two agree.
 *
 * A home is "available" only when its calendar allows the stay and Lodgify has priced
 * it at this moment. When either answer is missing it is "unknown", never "available".
 */
export function createSearchService({ availability, quotes, properties, now = Date.now }) {
  async function check(home, stay, options) {
    const propertyId = home.id;
    const no = (code, details) => ({ propertyId, status: "unavailable", reason: { code, ...(details && { details }) } });
    if (home.maxGuests !== null && stay.guests > home.maxGuests) return no("TOO_MANY_GUESTS");
    try {
      const { calendar } = await availability.getCalendar({ propertyId }, options);
      const problem = findStayProblem(calendar, indexDays(calendar.days), stay.arrival, stay.departure);
      if (problem) return no(problem.code, problem.details);
      const { quote } = await quotes.getQuote({ propertyId, ...stay }, options);
      return { propertyId, status: "available", currency: quote.currency, totalFils: quote.totalFils };
    } catch (error) {
      if (!(error instanceof LodgifyError) || FATAL.has(error.code)) throw error;
      // 422 is Lodgify's or our own clear "no". Everything else means that we do not know.
      return error.httpStatus === 422 ? no(error.code, error.details) : { propertyId, status: "unknown" };
    }
  }

  return Object.freeze({
    /** @param {{ arrival: string, departure: string, guests: number }} stay */
    async find({ arrival, departure, guests }, { requestId } = {}) {
      const nights = countNights(arrival, departure);
      if (nights === null || nights < 1) throw new LodgifyError("INVALID_STAY_DATES");
      if (arrival < todayInDubai(now())) throw new LodgifyError("ARRIVAL_IN_PAST");
      const { properties: homes } = await properties.listPublicProperties({ requestId });
      const results = await Promise.all(homes.map((home) => check(home, { arrival, departure, guests }, { requestId })));
      if (results.length > 0 && results.every(({ status }) => status === "unknown")) throw new LodgifyError("LODGIFY_UNAVAILABLE");
      return { arrival, departure, guests, nights, results };
    },
  });
}
