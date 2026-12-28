import { BLOCKED_BUILDING_NAMES, toApprovedArea } from "../config/locationPolicy.mjs";
import { CURRENCY, toFils } from "../shared/money.mjs";
import { countBeds, normalizeAmenities } from "./amenities.mjs";
import { LodgifyError } from "./errors.mjs";
import {
  containsPrivateDetails, findBuildingNames, mentionsBuilding, removeBuildingNames,
  splitHouseRules, toGeneralArea, toPlainLine, toPlainText, toPublicParagraphs,
} from "./text.mjs";

const SQFT_PER_SQM = 10.763910416709722;

const wholeNumber = (value, { min, max }) =>
  Number.isInteger(value) && value >= min && value <= max ? value : null;
const booleanOrNull = (value) => (typeof value === "boolean" ? value : null);

/**
 * Lodgify sends two sets of prices. `min_price` is converted to euros even when
 * `currency_code` says AED. `original_min_price` is in the property's own
 * currency. Only the second is used, and only when AED is confirmed.
 */
export function normalizeStartingPrice(item, staySettings) {
  if (item?.currency_code !== CURRENCY) return null;
  const settingsCurrency = staySettings?.currencyCode ?? null;
  if (settingsCurrency !== null && settingsCurrency !== CURRENCY) return null; // sources disagree
  if (item.price_unit_in_days !== 1) return null; // not a nightly price
  const amountFils = toFils(item.original_min_price);
  if (amountFils === null) return null;
  // A dirham is worth less than a euro, so the AED figure can never be smaller.
  if (typeof item.min_price === "number" && item.original_min_price < item.min_price) return null;
  return { amountFils, currency: CURRENCY, per: "night", kind: "starting" };
}

export function normalizeImageUrl(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  try {
    const url = new URL(text.startsWith("//") ? `https:${text}` : text);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (!/^(?:[a-z\d-]+\.)+[a-z]{2,}$/i.test(url.hostname)) return null; // no IPs or local names
    return url.href;
  } catch {
    return null;
  }
}

function normalizePhotos(rooms, item, buildings) {
  const photos = new Map();
  for (const image of rooms.flatMap((room) => (Array.isArray(room.images) ? room.images : []))) {
    const url = normalizeImageUrl(image?.url);
    if (!url || photos.has(url)) continue;
    // A caption that names a building or unit is dropped whole, not trimmed.
    const raw = typeof image.text === "string" ? image.text : "";
    const line = toPlainLine(raw);
    const isPrivate = containsPrivateDetails(raw) || (line && mentionsBuilding(line, buildings));
    photos.set(url, { url, caption: isPrivate ? null : line });
  }
  const cover = normalizeImageUrl(item.image_url);
  if (cover && !photos.has(cover)) return [{ url: cover, caption: null }, ...photos.values()];
  return [...photos.values()];
}

export function normalizeFloorArea(area, unit) {
  if (typeof area !== "number" || !Number.isFinite(area) || area <= 0) return null;
  const key = typeof unit === "string" ? unit.trim().toLowerCase() : "";
  if (["sqf", "sqft", "ft2"].includes(key)) {
    return { sqft: Math.round(area), sqm: Math.round((area / SQFT_PER_SQM) * 10) / 10 };
  }
  if (["sqm", "m2"].includes(key)) {
    return { sqft: Math.round(area * SQFT_PER_SQM), sqm: Math.round(area * 10) / 10 };
  }
  return null;
}

const toTime = (hour) => {
  const valid = wholeNumber(hour, { min: 0, max: 23 });
  return valid === null ? null : `${String(valid).padStart(2, "0")}:00`;
};

/**
 * Builds the public property object. Each field is named here on purpose:
 * raw objects are never copied, so a new Lodgify field stays private until
 * someone adds it. Address, coordinates, internal name, contact, agreement,
 * channel links and rate settings are deliberately absent.
 *
 * @param {{ item: object, rooms?: object[] | null, staySettings?: object | null }} source
 */
export function normalizeProperty({ item, rooms = null, staySettings = null }) {
  const id = wholeNumber(item?.id, { min: 1, max: Number.MAX_SAFE_INTEGER });
  // Reviewed names plus any learned from private fields. Used only to redact.
  const buildings = [...BLOCKED_BUILDING_NAMES, ...findBuildingNames(item?.city, item?.address)];
  const rawName = toPlainLine(item?.name);
  const cleanName = rawName && toPlainLine(removeBuildingNames(rawName, buildings));
  const city = toApprovedArea(item?.city);
  const name =
    cleanName && !mentionsBuilding(cleanName, buildings) ? cleanName : rawName && `Holiday home${city ? ` in ${city}` : ""}`;
  if (id === null || !name) throw new LodgifyError("INVALID_PROPERTY_DATA", { propertyId: id ?? undefined });

  const roomList = Array.isArray(rooms) ? rooms : [];
  // With several room types, one room's facts would misdescribe the property.
  const room = roomList.length === 1 ? roomList[0] : null;
  const listedRooms = Array.isArray(item.rooms) ? item.rooms : [];
  const roomTypeId = room?.id ?? (listedRooms.length === 1 ? listedRooms[0]?.id : null);

  const region = toGeneralArea(item.state, buildings);
  const country = toPlainLine(item.country);

  const { description, houseRules } = splitHouseRules(toPublicParagraphs(toPlainText(item.description), buildings));

  return {
    id,
    roomTypeId: wholeNumber(roomTypeId, { min: 1, max: Number.MAX_SAFE_INTEGER }),
    name,
    description,
    propertyType: null, // Lodgify's API does not expose one
    generalLocation: [city, region, country].filter(Boolean).join(", ") || null,
    city,
    region,
    country,
    bedrooms: wholeNumber(room?.bedrooms, { min: 0, max: 100 }),
    bathrooms:
      typeof room?.bathrooms === "number" && room.bathrooms > 0 && room.bathrooms <= 100
        ? room.bathrooms
        : null,
    beds: countBeds(room?.amenities),
    maxGuests: wholeNumber(room?.max_people, { min: 1, max: 200 }),
    floorArea: normalizeFloorArea(room?.area, room?.area_unit),
    photos: normalizePhotos(roomList, item, buildings),
    amenities: normalizeAmenities(room?.amenities),
    checkInTime: toTime(staySettings?.checkInHour),
    checkOutTime: toTime(staySettings?.checkOutHour),
    houseRules,
    adultsOnly: booleanOrNull(room?.adults_only),
    petsAllowed: booleanOrNull(room?.pets_allowed),
    startingPrice: normalizeStartingPrice(item, staySettings),
  };
}
