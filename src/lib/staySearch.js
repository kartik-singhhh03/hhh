import { addDays, countNights, todayInDubai } from "../../lib/shared/stayDates.mjs";
import { getPropertyRoutePath } from "./propertyDisplay";

export const NO_SEARCH = { area: "", arrival: "", departure: "", guests: 1, sort: "" };
export const SORTS = { "": "Our order", price: "Price, lowest first", guests: "Space, largest first" };
const MAX_DAYS_AHEAD = 90; // as far as the calendars reach; the server checks it for each home

/** The search in an address. What is not understood is left out, so any link opens. */
export function readSearch(params) {
  const guests = /^[1-9]\d?$/.test(params.get("guests") ?? "") ? Number(params.get("guests")) : 1;
  const [arrival, departure] = [params.get("arrival") ?? "", params.get("departure") ?? ""];
  const dates = countNights(arrival, departure) !== null ? { arrival, departure } : { arrival: "", departure: "" };
  const sort = params.get("sort") ?? "";
  return { area: params.get("area") ?? "", guests, ...dates, sort: Object.hasOwn(SORTS, sort) ? sort : "" };
}

/** "?area=…&arrival=…": only what was chosen. */
export function toQuery(search) {
  const chosen = Object.entries({ ...search, guests: search.guests > 1 ? String(search.guests) : "" }).filter(([, value]) => value);
  return chosen.length ? `?${new URLSearchParams(chosen)}` : "";
}

/** @returns {Record<string, string>} One message per field. Empty when the search can run. */
export function findSearchProblems({ arrival, departure }, today = todayInDubai()) {
  if (!arrival && !departure) return {};
  if (!arrival) return { arrival: "Please choose an arrival date too." };
  if (!departure) return { departure: "Please choose a departure date too." };
  if (arrival < today) return { arrival: "This date has already passed." };
  if (!(countNights(arrival, departure) >= 1)) return { departure: "Departure must be after arrival." };
  if (departure > addDays(today, MAX_DAYS_AHEAD)) return { departure: `Please choose dates within the next ${MAX_DAYS_AHEAD} days.` };
  return {};
}

export const searchLimits = (arrival, today = todayInDubai()) => ({
  firstArrival: today, lastArrival: addDays(today, MAX_DAYS_AHEAD - 1), firstDeparture: addDays(arrival && arrival >= today ? arrival : today, 1), lastDeparture: addDays(today, MAX_DAYS_AHEAD),
});

/** Homes that fit the area and the number of guests. */
export const matchHomes = (properties, { area, guests }) =>
  properties.filter((home) => (!area || home.city === area) && (home.maxGuests === null || home.maxGuests === undefined || home.maxGuests >= guests));

/** `priceOf` gives the price to compare. Homes without one come last. */
export function sortHomes(homes, sort, priceOf) {
  const price = (home) => priceOf(home) ?? Infinity;
  if (sort === "price") return [...homes].sort((a, b) => (price(a) === price(b) ? 0 : price(a) - price(b)));
  if (sort === "guests") return [...homes].sort((a, b) => (b.maxGuests ?? 0) - (a.maxGuests ?? 0));
  return homes;
}

/** The page of one home, with the same dates and guests already chosen. */
export function stayLink(property, { arrival, departure, guests }) {
  return `${getPropertyRoutePath(property)}${arrival && departure ? toQuery({ arrival, departure, guests }) : ""}#availability`;
}
