// @vitest-environment jsdom
import { cleanup, configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App.jsx";
import { CLAIMS, isWithheld, publicText, splitSentences } from "../src/content/approvalGate.js";
import { PROPERTY_CONTENT } from "../src/content/propertyContent.js";
import { PropertiesProvider } from "../src/context/PropertiesProvider.jsx";
import { presentProperty } from "../src/lib/presentProperty.js";
import { clearPropertyCache } from "../src/lib/propertiesApi.js";
import { amenityGroups, propertyHighlights, publicTitle, sleepingArrangement } from "../src/lib/propertyDisplay.js";
import { json } from "./fixtures/lodgify.mjs";
import { PUBLIC_PROPERTIES } from "./fixtures/publicProperties.mjs";

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const RAW = Object.fromEntries(PUBLIC_PROPERTIES.map((p) => [p.id, p]));
const HOMES = [
  [848600, "Studio Apartment on Hayat Island", "2", "From AED 136.00"],
  [761286, "1 Bedroom Apartment on Hayat Island", "3", "From AED 209.00"],
  [796112, "2 Bedroom Apartment on Marjan Island", "5", "From AED 429.00"],
];
const IDS = HOMES.map(([id]) => id);
/** Everything that waits for the client's approval, however Lodgify words it. */
const UNAPPROVED = /AED\s?1,?500|AED\s?1,?000|AED\s?1[05]0\b|violation|replacement fee|passport|licen[sc]|24\s?\/\s?7|always available|airbnb|booking channels?|five-star|InterContinental|Anantara|Al Hamra Mall|\d+\s?min|1 hour to|additional (?:cost|charge|fee)|deposit of|Bay Residence|Pacific/i;

const serve = (list = PUBLIC_PROPERTIES) => vi.stubGlobal("fetch", vi.fn(async (path) => {
  if (path === "/api/properties") return json({ properties: list });
  const found = list.find((p) => path === `/api/properties/${p.id}`);
  return found ? json({ property: found }) : json({ error: { code: "LODGIFY_UNAVAILABLE" } }, 503);
}));
const open = async (path) => {
  render(<MemoryRouter initialEntries={[path]}><PropertiesProvider><App /></PropertiesProvider></MemoryRouter>);
  await waitFor(() => expect(document.querySelector(path === "/" ? ".property-wrap:not([aria-busy])" : ".pd-title")).toBeTruthy());
};
const page = () => document.querySelector(".pd-page");
const srcs = (selector) => [...document.querySelectorAll(`${selector} img`)].map((img) => img.getAttribute("src"));

beforeEach(() => {
  clearPropertyCache();
  window.scrollTo = () => {};
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  document.head.innerHTML = "";
});

describe("approval gate", () => {
  it("has no claim approved yet, and names every one in the client's document", () => {
    const doc = readFileSync("docs/PENDING_PROPERTY_CONTENT.md", "utf8");
    for (const { id, approved } of CLAIMS) {
      expect(approved, id).toBe(false);
      expect(doc, id).toContain(`\`${id}\``);
    }
  });

  it.each([
    "There is a charge of AED 1000 for each lost access card.", "Violation fee: AED 2,750.", "A fee of 300 dirhams applies.",
    "Early requests are subject to additional charges.", "Passport copies must be submitted before check-in.", "This apartment is fully licensed.",
    "24/7 security.", "Message us through the Airbnb app.", "The atmosphere of a gated five-star resort.", "25 min to RKT Airport.", "A security deposit is due on arrival.",
  ])("holds back: %s", (sentence) => expect(isWithheld(sentence)).toBe(true));

  it.each([
    "Smoking is only allowed on the balcony.", "Pets are not allowed in the property.", "Plenty of storage space with built-in wardrobes.",
    "The included cleaning fee covers the apartment cleaning before and after your stay.", "On-site fitness center and swimming pool.",
  ])("lets through: %s", (sentence) => expect(publicText(sentence)).toBe(sentence));

  it("removes one sentence and keeps its neighbours, also in run-on text", () => {
    expect(publicText("The pool is open. 24/7 security. Towels are provided.")).toBe("The pool is open. Towels are provided.");
    expect(splitSentences("Contact: 1) Airbnb Messaging: ask us. 2) Phone: call us.")).toEqual(["Contact:", "Airbnb Messaging: ask us.", "Phone: call us."]);
  });

  it("publishes a sentence as it stands once its claim is approved", () => {
    const approved = CLAIMS.map((claim) => (claim.id === "licensing" ? { ...claim, approved: true } : claim));
    expect(publicText("This apartment is fully licensed.", approved)).toBe("This apartment is fully licensed.");
    expect(publicText("24/7 security.", approved)).toBe("");
  });
});

describe("content of each home", () => {
  it.each(IDS)("changes no fact, price or ID of %i", (id) => {
    const { name, startingPrice, maxGuests, bedrooms, bathrooms, beds, floorArea, amenities, checkInTime, roomTypeId } = RAW[id];
    expect(presentProperty(RAW[id])).toMatchObject({ id, name, startingPrice, maxGuests, bedrooms, bathrooms, beds, floorArea, amenities, checkInTime, roomTypeId });
  });

  it.each(HOMES)("gives %i its short title only for the Lodgify name it was written for", (id, title) => {
    expect(publicTitle(presentProperty(RAW[id]))).toBe(title);
    expect(publicTitle(presentProperty({ ...RAW[id], name: "HHH - A new name" }))).toBe("A new name");
  });

  it.each(IDS)("shows only photos of %i for its rooms and area, and the right ones", (id) => {
    const home = presentProperty(RAW[id]);
    for (const { key, photoIndex } of home.rooms) {
      const wanted = PROPERTY_CONTENT[id].rooms.find((room) => room.key === key).photo;
      if (!wanted) expect(photoIndex).toBe(-1);
      else {
        expect(home.photos[photoIndex].url, key).toContain(wanted);
        expect(RAW[id].photos.some(({ url }) => url.includes(wanted)), key).toBe(true);
        for (const other of IDS.filter((x) => x !== id)) expect(JSON.stringify(RAW[other].photos)).not.toContain(wanted);
      }
    }
    expect(home.photos[home.areaPhotoIndex].url).toContain(PROPERTY_CONTENT[id].areaPhoto);
  });

  it("shows a room as text when its photo is gone from Lodgify", () => {
    const home = presentProperty({ ...RAW[761286], photos: RAW[761286].photos.slice(0, 1) });
    expect(home.rooms.map(({ photoIndex }) => photoIndex)).toEqual([-1, -1, -1, -1, -1]);
  });

  it("contains no price, number of guests or unapproved claim in the edited texts", () => {
    for (const { title, intro, about, rooms } of Object.values(PROPERTY_CONTENT)) {
      const text = [title, intro, about, ...rooms.map((room) => room.text)].join(" ");
      expect(text).not.toMatch(UNAPPROVED);
      expect(text).not.toMatch(/AED|\bguests? ?: ?\d|\d+ guests|resort|private beach/i);
      for (const sentence of splitSentences(text)) expect(isWithheld(sentence), sentence).toBe(false);
    }
  });

  it("reads a new home from Lodgify's own text, without unapproved sentences", () => {
    const home = presentProperty({ ...RAW[761286], id: 999001, name: "HHH - Fourth home", photos: RAW[761286].photos });
    expect(publicTitle(home)).toBe("Fourth home");
    expect(home.rooms.map(({ key }) => key)).toEqual(["bedroom", "bathroom", "kitchen", "living", "balcony"]);
    expect(home.photos[home.rooms[0].photoIndex].caption).toBe("Bed room");
    expect(home.intro).toContain("Luxury 1BR apartment");
    expect(JSON.stringify([home.intro, home.rooms, home.description, home.houseRuleGroups])).not.toMatch(UNAPPROVED);
  });

  it("copes with a home that has no text, amenities, photos or rules", () => {
    const home = presentProperty({ ...RAW[848600], id: 999002, description: null, amenities: [], photos: [], houseRules: null, city: null });
    expect([home.intro, home.about, home.rooms, home.areaText]).toEqual([null, null, [], null]);
    expect(amenityGroups(home)).toEqual([]);
  });
});

describe("amenities and highlights", () => {
  it.each(IDS)("lists every amenity of %i once, with safety never folded away", (id) => {
    const groups = amenityGroups(presentProperty(RAW[id]));
    const items = groups.flatMap((group) => group.items);
    expect(new Set(items).size).toBe(items.length);
    const expected = RAW[id].amenities.flatMap((g) => g.items).filter((item) => !/(?:bed ?rooms?|bath ?rooms?|toilets?)$/i.test(item));
    expect([...items].sort()).toEqual([...new Set(expected)].sort());
    expect(groups.find(({ category }) => category === "Safety").folded).toBe(false);
    expect(groups[0].category).toBe("Kitchen");
  });

  it("names only what the home's own data confirms", () => {
    const labels = (id) => propertyHighlights(presentProperty(RAW[id])).map(({ label }) => label);
    expect(labels(848600)).toContain("Partial sea view");
    expect(labels(848600)).not.toContain("Sea view");
    expect(labels(761286)).toEqual(expect.arrayContaining(["Sea view", "Private balcony", "Parking included"]));
    expect(labels(796112)).toContain("Parking available");
    expect(propertyHighlights(presentProperty({ ...RAW[796112], id: 5, name: "Plain", description: null, amenities: [], photos: [] }))).toEqual([]);
  });

  it("takes the beds from Lodgify, never from the number of guests", () => {
    expect(IDS.map((id) => sleepingArrangement(RAW[id]))).toEqual(["1 queen bed", "1 king bed, 1 sofa bed", "2 queen beds, 1 sofa bed"]);
    expect(sleepingArrangement({ ...RAW[848600], amenities: [], maxGuests: 9 })).toBeNull();
  });
});

describe("house rules", () => {
  const texts = (id) => Object.fromEntries(presentProperty(RAW[id]).houseRuleGroups.map(({ title, lines }) => [title, lines.join(" ")]));

  it.each(IDS)("groups the rules of %i and leaves out what is not approved", (id) => {
    const rules = texts(id);
    expect(Object.keys(rules)).toEqual(expect.arrayContaining(["Check-in and check-out", "Registration and arrival", "Smoking", "Pets", "Supplies and additional services", "Cleaning"]));
    expect(rules).not.toHaveProperty("Lost or damaged items"); // nothing left without its fees
    expect(JSON.stringify(rules)).not.toMatch(UNAPPROVED);
    expect(rules["Check-in and check-out"]).toContain("You can check in from 3:00 PM. Please check out by 11:00 AM.");
    expect(rules["Registration and arrival"]).toBe("Your booking confirmation will contain the relevant contact and arrival instructions.");
    expect(rules.Smoking).toMatch(/strictly prohibited/i);
  });

  it("keeps the notice about construction near the Marjan home, and only there", () => {
    expect(texts(796112)["Good to know"]).toContain("construction activity");
    expect(texts(761286)).not.toHaveProperty("Good to know");
  });
});

describe("property page", () => {
  it.each(HOMES)("shows home %i with its own facts and nothing unapproved", async (id, title, guests, price) => {
    serve();
    await open(`/property/${id}`);
    expect(document.querySelector("h1").textContent).toBe(title);
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(page().querySelector(".pd-price-block .price").textContent).toBe(price);
    expect(page().querySelector(".pd-stat-value").textContent).toBe(guests);
    fireEvent.click(screen.getByRole("button", { name: "Show all amenities" }));
    page().querySelectorAll(".accordion button").forEach((button) => fireEvent.click(button));
    expect(page().textContent).not.toMatch(UNAPPROVED);
    const own = RAW[id].photos.map(({ url }) => url.split("?")[0]);
    expect(srcs(".pd-page").filter((src) => src.startsWith("http")).every((src) => own.includes(src.split("?")[0]))).toBe(true);
    expect(page().innerHTML).not.toMatch(/localhost|wa\.me\/(?!971585018581\b)|mailto:(?!info@|reservations@)/);
  });

  it("keeps each page's title and description its own, without unapproved text", async () => {
    const seen = new Set();
    for (const id of IDS) {
      serve();
      await open(`/property/${id}`);
      await waitFor(() => expect(document.title).toContain(HOMES.find(([x]) => x === id)[1]));
      const description = document.querySelector('meta[name="description"]').content;
      expect(description).not.toMatch(UNAPPROVED);
      expect(description.length).toBeLessThanOrEqual(161);
      seen.add(document.title).add(description);
      cleanup();
      clearPropertyCache();
    }
    expect(seen.size).toBe(6);
  });

  it("never shows the building sign, also not in the viewer", async () => {
    serve();
    await open("/property/761286");
    expect(document.body.innerHTML).not.toMatch(/cd39c1c3|10206a6a|bacb3ed1|image-[125]\.webp/);
    expect(screen.getByRole("button", { name: "All 13 photos" })).toBeTruthy();
    expect(srcs(".pd-gallery")).toHaveLength(13);
  });

  it("uses the view from the balcony without the sign, on every page", () => {
    expect(PROPERTY_CONTENT[761286].rooms.at(-1).image.src).toBe("/balcony-view.webp");
    for (const file of ["src/components/Experience.jsx", "src/components/Explore.jsx", "src/pages/PropertyOwners.jsx", "src/site.css", "src/styles.css"]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/image-[125]\.webp/);
    }
  });

  it("opens a room's photo in the viewer, and swipes on touch screens", async () => {
    serve();
    await open("/property/761286");
    fireEvent.click(screen.getByRole("button", { name: "Open photo: Bathroom" }));
    expect(document.querySelector("#lightboxImg").src).toContain("8b4ca52d");
    const counter = () => Number.parseInt(document.querySelector(".pd-lb-counter").textContent, 10);
    const swipe = (x, y, fingers = 1) => {
      const stage = document.querySelector(".lightbox-stage");
      fireEvent.touchStart(stage, { touches: Array.from({ length: fingers }, () => ({ clientX: 200, clientY: 200 })) });
      fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 200 + x, clientY: 200 + y }] });
    };
    const start = counter();
    swipe(-120, 10);
    expect(counter()).toBe(start + 1);
    swipe(120, 0);
    expect(counter()).toBe(start);
    swipe(-20, 0); // too short
    swipe(-60, 160); // mostly vertical
    swipe(-150, 0, 2); // two fingers zoom
    expect(counter()).toBe(start);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.querySelector(".pd-lightbox")).toBeNull();
  });

  it("folds amenities and rules in a way that assistive technology understands", async () => {
    serve();
    await open("/property/761286");
    const more = screen.getByRole("button", { name: "Show all amenities" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelectorAll(".pd-amenity-group:not([hidden])")).toHaveLength(5);
    expect(document.querySelector(`#${more.getAttribute("aria-controls")}`)).toBeTruthy();
    fireEvent.click(more);
    expect(document.querySelectorAll(".pd-amenity-group[hidden]")).toHaveLength(0);
    const smoking = screen.getByRole("button", { name: "Smoking" });
    fireEvent.click(smoking);
    expect(smoking.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(smoking.getAttribute("aria-controls")).hidden).toBe(false);
  });

  it("shows no unapproved text on the homepage or in the menus", async () => {
    serve();
    await open("/");
    document.querySelector(".footer-company").remove(); // the approved registration
    expect(document.body.textContent).not.toMatch(UNAPPROVED);
    expect([...document.querySelectorAll(".property-title")].map((n) => n.textContent).sort()).toEqual(HOMES.map(([, title]) => title).sort());
  });
});
