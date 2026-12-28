import { RATE_LIMITS } from "../config/system.mjs";
import { buildCheckoutUrl } from "../shared/checkoutUrl.mjs";
import { createAvailabilityService } from "./availabilityService.mjs";
import { TtlCache } from "./cache.mjs";
import { createLodgifyClient } from "./client.mjs";
import { LodgifyError } from "./errors.mjs";
import { createHandler, sharedCacheFor } from "./http.mjs";
import { log as defaultLog } from "./logger.mjs";
import { createPropertyService } from "./propertyService.mjs";
import { createQuoteHandler, readPropertyId, readQuery, readStay } from "./quoteHandler.mjs";
import { createQuoteService } from "./quoteService.mjs";
import { createRateLimiter } from "./rateLimiter.mjs";
import { createSearchService } from "./searchService.mjs";

function readCalendarRequest(req) {
  const query = readQuery(req);
  const propertyId = readPropertyId(query);
  if (!query.has("startDate") && !query.has("endDate")) return { propertyId };
  const [startDate, endDate] = [query.one("startDate"), query.one("endDate")];
  if (startDate === null || endDate === null) throw new LodgifyError("INVALID_DATE_RANGE");
  return { propertyId, startDate, endDate };
}

export function createBookingServices({ client, log = defaultLog, now = Date.now, cache = new TtlCache({ now }) }) {
  const properties = createPropertyService({ client, log, now, cache });
  const availability = createAvailabilityService({ client, properties, now, cache });
  const quotes = createQuoteService({ client, properties, log, now });
  return { availability, quotes, search: createSearchService({ availability, quotes, properties, now }) };
}

/** The four booking endpoints, for Vercel and the Vite dev server. */
export function createBookingHandlers({ getApiKey, services, limits = RATE_LIMITS, log = defaultLog, now = Date.now }) {
  let shared = services ?? null;
  const get = () => (shared ??= createBookingServices({ client: createLodgifyClient({ apiKey: getApiKey() }) }));
  const limiter = (limit) => createRateLimiter({ ...limit, now });
  const iso = (time) => new Date(time).toISOString();

  return {
    /** GET /api/availability?propertyId=… (optional: &startDate=…&endDate=…) */
    availability: createHandler({
      operation: "GET /api/availability", log, now, limiter: limiter(limits.availability),
      run: async (req, requestId) => {
        const { calendar, fetchedAt, expiresAt } = await get().availability.getCalendar(readCalendarRequest(req), { requestId });
        return {
          body: { ...calendar, fetchedAt: iso(fetchedAt), expiresAt: iso(expiresAt) },
          cacheControl: sharedCacheFor(Math.floor((expiresAt - now()) / 1000)),
        };
      },
    }),

    /** GET /api/quote */
    quote: createQuoteHandler({ getService: () => get().quotes, limiter: limiter(limits.quote), log, now }),

    /**
     * GET /api/checkout with the same values as a quote. The last check before a
     * guest leaves for Lodgify: a fresh calendar, then a fresh quote, then the
     * link. It takes no price, link or availability from the browser, and it
     * books nothing.
     */
    checkout: createHandler({
      operation: "GET /api/checkout", log, now, limiter: limiter(limits.checkout),
      run: async (req, requestId) => {
        const stay = readStay(req);
        await get().availability.assertBookable(stay, { requestId });
        const { quote, fetchedAt } = await get().quotes.getQuote(stay, { requestId });
        return { body: { checkoutUrl: buildCheckoutUrl(quote), quote, fetchedAt: iso(fetchedAt) }, cacheControl: "no-store" };
      },
    }),

    /** GET /api/search?arrival=…&departure=…&guests=N: every home, with its answer for this stay. */
    search: createHandler({
      operation: "GET /api/search", log, now, limiter: limiter(limits.search ?? RATE_LIMITS.search),
      run: async (req, requestId) => {
        const query = readQuery(req);
        const stay = { arrival: query.one("arrival"), departure: query.one("departure"), guests: query.number("guests", /^[1-9]\d{0,2}$/, "INVALID_GUEST_COUNT") };
        return { body: { ...(await get().search.find(stay, { requestId })), fetchedAt: iso(now()) }, cacheControl: "no-store" };
      },
    }),
  };
}
