/**
 * Stay dates are plain "YYYY-MM-DD" text from start to finish. They are only
 * ever counted as UTC day numbers, so no time zone can move them by a day.
 */
const DAY_MS = 24 * 60 * 60_000;
export const BUSINESS_TIME_ZONE = "Asia/Dubai";

/** Days since 1970 for a real calendar date, or null ("2027-02-30" is not one). */
export function toDayNumber(date) {
  const match = typeof date === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null;
  if (!match) return null;
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Date(time).toISOString().slice(0, 10) === date ? time / DAY_MS : null;
}

export const addDays = (date, days) => new Date((toDayNumber(date) + days) * DAY_MS).toISOString().slice(0, 10);

/** The departure date is not a night: 8 to 11 January is 3 nights. */
export function countNights(arrival, departure) {
  const from = toDayNumber(arrival);
  const to = toDayNumber(departure);
  return from === null || to === null ? null : to - from;
}

/** Today's date in Dubai, wherever the code runs. */
export function todayInDubai(now = Date.now()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIME_ZONE, calendar: "gregory", numberingSystem: "latn", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (type) => parts.find((p) => p.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
