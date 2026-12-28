import { addDays, countNights } from "./stayDates.mjs";

/**
 * Decides whether a stay fits a property's calendar. The server and the browser
 * use this same code, but only the server's answer counts at checkout.
 *
 * A calendar is `{ firstArrival, lastDeparture, days }`. Each day stands for the
 * night that starts on it: `{ date, available, minNights, maxNights, checkIn }`.
 * A day that is missing, or not exactly available, can never be booked.
 */
export const indexDays = (days) => new Map(days.map((day) => [day.date, day]));

/**
 * Lodgify applies the strictest minimum of all nights in the stay, not only the
 * arrival night. Seen on 28 December 2026: arriving on 2 January (minimum 2)
 * and staying over 3 January (minimum 4) was refused with "minimum 4".
 *
 * @returns {null | { code: string, details?: object }} Null when the stay is possible.
 */
export function findStayProblem({ firstArrival, lastDeparture }, dayByDate, arrival, departure) {
  const nights = countNights(arrival, departure);
  if (nights === null || nights < 1) return { code: "INVALID_STAY_DATES" };
  if (arrival < firstArrival) return { code: "ARRIVAL_IN_PAST" };
  if (departure > lastDeparture) return { code: "OUTSIDE_BOOKING_WINDOW" };

  let minimum = 1;
  let maximum = Infinity;
  // The departure date is not a night, so it may be taken by the next guest.
  for (let i = 0; i < nights; i += 1) {
    const day = dayByDate.get(addDays(arrival, i));
    if (day?.available !== true) return { code: "DATES_UNAVAILABLE" };
    if (i === 0 && day.checkIn === false) return { code: "CHECK_IN_NOT_ALLOWED" };
    minimum = Math.max(minimum, day.minNights ?? 1);
    maximum = Math.min(maximum, day.maxNights ?? Infinity);
  }
  if (nights < minimum) return { code: "MINIMUM_STAY_NOT_MET", details: { minimumNights: minimum } };
  if (nights > maximum) return { code: "MAXIMUM_STAY_EXCEEDED", details: { maximumNights: maximum } };
  return null;
}

/** Every departure date that makes a valid stay from this arrival. */
export function listDepartures(calendar, dayByDate, arrival) {
  const departures = [];
  for (let date = arrival; dayByDate.get(date)?.available === true; ) {
    date = addDays(date, 1);
    if (!findStayProblem(calendar, dayByDate, arrival, date)) departures.push(date);
  }
  return departures;
}
