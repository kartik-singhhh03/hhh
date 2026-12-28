/**
 * The only place where prices are read, checked and written as text.
 * Used by the server and the browser, so both follow the same rules.
 *
 * Money is held as whole fils (AED 1 = 100 fils). Decimal dirhams exist only at
 * the two edges: when an amount arrives from Lodgify, and when it is displayed.
 */
export const CURRENCY = "AED";

/** Any whole number of fils, including negative ones. */
export const isFils = (value) => Number.isSafeInteger(value);

/**
 * A decimal AED amount as whole fils, or null. A discount is negative.
 * More than two decimals is a sign of converted money, so it is refused.
 */
export function toSignedFils(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return null;
  const fils = Math.round(amount * 100);
  if (!isFils(fils) || Math.abs(amount * 100 - fils) > 1e-6) return null;
  return fils === 0 ? 0 : fils; // never -0
}

/** A price or total: more than zero, or null. */
export function toFils(amount) {
  const fils = toSignedFils(amount);
  return fils !== null && fils > 0 ? fils : null;
}

export const sumFils = (amounts) => amounts.reduce((total, amount) => total + amount, 0);

const formatter = new Intl.NumberFormat("en-AE", {
  style: "currency", currency: CURRENCY, currencyDisplay: "code",
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});

/** 13600 → "AED 136.00", -2250 → "-AED 22.50". Null for anything that is not fils. */
export function formatAed(fils) {
  if (!isFils(fils)) return null;
  return formatter.format(fils / 100).replace(/\u00a0/g, " ");
}
