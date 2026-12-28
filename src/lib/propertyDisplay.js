import { CURRENCY, formatAed, isFils } from "../../lib/shared/money.mjs";

/** How property facts are worded. Missing facts give null, and are not shown. */

export const PRICE_UNAVAILABLE = "Select dates for price";

export const getPropertyRoutePath = (property) => `/property/${property.id}`;

/** "From AED 209.00", or null unless the price is a confirmed AED starting price. */
export function formatStartingPrice(price) {
  const valid =
    price?.currency === CURRENCY && price.per === "night" && price.kind === "starting" &&
    isFils(price.amountFils) && price.amountFils > 0;
  return valid ? `From ${formatAed(price.amountFils)}` : null;
}

export function formatFloorArea(area) {
  return area?.sqft ? `${area.sqft.toLocaleString("en-US")} ft²` : null;
}

/** "15:00" → "3:00 PM" */
export function formatTime(time) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time ?? "");
  if (!match) return null;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? "AM" : "PM"}`;
}

/** Drops the "HHH -" prefix that the owner uses in Lodgify titles. */
export const shortName = (name) => name.replace(/^HHH\s*[–-]\s*/i, "") || name;

/** The name that visitors see. See content/propertyContent.js. */
export const publicTitle = (property) => property.title ?? shortName(property.name);

export function photoAlt(property, photo, index) {
  return `${publicTitle(property)} – ${photo?.caption ?? `photo ${index + 1}`}`;
}

export function summarise(text, maxLength = 280) {
  const line = (text ?? "").replace(/\s+/g, " ").trim();
  if (line.length <= maxLength) return line || null;
  const cut = line.slice(0, maxLength - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.-]+$/, "")}…`;
}

/** Facts for cards and headers. Only those that Lodgify confirmed. */
export function propertyFacts(property) {
  return [
    { key: "guests", icon: "group", label: "Guests", value: property.maxGuests },
    { key: "bedrooms", icon: "king_bed", label: "Bedrooms", value: property.bedrooms || null },
    { key: "beds", icon: "bed", label: "Beds", value: property.beds },
    { key: "bathrooms", icon: "shower", label: "Bathrooms", value: property.bathrooms },
    { key: "area", icon: "straighten", label: "Area", value: formatFloorArea(property.floorArea) },
  ].filter((fact) => fact.value !== null && fact.value !== undefined);
}

/** Areas in use, in order, without repeats. */
export function listAreas(properties) {
  return [...new Set(properties.map((property) => property.city).filter(Boolean))];
}

const itemsOf = (property, category) => property.amenities.find((group) => group.category === category)?.items ?? [];

/** "1 king bed, 1 sofa bed", in Lodgify's own words, or null. */
export const sleepingArrangement = (property) => itemsOf(property, "Bedroom").filter((item) => /^\d+ .*\bbeds?$/i.test(item)).join(", ") || null;

const HIGHLIGHTS = [
  { key: "view", icon: "waves", label: (p) => /partial sea view/i.test(p.name) ? "Partial sea view" : /sea view/i.test(p.name) && "Sea view" },
  { key: "balcony", icon: "balcony", label: (p) => (p.rooms?.some(({ key }) => key === "balcony") || itemsOf(p, "Rooms").some((i) => /balcon/i.test(i))) && "Private balcony" },
  { key: "pool", icon: "pool", label: (p) => /swimming pool/i.test(p.description ?? "") && "Swimming pool" },
  { key: "gym", icon: "fitness_center", label: (p) => (/fitness cent/i.test(p.description ?? "") || p.photos.some(({ caption }) => /\bgym\b/i.test(caption ?? ""))) && "Fitness centre" },
  { key: "parking", icon: "local_parking", label: (p) => itemsOf(p, "Parking").find((i) => /included/i.test(i)) ?? itemsOf(p, "Parking")[0] },
  { key: "wifi", icon: "wifi", label: (p) => itemsOf(p, "Internet").find((i) => /wi-?fi/i.test(i)) },
  { key: "air", icon: "ac_unit", label: (p) => itemsOf(p, "Heating and cooling").find((i) => /air/i.test(i)) },
  { key: "laundry", icon: "local_laundry_service", label: (p) => itemsOf(p, "Laundry").find((i) => /washing/i.test(i)) },
];

/** Up to eight things that this home's own Lodgify data confirms. */
export function propertyHighlights(property) {
  return HIGHLIGHTS.map(({ key, icon, label }) => ({ key, icon, label: label(property) })).filter(({ label }) => label);
}

const AMENITY_ORDER = ["Kitchen", "Bathroom", "Bedroom", "Laundry", "Internet", "Entertainment", "Heating and cooling", "Parking", "Outdoor"];
const rank = ({ category }) => (AMENITY_ORDER.includes(category) ? AMENITY_ORDER.indexOf(category) : AMENITY_ORDER.length);

/**
 * Amenities in the order in which guests look for them, each once. Room counts are
 * left out, because the facts above already give them. Safety comes last but is
 * never folded away: `folded` marks groups behind "Show all amenities".
 */
export function amenityGroups(property, visible = 4) {
  const seen = new Set();
  const groups = property.amenities
    .map(({ category, items }) => ({
      category,
      items: items.filter((item) => {
        if (category === "Rooms" && /\b(?:bed ?rooms?|bath ?rooms?|toilets?)$/i.test(item)) return false;
        const known = seen.has(item.toLowerCase());
        seen.add(item.toLowerCase());
        return !known;
      }),
    }))
    .filter(({ items }) => items.length > 0);
  const others = groups.filter(({ category }) => category !== "Safety").sort((a, b) => rank(a) - rank(b));
  const fold = others.length > visible + 1;
  return [
    ...others.map((group, i) => ({ ...group, folded: fold && i >= visible })),
    ...groups.filter(({ category }) => category === "Safety").map((group) => ({ ...group, folded: false })),
  ];
}
