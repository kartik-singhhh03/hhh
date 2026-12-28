import { addDays, toDayNumber } from "../shared/stayDates.mjs";
import { indexDays, listDepartures } from "../shared/stayRules.mjs";
import { LodgifyError } from "./errors.mjs";

const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

/**
 * Turns Lodgify's periods into one entry per night.
 *
 * Checked with real answers on 28 December 2026: `start` and `end` are both
 * nights of the period, `available` is 1 or 0, and `closed_period` is null or an
 * object. The documented API has no separate check-in field, so `checkIn` is
 * worked out here: some valid stay can start on that day.
 *
 * Anything unreadable fails the whole calendar. A night that no period mentions
 * is unavailable. So a fault can hide a free night, but never offer a taken one.
 *
 * @param {unknown} body Lodgify's answer: a list with one entry per room type.
 * @param {null | { date: string, minNights: number | null, maxNights: number | null }[]} rules
 * @param {{ propertyId: number, roomTypeId: number, firstNight: string, nights: number, firstArrival: string }} request
 */
export function normalizeAvailability(body, rules, { propertyId, roomTypeId, firstNight, nights, firstArrival }) {
  const invalid = () => new LodgifyError("INVALID_AVAILABILITY_DATA", { propertyId });
  const entries = Array.isArray(body) ? body.filter((e) => e?.property_id === propertyId && e.room_type_id === roomTypeId) : [];
  if (entries.length !== 1 || !Array.isArray(entries[0].periods) || entries[0].periods.length === 0) throw invalid();

  const open = new Map(); // date → boolean
  for (const period of entries[0].periods) {
    const from = toDayNumber(period?.start);
    const to = toDayNumber(period?.end);
    if (from === null || to === null || to < from || !isCount(period.available) || period.closed_period === undefined) throw invalid();
    const isOpen = period.available > 0 && period.closed_period === null;
    for (let i = 0; i < nights; i += 1) {
      const date = addDays(firstNight, i);
      // If two periods overlap, the unavailable one wins.
      if (date >= period.start && date <= period.end) open.set(date, isOpen && open.get(date) !== false);
    }
  }

  const ruleByDate = new Map((rules ?? []).map((rule) => [rule.date, rule]));
  const plain = Array.from({ length: nights }, (_, i) => {
    const date = addDays(firstNight, i);
    const rule = ruleByDate.get(date);
    return { date, available: open.get(date) === true, minNights: rule?.minNights ?? null, maxNights: rule?.maxNights ?? null };
  });
  const calendar = { firstArrival, lastDeparture: addDays(firstNight, nights) };
  const dayByDate = indexDays(plain);
  return {
    ...calendar,
    days: plain.map((day) => ({ ...day, checkIn: day.date >= firstArrival && listDepartures(calendar, dayByDate, day.date).length > 0 })),
  };
}
