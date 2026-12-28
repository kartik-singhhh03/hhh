import { CURRENCY, sumFils, toFils, toSignedFils } from "../shared/money.mjs";
import { LodgifyError } from "./errors.mjs";

/** `price_types[].type` in Lodgify's quotes, checked on 28 December 2026. */
const PRICE_TYPE = Object.freeze({ rate: 0, promotion: 1, fee: 2, tax: 4 });

/** Order in which a visitor reads the lines. */
export const LINE_TYPES = Object.freeze([
  "accommodation", "discount", "cleaningFee", "otherFees", "touristTax", "destinationFee", "otherTaxes",
]);

/**
 * Lodgify's own wording is used only to sort a line, and never passed on:
 * a promotion's name, for one, can be private.
 */
function lineType(priceType, price) {
  const text = typeof price.description === "string" ? price.description.trim() : "";
  switch (priceType) {
    case PRICE_TYPE.rate: return "accommodation";
    case PRICE_TYPE.promotion: return "discount";
    case PRICE_TYPE.fee: return /\bcleaning\b/i.test(text) ? "cleaningFee" : "otherFees";
    case PRICE_TYPE.tax:
      if (/^tourist tax\b/i.test(text)) return "touristTax";
      return /^destination fees?\b/i.test(text) ? "destinationFee" : "otherTaxes";
    default: return null;
  }
}

const isEmptyList = (value) => value === undefined || value === null || (Array.isArray(value) && value.length === 0);

/**
 * The parts of the total, or null unless every part is understood and together
 * they equal Lodgify's total to the fils. Nothing is ever estimated or adjusted.
 */
function readBreakdown(quote, room, totalFils) {
  // Extras have never been seen in a real answer, so their meaning is unknown.
  if (!isEmptyList(quote.add_ons) || !isEmptyList(quote.other_items)) return null;
  if (!Array.isArray(room.price_types) || room.price_types.length === 0) return null;

  const sums = new Map();
  for (const group of room.price_types) {
    if (!Array.isArray(group?.prices)) return null;
    const amounts = [];
    for (const price of group.prices) {
      const type = price && lineType(group.type, price);
      const amount = toSignedFils(price?.amount);
      if (!type || amount === null) return null;
      if (type === "discount" ? amount > 0 : amount < 0) return null; // wrong sign
      amounts.push(amount);
      sums.set(type, (sums.get(type) ?? 0) + amount);
    }
    if (sumFils(amounts) !== toSignedFils(group.subtotal)) return null;
  }
  if (!sums.has("accommodation")) return null;
  if (sumFils([...sums.values()]) !== totalFils) return null;

  return LINE_TYPES.filter((type) => sums.get(type)).map((type) => ({ type, amountFils: sums.get(type) }));
}

/**
 * Builds the public quote from Lodgify's answer, field by field.
 *
 * `amount_gross` is the final total and already includes every line.
 * `total_including_vat` is empty in real answers and is not used.
 * Card authorisations, deposits, payment dates, cancellation and agreement
 * text are deliberately not read: the owner has not approved their wording.
 *
 * @param {unknown} body Lodgify's answer: a list with one quote.
 * @param {{ propertyId: number, roomTypeId: number, arrival: string, departure: string, nights: number, guests: number }} stay
 */
export function normalizeQuote(body, stay) {
  const invalid = () => new LodgifyError("INVALID_QUOTE_DATA", { propertyId: stay.propertyId });
  if (!Array.isArray(body) || body.length !== 1 || !body[0] || typeof body[0] !== "object") throw invalid();
  const quote = body[0];

  if (typeof quote.currency_code !== "string") throw invalid();
  if (quote.currency_code !== CURRENCY) throw new LodgifyError("UNSUPPORTED_CURRENCY", { propertyId: stay.propertyId });

  // The answer must be about exactly the stay that was asked for.
  const rooms = quote.room_types;
  const room = Array.isArray(rooms) && rooms.length === 1 ? rooms[0] : null;
  const sameDate = (value, date) => typeof value === "string" && value.slice(0, 10) === date;
  if (
    quote.property_id !== stay.propertyId || room?.room_type_id !== stay.roomTypeId || room.people !== stay.guests ||
    !sameDate(quote.date_arrival, stay.arrival) || !sameDate(quote.date_departure, stay.departure)
  ) throw invalid();

  const totalFils = toFils(quote.amount_gross);
  if (totalFils === null) throw invalid();

  return {
    propertyId: stay.propertyId,
    arrival: stay.arrival,
    departure: stay.departure,
    nights: stay.nights,
    guests: stay.guests,
    currency: CURRENCY,
    breakdown: readBreakdown(quote, room, totalFils),
    totalFils,
  };
}

/**
 * Lodgify refuses a stay with status 400, code 666 and a short sentence. Known
 * sentences become our own codes. Anything else becomes a general refusal, so
 * Lodgify's text never reaches a visitor or a log.
 */
export function toQuoteRefusal(body, propertyId) {
  if (body?.code !== 666 || typeof body.message !== "string") return null;
  const minimum = /^The minimum stay for this rental is (\d{1,3}) (?:days?|nights?)\b/i.exec(body.message);
  if (minimum) return new LodgifyError("MINIMUM_STAY_NOT_MET", { propertyId, details: { minimumNights: Number(minimum[1]) } });
  const known = [
    [/already booked/i, "DATES_UNAVAILABLE"],
    [/^Arrival date is before today/i, "ARRIVAL_IN_PAST"],
    [/^The departure date is not valid/i, "OUTSIDE_BOOKING_WINDOW"],
    [/number of people is too high/i, "TOO_MANY_GUESTS"],
  ].find(([pattern]) => pattern.test(body.message));
  return new LodgifyError(known?.[1] ?? "QUOTE_REFUSED", { propertyId });
}
