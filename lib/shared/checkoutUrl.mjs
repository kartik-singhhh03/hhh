import { CURRENCY } from "./money.mjs";
import { countNights } from "./stayDates.mjs";

/** Lodgify's guest checkout page. Fixed on purpose: never taken from input. */
const CHECKOUT_ORIGIN = "https://checkout.lodgify.com";
const WEBSITE_SLUG = "holiday-home-host";

/**
 * The checkout page for exactly one property and stay, in the address format
 * that was checked with real pages. Throws rather than guess a missing value.
 *
 * @param {{ propertyId: number, arrival: string, departure: string, guests: number }} stay
 */
export function buildCheckoutUrl({ propertyId, arrival, departure, guests }) {
  const valid =
    Number.isSafeInteger(propertyId) && propertyId > 0 && Number.isSafeInteger(guests) && guests > 0 &&
    countNights(arrival, departure) > 0;
  if (!valid) throw new TypeError("A checkout link needs a complete stay");
  const url = new URL(`/en/${WEBSITE_SLUG}/${propertyId}/reservation`, CHECKOUT_ORIGIN);
  url.search = new URLSearchParams({ currency: CURRENCY, arrival, departure, adults: String(guests) });
  return url.href;
}
