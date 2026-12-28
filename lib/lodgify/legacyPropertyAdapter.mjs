import { staticPropertyAssetsByLodgifyId } from "./staticPropertyAssets.mjs";
import { removeBuildingNames } from "./text.mjs";

/*
 * Converts the normalised model into the shape that the current React pages
 * read, so they work unchanged. Remove it once the pages use the new model.
 *
 * Lodgify facts win. Curated local content only fills what Lodgify lacks or
 * what this phase leaves alone (photos, amenity lists and labels of the two
 * original properties). Statements about payment, cancellation and deposits are
 * not passed on: they are unconfirmed and differ from Lodgify's own terms.
 */

/** Same contact details the site showed before. Pending owner approval. */
const EXISTING_HOST = Object.freeze({
  name: "Holiday Home Host",
  email: "reservations@holidayhomehost.ae",
  phone: "+971501522647",
  website: "holidayhomehost.ae",
});

const AMENITY_GROUP = {
  Kitchen: "kitchen", Bathroom: "bathroom", Laundry: "bathroom", Bedroom: "bathroom",
  "Heating and cooling": "heatingCooling", Entertainment: "entertainment",
  Internet: "internet", Safety: "safety", Parking: "parking", Outdoor: "locationFeatures",
};

const display = (value) => (value === null || value === undefined ? "—" : String(value));

export function formatStartingPrice(price) {
  if (price?.currency !== "AED") return "AED —";
  const dirhams = price.amountFils / 100;
  const digits = Number.isInteger(dirhams) ? 0 : 2;
  return `From AED ${dirhams.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

function to12Hour(time) {
  if (!time) return null;
  const hour = Number(time.slice(0, 2));
  return `${hour % 12 || 12}:00 ${hour < 12 ? "AM" : "PM"}`;
}

function groupAmenities(amenities) {
  const groups = {};
  for (const { category, items } of amenities) {
    const key = AMENITY_GROUP[category];
    if (key) groups[key] = [...(groups[key] ?? []), ...items];
  }
  return groups;
}

/** Total beds, counted from labels such as "2 queen beds". */
function countBeds(amenities) {
  const labels = amenities.find((group) => group.category === "Bedroom")?.items ?? [];
  const total = labels.reduce((sum, label) => sum + Number(/^(\d+) .*beds?$/.exec(label)?.[1] ?? 0), 0);
  return total || null;
}

function shorten(text) {
  const line = (text ?? "").replace(/\s+/g, " ");
  return line.length > 280 ? `${line.slice(0, 277).trim()}…` : line;
}

export function toLegacyProperty(property) {
  const assets = staticPropertyAssetsByLodgifyId[property.id] ?? null;
  const curated = assets?.fullData ?? {};
  const photos = property.photos.map((photo) => photo.url);
  const image = assets?.image ?? photos[0] ?? "/image-3.webp";
  const area = property.floorArea ? `${property.floorArea.sqft.toLocaleString("en-US")} ft²` : null;
  const location = property.generalLocation ?? "";
  const rules = curated.houseRules ?? {};

  return {
    id: String(property.id),
    lodgifyId: property.id,
    slug: String(property.id), // the curated slug names a building; pages route by ID
    title: property.name,
    badge: assets?.badge ?? property.city ?? property.region ?? "Holiday Home",
    badgeDisplay: assets?.badgeDisplay ?? null,
    displayArea: assets?.displayArea ?? null,
    displayResidence: null, // a building name
    displayTitleLine1: assets?.displayTitleLine1 ?? null,
    displayTitleLine2: assets ? property.city : null,
    location,
    guests: display(property.maxGuests ?? assets?.guests),
    bedrooms: display(property.bedrooms ?? assets?.bedrooms),
    beds: display(countBeds(property.amenities) ?? assets?.beds),
    bathrooms: display(property.bathrooms ?? assets?.bathrooms),
    area: display(area ?? assets?.area),
    price: formatStartingPrice(property.startingPrice),
    priceLabel: "per night",
    // The review score is outside the public model. 0 is the existing "no score" value.
    rating: 0,
    currencyCode: property.startingPrice?.currency ?? null,
    shortDescription: shorten(property.description),
    image,
    buttonText: "Check Availability",
    roomTypeId: property.roomTypeId,
    fullData: {
      images: curated.images?.length ? curated.images : photos.length ? photos : [image],
      description: property.description ?? "",
      descriptionIsHtml: false,
      amenities: curated.amenities ?? groupAmenities(property.amenities),
      guestAccess: removeBuildingNames(curated.guestAccess ?? ""),
      houseRules: {
        checkIn: to12Hour(property.checkInTime) ?? rules.checkIn ?? "—",
        checkOut: to12Hour(property.checkOutTime) ?? rules.checkOut ?? "—",
        noPets: property.petsAllowed === null ? rules.noPets : !property.petsAllowed,
        noSmoking: rules.noSmoking,
        smokingNote: rules.smokingNote,
        additionalRules: rules.additionalRules,
      },
      location: {
        address: location,
        mapCode: "Approximate area",
        mapsUrl: `https://maps.google.com/?q=${encodeURIComponent(location || "Ras Al Khaimah")}`,
      },
      host: curated.host ?? EXISTING_HOST,
      reviews: curated.reviews,
      showAdvantage: curated.showAdvantage,
    },
  };
}
