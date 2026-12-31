import { addDays, BUSINESS_TIME_ZONE, toDayNumber, todayInDubai } from "./stayDates.mjs";

/**
 * When a visitor would like to be contacted. It is a wish, never an appointment.
 * Dates and times are those of the United Arab Emirates, wherever the visitor is.
 */
export const ANY_TIME = "any";
const LATEST_DAYS_AHEAD = 180;

/** "09:00", "09:30" … "20:00", and "any". Nothing else is accepted. */
export const TIME_SLOTS = Object.freeze([
  ...Array.from({ length: 23 }, (_, i) => `${String(9 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`),
  ANY_TIME,
]);

/** "13:30" → "01:30 PM" */
export function formatSlot(slot) {
  if (slot === ANY_TIME) return "Anytime during business hours";
  const [hour, minute] = slot.split(":");
  return `${String(hour % 12 || 12).padStart(2, "0")}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}

/** "2027-01-08" → "Friday, 8 January 2027" */
export const formatContactDate = (date) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`)).replace(/^(\w+) /, "$1, ");

const clockInDubai = (now) => new Intl.DateTimeFormat("en-GB", { timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);

/** Whether this time has already gone by in the UAE. */
export function isSlotPast(date, slot, now = Date.now()) {
  if (date !== todayInDubai(now)) return false;
  return (slot === ANY_TIME ? TIME_SLOTS.at(-2) : slot) <= clockInDubai(now);
}

/** First and last day that can be chosen. After the last time of the day, that is tomorrow. */
export function contactDays(now = Date.now()) {
  const today = todayInDubai(now);
  return { first: isSlotPast(today, ANY_TIME, now) ? addDays(today, 1) : today, last: addDays(today, LATEST_DAYS_AHEAD) };
}

/** @returns {null | "invalid" | "past" | "too_far"} */
export function checkContactDate(date, now = Date.now()) {
  if (toDayNumber(date) === null) return "invalid";
  if (date < todayInDubai(now)) return "past";
  return date > contactDays(now).last ? "too_far" : null;
}
