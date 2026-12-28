/**
 * Reviewed public location wording. Server-side only.
 *
 * Policy: general area, emirate and country. Never a building, tower or address.
 *
 * Only areas listed here are ever named. A property in any other area still
 * appears, with the emirate and country alone, until its area is reviewed and
 * added. That is safer than trusting whatever was typed in Lodgify.
 */
export const APPROVED_AREAS = Object.freeze([
  { match: /\bhayat island\b/i, name: "Hayat Island, Mina Al Arab" },
  { match: /\bmarjan island\b/i, name: "Marjan Island" },
]);

/** Building names that must never be shown, even when they stand alone. */
export const BLOCKED_BUILDING_NAMES = Object.freeze(["Pacific", "Bay Residences", "Bay Residence"]);

export function toApprovedArea(city) {
  if (typeof city !== "string") return null;
  return APPROVED_AREAS.find((area) => area.match.test(city))?.name ?? null;
}
