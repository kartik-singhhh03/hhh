import { buildCheckoutUrl } from "../../lib/shared/checkoutUrl.mjs";
import { CURRENCY, isFils, sumFils } from "../../lib/shared/money.mjs";

export class BookingError extends Error {
  constructor(code, details = null) {
    super(code);
    this.name = "BookingError";
    this.code = code;
    this.details = details;
  }
}

/** Only a quote for exactly this stay, in AED, may be shown. */
function readQuote(quote, stay) {
  const matches =
    quote?.propertyId === stay.propertyId && quote.arrival === stay.arrival &&
    quote.departure === stay.departure && quote.guests === stay.guests;
  if (!matches || quote.currency !== CURRENCY || !isFils(quote.totalFils) || quote.totalFils <= 0) return null;
  const lines = Array.isArray(quote.breakdown) ? quote.breakdown : null;
  const addsUp = lines && lines.every((line) => isFils(line?.amountFils)) && sumFils(lines.map((line) => line.amountFils)) === quote.totalFils;
  return { ...quote, breakdown: addsUp ? lines : null };
}

async function get(path, params, signal) {
  let response;
  try {
    response = await fetch(`${path}?${new URLSearchParams(params)}`, {
      headers: { Accept: "application/json" }, cache: "no-store", signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new BookingError("NETWORK_ERROR");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new BookingError(body?.error?.code ?? "UNAVAILABLE", body?.error?.details);
  return body;
}

/** One property's calendar. An answer for another property is refused. */
export async function requestCalendar(propertyId, signal) {
  const body = await get("/api/availability", { propertyId }, signal);
  const usable = body?.propertyId === propertyId && Array.isArray(body.days) && body.firstArrival && body.lastDeparture;
  if (!usable) throw new BookingError("UNEXPECTED_RESPONSE");
  return body;
}

/**
 * Asks for a fresh price. Never cached, shared or repeated automatically.
 *
 * @param {{ propertyId: number, arrival: string, departure: string, guests: number }} stay
 */
export async function requestQuote(stay, signal) {
  const quote = readQuote((await get("/api/quote", stay, signal))?.quote, stay);
  if (!quote) throw new BookingError("UNEXPECTED_RESPONSE");
  return quote;
}

/**
 * Asks the server to check the stay again and hand over the checkout link. The
 * link must be exactly the one that belongs to this property and stay.
 */
export async function requestCheckout(stay, signal) {
  const body = await get("/api/checkout", stay, signal);
  const quote = readQuote(body?.quote, stay);
  if (!quote || body.checkoutUrl !== buildCheckoutUrl(stay)) throw new BookingError("UNEXPECTED_RESPONSE");
  return { quote, checkoutUrl: body.checkoutUrl };
}

/** What each home answers for one stay. An answer for another stay is refused. */
export async function requestSearch({ arrival, departure, guests }, signal) {
  const body = await get("/api/search", { arrival, departure, guests }, signal);
  const usable = body?.arrival === arrival && body.departure === departure && body.guests === guests && Array.isArray(body.results);
  if (!usable) throw new BookingError("UNEXPECTED_RESPONSE");
  // "Available" counts only together with a confirmed price in AED.
  return body.results.map((result) => {
    const priced = result.currency === CURRENCY && isFils(result.totalFils) && result.totalFils > 0;
    return result.status === "available" && !priced ? { propertyId: result.propertyId, status: "unknown" } : result;
  });
}

/** Leaves the site. Kept apart so that tests can watch it. */
export const browser = { goTo: (url) => window.location.assign(url) };
