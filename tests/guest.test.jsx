// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App.jsx";
import { DESTINATION_PHOTOS } from "../src/content/destinationPhotos.js";
import { EXPLORE_RAK } from "../src/content/guestPages.js";
import { formatPhone, getApprovedBusinessValue } from "../src/config/business.js";
import { FAQ_CATEGORIES } from "../src/content/guestFaq.js";
import { PropertiesProvider } from "../src/context/PropertiesProvider.jsx";
import { clearPropertyCache } from "../src/lib/propertiesApi.js";
import { createLodgifyClient } from "../lib/lodgify/client.mjs";
import { createPropertyHandlers } from "../lib/lodgify/propertiesHandler.mjs";
import { createPropertyService } from "../lib/lodgify/propertyService.mjs";
import { allProperties, fakeLodgify, json, studio } from "./fixtures/lodgify.mjs";

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const PAGES = {
  "/guest-faq": "Guest FAQ",
  "/booking-terms": "Booking Terms and Cancellation",
  "/security-deposit": "Security Deposit",
  "/explore-rak": "Explore Ras Al Khaimah",
  "/special-offers": "Special Offers and Monthly Stays",
};
const OTHER_PAGES = ["/", "/about", "/services", "/commission", "/how-it-works", "/property-owners", "/roi-calculator", "/gallery", "/contact", "/post-handover-services", "/partnerships", "/partnership-agreements", "/real-estate-agencies"];

function serve(entries = allProperties(), { down = false } = {}) {
  const quiet = () => {};
  const client = createLodgifyClient({ apiKey: "k", fetchImpl: fakeLodgify(entries).fetchImpl, log: quiet });
  const handlers = createPropertyHandlers({ service: createPropertyService({ client, log: quiet }), log: quiet });
  vi.stubGlobal("fetch", vi.fn(async (path) => {
    if (down || !path.startsWith("/api/properties")) return json({ error: { code: "LODGIFY_UNAVAILABLE" } }, 503);
    const res = { setHeader() {}, end(body) { this.body = body; } };
    await (path === "/api/properties" ? handlers.list : handlers.detail)({ method: "GET", url: path }, res);
    return json(res.body, res.statusCode);
  }));
}
const open = async (path) => {
  render(<MemoryRouter initialEntries={[path]}><PropertiesProvider><App /></PropertiesProvider></MemoryRouter>);
  await waitFor(() => expect(document.querySelector("h1")).toBeTruthy());
};
const homesLoaded = () => waitFor(() => expect(document.querySelectorAll('.nav-dropdown-item[href^="/property/"]').length).toBeGreaterThan(0));
const main = () => document.querySelector("main");
const question = (name) => screen.getByRole("button", { name });
const answer = (name) => {
  if (question(name).getAttribute("aria-expanded") === "false") fireEvent.click(question(name));
  return document.getElementById(question(name).getAttribute("aria-controls"));
};
const allAnswers = () => {
  main().querySelectorAll(".accordion button").forEach((button) => fireEvent.click(button));
  return main().textContent;
};

beforeEach(() => {
  clearPropertyCache();
  window.scrollTo = () => {};
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  document.head.innerHTML = "";
  vi.unstubAllEnvs();
});

describe("guest pages", () => {
  it.each(Object.entries(PAGES))("%s has its own heading, title, description and address", async (path, heading) => {
    serve();
    await open(path);
    expect([...document.querySelectorAll("h1")].map((h) => h.textContent)).toEqual([heading]);
    expect(document.title).toBe(`${heading} | Holiday Home Host`);
    expect(document.querySelector('meta[name="description"]').content.length).toBeGreaterThan(60);
    expect(document.querySelector('link[rel="canonical"]').href).toBe(`https://holidayhomehost.ae${path}`);
    expect(main().textContent.length).toBeGreaterThan(400);
  });

  it("have no title or description in common with another page", async () => {
    const seen = new Map();
    for (const path of [...Object.keys(PAGES), ...OTHER_PAGES]) {
      serve();
      await open(path);
      for (const text of [document.title, document.querySelector('meta[name="description"]').content]) {
        expect(seen.get(text), `${path}: ${text}`).toBeUndefined();
        seen.set(text, path);
      }
      cleanup();
    }
  });

  it.each(Object.keys(PAGES))("%s uses headings in order, and names every link and button", async (path) => {
    serve();
    await open(path);
    await homesLoaded();
    const levels = [...main().querySelectorAll("h1,h2,h3,h4")].map((h) => Number(h.tagName[1]));
    levels.reduce((previous, level) => {
      expect(level - previous, levels.join()).toBeLessThanOrEqual(1);
      return level;
    });
    for (const element of main().querySelectorAll("a, button")) {
      const name = element.getAttribute("aria-label") ?? element.textContent;
      expect(name.trim()).not.toMatch(/^(?:|click here|here|read more|more)$/i);
    }
    for (const img of main().querySelectorAll("img")) expect(img.alt.length).toBeGreaterThan(5);
  });

  it("shows a helpful page, not an empty one, for an unknown address", async () => {
    serve();
    await open("/no-such-page");
    expect(document.querySelector("h1").textContent).toBe("We couldn’t find this page");
    expect(document.title).toBe("Page Not Found | Holiday Home Host");
    expect(document.querySelector('link[rel="canonical"]').href).toBe("https://holidayhomehost.ae/");
  });
});

describe("content safety", () => {
  const FORBIDDEN = {
    "a deposit amount": /1,?500|AED ?[\d,]+(?![\d,.])/,
    "a discount": /\d+ ?%|friends|family discount|promo(?:tion)? code/i,
    "a cancellation promise": /non-?refundable|full(?:y)? refund|free cancellation|\d+ days?/i,
    "a refund or release promise": /\d+ hours|will be refunded|automatically|refundable deposit/i,
    "a response time": /within (?:\d+|two|a few) (?:hours|minutes)|24\/7|round-the-clock/i,
    "a confirmed booking": /(?:booking|reservation) (?:is|has been) confirmed(?! only)|payment successful/i,
    "a distance or journey time": /\d+ ?(?:km|minutes|min|metres|miles)\b/i,
    "contact details": /@|\+?971|wa\.me|whatsapp/i,
    "another authority": /DTCM|dubai/i,
    "praise nobody gave": /★|testimonial|our guests say|rated/i,
  };
  it.each(Object.keys(PAGES))("%s contains no unapproved claim, with every answer open", async (path) => {
    serve();
    await open(path);
    await homesLoaded();
    const text = allAnswers();
    for (const [name, pattern] of Object.entries(FORBIDDEN)) expect(text.match(pattern)?.[0], name).toBeUndefined();
  });

  it("explains the deposit only in the approved words", async () => {
    serve();
    await open("/security-deposit");
    expect(main().textContent).toContain("Any security, damage-protection or card-authorisation requirements applicable to your reservation will be communicated through the booking process");
  });
  it("says that the terms page is not the terms", async () => {
    serve();
    await open("/booking-terms");
    expect(main().textContent).toContain("The final booking terms are supplied during the Lodgify checkout or in your reservation agreement.");
  });
  it("does not say that this website confirms or charges", async () => {
    serve();
    await open("/guest-faq");
    expect(answer("Where is my reservation confirmed?").textContent).toContain("Lodgify confirms your reservation after you complete the checkout there.");
    expect(answer("How are payments handled?").textContent).toContain("not on this website");
  });
  it.each(["Is early check-in available?", "Is late checkout available?"])("promises nothing for “%s”", async (name) => {
    serve();
    await open("/guest-faq");
    expect(answer(name).textContent).toMatch(/^It is not guaranteed\./);
  });
});

describe("guest FAQ", () => {
  it("answers every question of the brief, in six groups", async () => {
    serve();
    await open("/guest-faq");
    expect(FAQ_CATEGORIES.map((c) => c.questions.length)).toEqual([6, 6, 5, 5, 4, 3]);
    expect(main().querySelectorAll(".accordion button")).toHaveLength(29);
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    for (const link of main().querySelectorAll('.guest-categories a')) expect(document.querySelector(link.getAttribute("href"))).toBeTruthy();
  });

  it("opens and closes with a real, labelled button", async () => {
    serve();
    await open("/guest-faq");
    const button = question("How do I book a holiday home?");
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    expect([button.tagName, button.type, button.parentElement.tagName, button.tabIndex]).toEqual(["BUTTON", "button", "H3", 0]);
    expect([button.getAttribute("aria-expanded"), panel.hidden]).toEqual(["false", true]);
    button.focus();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button); // what a browser does for Enter and Space on a button
    expect([button.getAttribute("aria-expanded"), panel.hidden]).toEqual(["true", false]);
    expect(panel.getAttribute("aria-labelledby")).toBe(button.id);
    fireEvent.click(question("How do I check availability?"));
    expect(panel.hidden).toBe(false); // opening one does not close another
    fireEvent.click(button);
    expect(panel.hidden).toBe(true);
  });

  it("takes capacity, areas, times, Wi-Fi and parking from Lodgify", async () => {
    const entries = allProperties();
    entries[0].rooms[0].max_people = 4;
    entries[0].rooms[0].amenities.parking = [{ name: "ParkingIncluded", prefix: null, bracket: null, text: "Parking included" }];
    serve(entries);
    await open("/guest-faq");
    await homesLoaded();
    const lines = (name) => [...answer(name).querySelectorAll("ul:not(.guest-links) li")].map((li) => li.textContent);
    expect(lines("How many guests can each property accommodate?")).toEqual([
      "1 Bedroom Apartment on Hayat Island: up to 3 guests", "2 Bedroom Apartment on Marjan Island: up to 5 guests", "Studio Apartment on Hayat Island: up to 4 guests",
    ]);
    expect(lines("Where are the properties located?")[1]).toBe("2 Bedroom Apartment on Marjan Island: Marjan Island");
    expect(lines("Are Wi-Fi and parking available?").filter((l) => /parking/i.test(l)).every((l) => l.startsWith("Studio"))).toBe(true);
    expect(answer("What time is check-in?").textContent).toContain("Check-in is from 3:00 PM for all our homes.");
    expect(answer("What time is check-out?").textContent).toContain("11:00 AM");
  });

  it("lists the times per home when they differ", async () => {
    const entries = allProperties();
    entries[1].settings = { ...entries[1].settings, check_in_hour: 16 };
    serve(entries);
    await open("/guest-faq");
    await homesLoaded();
    const text = answer("What time is check-in?").textContent;
    expect(text).toContain("Studio Apartment on Hayat Island: 3:00 PM");
    expect(text).toContain("1 Bedroom Apartment on Hayat Island: 4:00 PM");
  });

  it("invents nothing when Lodgify is down", async () => {
    serve([], { down: true });
    await open("/guest-faq");
    const text = allAnswers();
    expect(text).not.toMatch(/up to \d|\d:00|undefined|null|NaN/);
    expect(answer("What time is check-in?").textContent).toContain("shown on each property page");
  });
});

describe("the way to a booking", () => {
  it.each(["/", "/guest-faq", "/booking-terms", "/explore-rak", "/special-offers"])("%s leads to each home's own calendar", async (path) => {
    serve();
    await open(path);
    await homesLoaded();
    const links = [...document.querySelectorAll('.guest-homes a, .property-wrap a[href$="#availability"]')].map((a) => a.getAttribute("href"));
    if (path === "/guest-faq") expect(main().querySelector('#how-to-book a[href="/#property"]')).toBeTruthy();
    else expect(links).toEqual(["/property/761286#availability", "/property/796112#availability", "/property/848600#availability"]);
  });
  it("shows a new home without a code change, and an error when homes cannot load", async () => {
    const extra = studio();
    extra.item = { ...extra.item, id: 999001, name: "Fourth home" };
    serve([...allProperties(), extra]);
    await open("/special-offers");
    expect(await screen.findByRole("link", { name: "Check dates for Fourth home" })).toBeTruthy();
    cleanup();
    clearPropertyCache();
    serve([], { down: true });
    await open("/special-offers");
    expect(within(await screen.findByRole("alert")).getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(main().textContent).not.toMatch(/AED/);
  });
  it("explains the five steps", async () => {
    serve();
    await open("/");
    expect([...document.querySelectorAll(".guest-steps h3")].map((h) => h.textContent)).toEqual([
      "Choose Your Property", "Select Your Dates", "Review Your Price", "Continue to Secure Checkout", "Complete Your Reservation",
    ]);
  });
});

describe("navigation", () => {
  const isRoute = (() => {
    const routes = [...readFileSync("src/App.jsx", "utf8").matchAll(/<Route\s+path="([^"*]+)"/g)].map((m) => m[1]);
    return (path) => routes.some((route) => new RegExp(`^${route.replace(/:\w+/g, "[^/]+")}$`).test(path));
  })();

  it.each([...Object.keys(PAGES), "/", "/contact", "/property/848600"])("every link on %s leads somewhere", async (path) => {
    serve();
    await open(path);
    await homesLoaded();
    for (const link of document.querySelectorAll("a")) {
      const href = link.getAttribute("href");
      expect(href, link.outerHTML).toBeTruthy();
      expect(href, link.outerHTML).not.toMatch(/^#?$/);
      if (/^(?:https:|tel:\+9715(?:01522647|85018581)$|mailto:(?:info|reservations|aline|fadi)@holidayhomehost\.ae$)/.test(href)) continue;
      const url = new URL(href, `http://site${path}`);
      expect(isRoute(url.pathname), href).toBe(true);
    }
  });

  it("sections that menus point to exist on the homepage", async () => {
    serve();
    await open("/");
    for (const id of ["property", "how-to-book"]) expect(document.getElementById(id)).toBeTruthy();
  });

  it("keeps the guest pages in the properties menu, which opens, closes and excludes the owners menu", async () => {
    serve();
    await open("/");
    await homesLoaded();
    const homes = document.getElementById("propertiesDropdownBtn");
    expect(homes.getAttribute("aria-expanded")).toBe("false");
    const menu = document.getElementById("propertiesMenu");
    fireEvent.click(homes);
    expect(menu.className).toContain("open");
    expect([...menu.querySelectorAll(".nav-guest-links a")].map((a) => a.textContent)).toEqual(["How to Book", "Guest FAQ", "Booking Terms", "Security Deposit", "Special Offers"]);
    fireEvent.click(within(document.getElementById("mainNav")).getByRole("button", { name: "For Owners" }));
    expect(menu.className).not.toContain("open");
    fireEvent.click(document.querySelector(".nav .nav-dropdown-trigger"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(menu.className).not.toContain("open");
  });

  it("works in the mobile menu, which closes after a choice", async () => {
    serve();
    await open("/");
    const toggle = screen.getByRole("button", { name: "Toggle menu" });
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(document.querySelector(".nav .nav-dropdown-trigger"));
    fireEvent.click(document.querySelector('#propertiesMenu a[href="/guest-faq"]'));
    await waitFor(() => expect(document.querySelector("h1").textContent).toBe("Guest FAQ"));
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelector('#propertiesMenu a[aria-current="page"]').textContent).toBe("Guest FAQ");
  });

  it("has a footer without duplicate or empty links", async () => {
    serve();
    await open("/guest-faq");
    const links = [...document.querySelectorAll("footer .footer-col a")].map((a) => a.getAttribute("href"));
    expect(links.filter((href, i) => links.indexOf(href) !== i)).toEqual([]);
    for (const path of Object.keys(PAGES)) expect(links).toContain(path);
  });
});

describe("contact", () => {
  it("shows the published phone number, and no placeholder, other WhatsApp number or promised reply time", async () => {
    expect(formatPhone(getApprovedBusinessValue("publicPhone"))).toBe("+971 50 152 2647");
    for (const path of ["/", "/contact", "/property/848600"]) {
      serve();
      await open(path);
      if (path.startsWith("/property")) await waitFor(() => expect(document.querySelector(".pd-title")).toBeTruthy());
      expect(document.body.innerHTML).not.toMatch(/501234567|50 123 4567|wa\.me\/(?!971585018581\b)/);
      expect(document.body.textContent).not.toMatch(/within (?:2|two)\s+hours/i);
      expect(document.querySelector('a[href="tel:+971501522647"]')).toBeTruthy();
      cleanup();
    }
    expect(readFileSync("index.html", "utf8")).not.toMatch(/501234567|24\/7 Concierge/);
  });
  // Phase 6 moved the forms to /api/enquiry. How they send is tested in business.test.jsx.
  it("offers a call instead of a form that cannot send", async () => {
    serve();
    await open("/contact");
    await waitFor(() => expect(document.body.textContent).toContain("Our enquiry form is temporarily unavailable."));
    expect(document.querySelector("form")).toBeNull();
    expect(document.body.textContent).not.toMatch(/has been sent/i);
  });
});

describe("property page", () => {
  it.each([[848600, "Studio", "2"], [761286, "1 Bedroom", "3"], [796112, "2 Bedroom", "5"]])("shows property %i's own facts, booking and guest links", async (id, name, guests) => {
    serve();
    await open(`/property/${id}`);
    await waitFor(() => expect(document.querySelector(".pd-title")?.textContent).toContain(name));
    const stats = Object.fromEntries([...document.querySelectorAll(".pd-stat")].map((s) => [s.querySelector(".pd-stat-label").textContent, s.querySelector(".pd-stat-value").textContent]));
    expect(stats.Guests).toBe(guests);
    expect(Object.keys(stats)).toEqual(["Guests", "Bedrooms", "Beds", "Bathrooms", "Area", "Check-in", "Check-out"]);
    expect(document.querySelector(`#pd-cta-check-${id}`).getAttribute("href")).toBe("#availability");
    expect([...document.querySelectorAll(".pd-guest-links a")].map((a) => a.getAttribute("href"))).toEqual(["/guest-faq", "/booking-terms", "/security-deposit", "/explore-rak"]);
    const others = { 848600: /1 Bedroom|2 BR|2 Bedroom/, 761286: /Studio|2 BR|2 Bedroom/, 796112: /Studio|1 Bedroom/ }[id];
    expect([...document.querySelectorAll(".pd-page")].map((p) => p.textContent).join()).not.toMatch(others);
  });
});

it("keeps every picture that the guest pages use", () => {
  for (const file of ["src/pages/ExploreRak.jsx", "src/components/Explore.jsx"]) {
    for (const [, path] of readFileSync(file, "utf8").matchAll(/["'](\/[\w-]+\.(?:webp|jpeg))["']/g)) expect(existsSync(`public${path}`), path).toBe(true);
  }
});

describe("the destination guide", () => {
  const places = EXPLORE_RAK.flatMap((theme) => theme.places);
  it("has every photo in the site, in sizes for small and large screens", () => {
    for (const { src, srcSet = "", alt, width, height } of Object.values(DESTINATION_PHOTOS)) {
      for (const path of [src, ...srcSet.split(", ").filter(Boolean).map((entry) => entry.split(" ")[0])]) expect(existsSync(`public${path}`), path).toBe(true);
      expect(alt.length).toBeGreaterThan(20);
      expect(width > 0 && height > 0).toBe(true);
    }
    for (const { photo } of [...EXPLORE_RAK, ...places]) if (photo) expect(DESTINATION_PHOTOS[photo], photo).toBeTruthy();
  });
  it("credits every licensed photo with its author, source and licence, on the page and in the records", async () => {
    await open("/explore-rak");
    const credits = document.querySelector(".rak-credits");
    const records = readFileSync("docs/IMAGE_SOURCES.md", "utf8");
    const licensed = Object.values(DESTINATION_PHOTOS).filter(({ src }) => src.startsWith("/rak-"));
    expect(licensed.length).toBe(7);
    for (const { src, credit } of licensed) {
      expect(credits.textContent).toContain(credit.author);
      expect(credits.querySelector(`a[href="${credit.source}"]`), src).toBeTruthy();
      expect(credits.querySelector(`a[href="${credit.licence.url}"][rel~="license"]`)).toBeTruthy();
      expect(records).toContain(src.replace(/-\d+\.webp$/, "").slice(1));
      expect(records).toContain(credit.author);
    }
  });
  it("shows every place, loads its photos late, and links only to the official guide", async () => {
    await open("/explore-rak");
    for (const { name } of places) expect(screen.getByRole("heading", { name, level: 3 })).toBeTruthy();
    const photos = [...document.querySelectorAll(".rak-page img")];
    expect(photos[0].getAttribute("loading")).toBe("eager");
    for (const image of photos.slice(1)) expect(image.getAttribute("loading")).toBe("lazy");
    for (const link of document.querySelectorAll(".place a")) {
      expect(link.href).toMatch(/^https:\/\/visitrasalkhaimah\.com\/[a-z/-]+\/$/);
      expect([link.target, link.rel]).toEqual(["_blank", "noopener noreferrer"]);
    }
    expect(document.querySelector("main").textContent).not.toMatch(/\d+\s?(?:km|minutes|metres)|\bopen (?:daily|from)|\d:\d\d/i);
  });
});
