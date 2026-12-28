import { LodgifyError } from "./errors.mjs";
import { createHandler } from "./http.mjs";
import { log as defaultLog } from "./logger.mjs";

/** Exactly one value per name. A repeated or missing one counts as invalid. */
export function readQuery(req) {
  const query = new URL(req.url ?? "", "http://local").searchParams;
  const one = (name) => {
    const values = query.getAll(name);
    return values.length === 1 ? values[0] : null;
  };
  const number = (name, pattern, code) => {
    const value = one(name);
    if (value === null || !pattern.test(value)) throw new LodgifyError(code);
    return Number(value);
  };
  return { has: (name) => query.has(name), one, number };
}

export const readPropertyId = (query) => query.number("propertyId", /^[1-9]\d{0,14}$/, "INVALID_PROPERTY_ID");

/** The stay that a quote or a checkout is about. */
export function readStay(req) {
  const query = readQuery(req);
  return {
    propertyId: readPropertyId(query),
    arrival: query.one("arrival"),
    departure: query.one("departure"),
    guests: query.number("guests", /^[1-9]\d{0,2}$/, "INVALID_GUEST_COUNT"),
  };
}

/** GET /api/quote?propertyId=…&arrival=YYYY-MM-DD&departure=YYYY-MM-DD&guests=N */
export function createQuoteHandler({ getService, limiter, log = defaultLog, now = Date.now }) {
  return createHandler({
    operation: "GET /api/quote", log, now, limiter,
    run: async (req, requestId) => {
      const { quote, fetchedAt } = await getService().getQuote(readStay(req), { requestId });
      return { body: { quote, fetchedAt: new Date(fetchedAt).toISOString() }, cacheControl: "no-store" };
    },
  });
}
