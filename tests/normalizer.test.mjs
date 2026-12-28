import { describe, expect, it } from "vitest";
import { toApprovedArea } from "../lib/config/locationPolicy.mjs";
import { countBeds, normalizeAmenities } from "../lib/lodgify/amenities.mjs";
import { toFils } from "../lib/shared/money.mjs";
import { normalizeFloorArea, normalizeImageUrl, normalizeProperty, normalizeStartingPrice } from "../lib/lodgify/normalizeProperty.mjs";
import { findBuildingNames, removeBuildingNames, splitHouseRules, toGeneralArea, toPlainText, toPublicParagraphs } from "../lib/lodgify/text.mjs";
import { oneBedroom, staySettings, studio, twoBedroom } from "./fixtures/lodgify.mjs";

const normalize = ({ item, rooms }, stay = staySettings()) => normalizeProperty({ item, rooms, staySettings: stay });

describe("the three current properties", () => {
  it("normalises the studio", () => {
    expect(normalize(studio())).toMatchObject({
      id: 848600, roomTypeId: 915765, bedrooms: 1, bathrooms: 1, beds: 1, maxGuests: 2,
      floorArea: { sqft: 490, sqm: 45.5 }, adultsOnly: true, petsAllowed: false,
      checkInTime: "15:00", checkOutTime: "11:00", region: "Ras al Khaimah",
      startingPrice: { amountFils: 13600, currency: "AED", per: "night", kind: "starting" },
    });
  });

  it("normalises the 1 bedroom", () => {
    expect(normalize(oneBedroom())).toMatchObject({
      id: 761286, roomTypeId: 828417, bedrooms: 1, bathrooms: 1, maxGuests: 3,
      floorArea: { sqft: 807, sqm: 75 }, adultsOnly: true, startingPrice: { amountFils: 20900 },
      description: "Luxury 1BR apartment in the newly completed residence (2026) near Al Hamra Mall & Golf Club.\n\n- 24/7 security.",
      houseRules: ["Pets:", "- Pets are not allowed."],
      city: "Hayat Island, Mina Al Arab",
    });
  });

  it("normalises the 2 bedroom", () => {
    expect(normalize(twoBedroom())).toMatchObject({
      id: 796112, roomTypeId: 863264, bedrooms: 2, bathrooms: 3, beds: 2, maxGuests: 5,
      floorArea: { sqft: 1084, sqm: 100.7 }, adultsOnly: false, startingPrice: { amountFils: 42900 },
      city: "Marjan Island", generalLocation: "Marjan Island, Ras al Khaimah, United Arab Emirates",
      name: "HHH - 2 BR in Marjan Island - Sea View",
    });
  });
});

describe("currency: euros must never be shown as AED", () => {
  const priced = (changes, stay) => normalizeStartingPrice({ ...oneBedroom().item, ...changes }, stay ?? staySettings());

  it("uses original_min_price, not min_price", () => {
    expect(priced({}).amountFils).toBe(20900);
  });
  it.each([
    ["original price missing", { original_min_price: undefined }],
    ["original price null", { original_min_price: null }],
    ["currency missing", { currency_code: undefined }],
    ["currency null", { currency_code: null }],
    ["currency EUR", { currency_code: "EUR" }],
    ["currency in lower case", { currency_code: "aed" }],
    ["price as text", { original_min_price: "209" }],
    ["zero", { original_min_price: 0 }],
    ["negative", { original_min_price: -209 }],
    ["not a number", { original_min_price: NaN }],
    ["converted value in the original field", { original_min_price: 53.289138194798575 }],
    ["fields swapped", { original_min_price: 53.28, min_price: 209 }],
    ["monthly price", { price_unit_in_days: 30 }],
    ["price period missing", { price_unit_in_days: undefined }],
  ])("omits the price: %s", (_name, changes) => {
    expect(priced(changes)).toBeNull();
  });
  it("omits the price when rate settings name another currency", () => {
    expect(priced({}, staySettings({ currencyCode: "EUR" }))).toBeNull();
  });
  it("never lets the euro figure into the property object", () => {
    const text = JSON.stringify(normalize(oneBedroom()));
    expect(text).not.toMatch(/53\.28|5328|5329/);
  });
  it("stores exact fils", () => {
    expect([toFils(0.1 + 0.2), toFils(1999.99), toFils(1.005), toFils(1e15)]).toEqual([30, 199999, null, null]);
  });
});

describe("missing information stays missing", () => {
  it("uses null and empty lists, never guesses", () => {
    expect(normalizeProperty({ item: { id: 5, name: "New home" } })).toEqual({
      id: 5, roomTypeId: null, name: "New home", description: null, propertyType: null,
      generalLocation: null, city: null, region: null, country: null, bedrooms: null, bathrooms: null,
      beds: null, maxGuests: null, floorArea: null, photos: [], amenities: [], checkInTime: null, checkOutTime: null,
      houseRules: null, adultsOnly: null, petsAllowed: null, startingPrice: null,
    });
  });
  it.each([[{}], [null], [{ id: "5", name: "x" }], [{ id: 5 }], [{ id: 5, name: "  " }]])("rejects an unusable record %j", (item) => {
    expect(() => normalizeProperty({ item })).toThrow(expect.objectContaining({ code: "INVALID_PROPERTY_DATA" }));
  });
  it("does not describe a multi-room property with one room's facts", () => {
    const { item, rooms } = twoBedroom();
    const result = normalizeProperty({ item: { ...item, rooms: [{ id: 1 }, { id: 2 }] }, rooms: [rooms[0], { ...rooms[0], id: 2 }] });
    expect(result).toMatchObject({ roomTypeId: null, bedrooms: null, maxGuests: null });
  });
  it("treats zero bathrooms and guests as unknown", () => {
    const { item, rooms } = studio();
    expect(normalize({ item, rooms: [{ ...rooms[0], bathrooms: 0, max_people: 0 }] })).toMatchObject({ bathrooms: null, maxGuests: null });
  });
});

describe("images", () => {
  it("turns // links into https", () => {
    expect(normalizeImageUrl("//l.icdbcdn.com/oh/a.jpg?f=32")).toBe("https://l.icdbcdn.com/oh/a.jpg?f=32");
  });
  it.each(["javascript:alert(1)", "data:image/svg+xml;base64,AAAA", "http://l.icdbcdn.com/a.jpg", "file:///etc/passwd", "blob:https://x.com/1",
    "//user:pass@x.com/a.jpg", "//127.0.0.1/a.jpg", "//localhost/a.jpg", "//[::1]/a.jpg", "//x.com:8443/a.jpg", "/local.jpg", "", null, 42])("rejects %j", (url) => {
    expect(normalizeImageUrl(url)).toBeNull();
  });
  it("removes duplicates and unsafe images, and keeps the order", () => {
    const { item, rooms } = studio();
    rooms[0].images.push({ text: "x", url: "javascript:alert(1)" }, rooms[0].images[0]);
    const photos = normalize({ item, rooms }).photos;
    expect(photos).toHaveLength(3);
    expect(photos[1]).toEqual({ url: "https://l.icdbcdn.com/oh/848600-living.jpg?f=32", caption: "Living room" });
  });
});

describe("descriptions", () => {
  it.each([
    ["<p>Hi</p><script>alert(1)</script>", "Hi"],
    ["<img src=x onerror=alert(1)>Hi", "Hi"],
    ["Hi<img src=x onerror=alert(1)", "Hi"],
    ["&lt;script&gt;alert(1)&lt;/script&gt;Hi", "Hi"],
    ["&amp;lt;img src=x onerror=alert(1)&amp;gt;Hi", "Hi"],
    ["<scr<script>x</script>ipt>Hi", "Hi"],
    ["<style>p{}</style><!-- secret -->Hi", "Hi"],
    ["<a href='javascript:alert(1)'>Link</a>", "Link"],
    ["One<br>Two", "One\n\nTwo"],
  ])("makes %j safe", (html, expected) => {
    const result = toPlainText(html);
    expect(result).not.toMatch(/[<>]|onerror|alert/);
    expect(result.replace(/\s+/g, "")).toBe(expected.replace(/\s+/g, ""));
  });
  it("keeps ordinary wording, prices and sizes", () => {
    const text = "1 bedroom, 2 bathrooms, 24/7 security, AED 1,500 fee, 25 min to RKT Airport. The apartment has 1 bathroom. Apartment 2 bedrooms.";
    expect(toPlainText(text)).toBe(text);
  });
  it("returns null for empty input", () => {
    expect([toPlainText(""), toPlainText("<p> </p>"), toPlainText(null), toPlainText({})]).toEqual([null, null, null, null]);
  });
});

describe("floor area", () => {
  it.each([[807, "sqf", { sqft: 807, sqm: 75 }], [100.69, "sqm", { sqft: 1084, sqm: 100.7 }], [100.69, " SQM ", { sqft: 1084, sqm: 100.7 }]])("converts %d %s", (area, unit, expected) => {
    expect(normalizeFloorArea(area, unit)).toEqual(expected);
  });
  it.each([[807, "acre"], [807, null], [0, "sqf"], [-1, "sqm"], ["807", "sqf"], [NaN, "sqf"]])("returns null for %j %j", (area, unit) => {
    expect(normalizeFloorArea(area, unit)).toBeNull();
  });
});

describe("amenities", () => {
  const one = (name, text, prefix = null, group = "cooking") => normalizeAmenities({ [group]: [{ name, text, prefix }] });

  it("translates known codes and counts", () => {
    expect(one("RoomsBalcony", "1 RoomsBalcony", "1", "room")).toEqual([{ category: "Rooms", items: ["1 balcony"] }]);
    expect(one("RoomsBathroom", "3 Bathroom", "3", "room")).toEqual([{ category: "Rooms", items: ["3 bathrooms"] }]);
    expect(one("LaundryHangers", "Bathroom & Laundry", null, "laundry")).toEqual([{ category: "Laundry", items: ["Hangers"] }]);
  });
  it("shows a new amenity when Lodgify sends readable words", () => {
    expect(one("CookingEatingWineCooler", "Wine cooler")).toEqual([{ category: "Kitchen", items: ["Wine cooler"] }]);
  });
  it.each([["CookingEatingWineCooler", "CookingEatingWineCooler"], ["X", "MiscellaneousNewThing"], ["X", "new_thing"], ["X", ""], ["X", null], ["constructor", null]])("omits the internal code %s / %j", (name, text) => {
    expect(one(name, text)).toEqual([]);
  });
  it("ignores malformed input", () => {
    expect([normalizeAmenities(null), normalizeAmenities({ cooking: "x" }), normalizeAmenities({ cooking: [null, 1] })]).toEqual([[], [], []]);
  });
});

describe("building names", () => {
  const pacific = findBuildingNames("Pacific Tower - Marjan Island", "Pacific Residence Marjan");
  it("learns a building name from private fields, but not ordinary words", () => {
    expect(pacific).toEqual(["Pacific"]);
    expect(findBuildingNames("Hayat Island", "Bay residence Tower 2", null)).toEqual([]);
  });
  it.each([
    ["Pacific Tower - Marjan Island", "Marjan Island"],
    ["Marjan Island, Pacific Tower 3", "Marjan Island"],
    ["Hayat Island - Mina Al Arab", "Hayat Island - Mina Al Arab"],
    ["Ras al Khaimah", "Ras al Khaimah"],
    ["Pacific Tower", null],
    ["", null],
  ])("reduces %j to the area %j", (value, area) => {
    expect(toGeneralArea(value, pacific)).toBe(area);
  });
  it.each([
    ["Apartment in Pacific, Al Marjan Island.", "Apartment in Al Marjan Island."],
    ["Beach access within the Pacific community.", "Beach access within the community."],
    ["The newly completed Bay Residences (2026) on Hayat Island", "The newly completed residence (2026) on Hayat Island"],
    ["Stay in Bay Residences today", "Stay in a residence today"],
    ["Bay residence tower 2 lobby", "residence lobby"],
    ["Register with building management. The building has parking.", "Register with building management. The building has parking."],
  ])("rewrites %j", (text, expected) => {
    expect(removeBuildingNames(text, pacific)).toBe(expected);
  });
});

describe("reviewed locations", () => {
  it.each([
    ["Pacific Tower - Marjan Island", "Marjan Island"],
    ["Hayat Island - Mina Al Arab", "Hayat Island, Mina Al Arab"],
    ["Secret Heights", null],
    [null, null],
  ])("maps %j to %j", (city, area) => {
    expect(toApprovedArea(city)).toBe(area);
  });
  it("shows only emirate and country for an area nobody has reviewed", () => {
    const { item, rooms } = studio();
    expect(normalize({ item: { ...item, city: "Azure Heights Block" }, rooms })).toMatchObject({
      city: null, generalLocation: "Ras al Khaimah, United Arab Emirates",
    });
  });
  it("uses a neutral title when the building cannot be removed cleanly", () => {
    const { item, rooms } = studio();
    const result = normalize({ item: { ...item, name: "Pacific Tower" }, rooms });
    expect(result.name).not.toMatch(/pacific|tower/i);
    expect(result.name.length).toBeGreaterThan(3);
  });
  it("drops a paragraph that still names a building after rewriting", () => {
    expect(toPublicParagraphs("Good text\n\nPacificPacific Tower Tower", ["Pacific"]) ?? "").not.toMatch(/tower tower/i);
  });
});

describe("house rules", () => {
  it("splits one long line into a description and rules", () => {
    const result = normalize(studio());
    expect(result.description.split("\n\n")).toEqual([
      "Welcome to your newly furnished studio in the newly completed residence (2026).",
      "Bedroom", "- The bedroom has a Queen-sized bed.", "- Built-in wardrobes.",
      "Balcony", "- The balcony has sea views.",
    ]);
    expect(result.houseRules).toEqual(["Smoking:", "- Smoking is only allowed on the balcony.", "- Violation fee of AED 1,500.", "Pets:", "- Pets are not allowed."]);
  });
  it("recognises a heading, and keeps list items as items", () => {
    const result = normalize(twoBedroom());
    expect(result.houseRules).toEqual(["No smoking inside."]);
    expect(result.description).toContain("- Dedicated parking space.");
  });
  it("invents no rules when the owner wrote none", () => {
    expect(splitHouseRules("A lovely home - near the beach.")).toEqual({ description: "A lovely home - near the beach.", houseRules: null });
  });
});

describe("beds", () => {
  const sleeping = (...beds) => ({ sleeping: beds.map(([name, prefix]) => ({ name, prefix })) });
  it("adds up the listed beds, and ignores bed linen", () => {
    expect(countBeds(sleeping(["SleepingKingBed", "1"], ["SleepingStudioCouch", "1"], ["SleepingBedLinen", null]))).toBe(2);
  });
  it.each([[null], [{}], [sleeping(["SleepingBedLinen", null])], [sleeping(["SleepingKingBed", "many"])]])("is unknown for %j", (groups) => {
    expect(countBeds(groups)).toBeNull();
  });
});
