export const DAYS_PER_MONTH = 30.4; // average days in a month
const MONTHS = 12;

/** A number from the visitor, or null. Nothing is filled in for them. */
export function readNumber(text, max) {
  const value = String(text).trim() === "" ? NaN : Number(text);
  return Number.isFinite(value) && value >= 0 && value <= max ? value : null;
}

/** What is wrong with a figure, in words for the visitor, or null. An empty field is not a mistake. */
export function numberProblem(text, max, { unreadable = false } = {}) {
  if (unreadable) return "Please enter a number, using digits only.";
  if (String(text).trim() === "") return null;
  const value = Number(text);
  if (!Number.isFinite(value)) return "Please enter a number, using digits only.";
  if (value < 0) return "Please enter zero or more.";
  return value > max ? `Please enter ${max.toLocaleString("en-US")} or less.` : null;
}

/**
 * Gross revenue − management fee − other costs = result. Every figure is the visitor's
 * own: no rate, occupancy or fee is suggested. A result needs all of them, so a missing
 * cost can never make it look better.
 *
 * @param {{ rate: number|null, occupancy: number|null, feePercent: number|null, costs: number|null }} input
 */
export function estimate({ rate, occupancy, feePercent, costs }) {
  const revenue = rate === null || occupancy === null ? null : rate * DAYS_PER_MONTH * (occupancy / 100);
  const fee = revenue === null || feePercent === null ? null : revenue * (feePercent / 100);
  const result = fee === null || costs === null ? null : revenue - fee - costs;
  return { revenue, yearlyRevenue: revenue === null ? null : revenue * MONTHS, fee, result, yearlyResult: result === null ? null : result * MONTHS };
}
