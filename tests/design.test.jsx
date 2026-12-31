// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App.jsx";
import Photo from "../src/components/Photo.jsx";
import { arrangePhotos } from "../src/config/photoPreferences.js";
import { PropertiesProvider } from "../src/context/PropertiesProvider.jsx";
import { clearPropertyCache } from "../src/lib/propertiesApi.js";
import { json } from "./fixtures/lodgify.mjs";

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const photo = (id, caption = null) => ({ url: `https://l.icdbcdn.com/oh/${id}.jpg?f=32`, caption });
const CAR_PARK = "b96d3032-99a3-4004-81ec-c69385940682";
const BEDROOM = "f80639aa-c31d-437f-be82-5ab42cf1742d";
const SIGNS = ["cd39c1c3-2fa0-4a10-9f7c-96453b8d5662", "10206a6a-8d2b-414c-b71d-a1266cebadf9"];
const home = (id, photos) => ({
  id, name: `HHH - Home ${id}`, photos, description: "A quiet home.", city: "Hayat Island", generalLocation: "Hayat Island, Ras Al Khaimah", maxGuests: 2, bedrooms: 1, beds: 1, bathrooms: 1,
  floorArea: null, amenities: [], houseRules: null, checkInTime: null, checkOutTime: null, petsAllowed: null, adultsOnly: false,
  startingPrice: { amountFils: 13_600, currency: "AED", per: "night", kind: "starting" },
});
const HOMES = [
  home(848600, [photo(CAR_PARK), photo("a"), photo(BEDROOM), photo("b")]),
  home(761286, [photo("c", "Pool"), photo(SIGNS[0]), photo("d", "Living room"), photo(SIGNS[1])]),
];

const open = async (path) => {
  render(<MemoryRouter initialEntries={[path]}><PropertiesProvider><App /></PropertiesProvider></MemoryRouter>);
  await waitFor(() => expect(document.querySelector("h1")).toBeTruthy());
};
const homesShown = () => waitFor(() => expect(document.querySelectorAll(".property-wrap:not([aria-busy])")).toHaveLength(2));

beforeEach(() => {
  clearPropertyCache();
  window.scrollTo = () => {};
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("fetch", vi.fn(async (path) => {
    if (path === "/api/properties") return json({ properties: HOMES });
    const property = HOMES.find(({ id }) => path === `/api/properties/${id}`);
    return property ? json({ property }) : json({ error: { code: "LODGIFY_UNAVAILABLE" } }, 503);
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("photos", () => {
  const ids = (property) => arrangePhotos(property).photos.map(({ url }) => /oh\/([^.]+)/.exec(url)[1]);
  it("lead with the chosen photo, never with the car park", () => {
    expect(ids(HOMES[0])).toEqual([BEDROOM, "a", "b", CAR_PARK]);
  });
  it("leave out those that show the building's name", () => {
    expect(ids(HOMES[1])).toEqual(["c", "d"]);
  });
  it("otherwise keep Lodgify's own list and order", () => {
    const other = home(1, [photo("x"), photo("y")]);
    expect(arrangePhotos(other)).toEqual(other);
    expect(arrangePhotos(home(2, [])).photos).toEqual([]);
  });
  it.each(["/", "/gallery", "/property/761286", "/special-offers"])("of the building's sign appear nowhere on %s", async (path) => {
    await open(path);
    await waitFor(() => expect(document.querySelector('img[src*="icdbcdn"]')).toBeTruthy());
    for (const id of SIGNS) expect(document.body.innerHTML).not.toContain(id);
  });
  it("are requested in fitting sizes, from the same address", () => {
    render(<Photo property={HOMES[1]} index={0} sizes="100vw" />);
    const img = document.querySelector("img");
    expect(img.src).toBe("https://l.icdbcdn.com/oh/c.jpg?f=32&w=1600");
    expect(img.srcset.split(", ")).toHaveLength(4);
    expect(img.srcset).toContain("https://l.icdbcdn.com/oh/c.jpg?f=32&w=480 480w");
    expect([img.alt, img.getAttribute("loading")]).toEqual(["Home 761286 – Pool", "lazy"]);
  });
  it("from any other address are left unchanged", () => {
    render(<Photo property={home(1, [{ url: "https://other.example/x.jpg", caption: null }])} index={0} sizes="100vw" />);
    expect(document.querySelector("img").src).toBe("https://other.example/x.jpg");
  });
});

describe("photo viewer", () => {
  it("works with the keyboard alone and returns to where it was opened", async () => {
    await open("/property/761286");
    const opener = await screen.findByRole("button", { name: "All 2 photos" });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "Photos: Home 761286" });
    const close = within(dialog).getByRole("button", { name: "Close photos" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement.getAttribute("aria-label")).toBe("Next image");
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(dialog.textContent).toContain("2 / 2 Living room");
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(dialog.textContent).toContain("1 / 2 Pool");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(document.body.style.overflow).toBe("");
  });
});

describe("header", () => {
  it("lists the agreed main entries", async () => {
    await open("/about");
    const top = [...document.querySelectorAll("#navLinks > li")].map((li) => li.querySelector("a, button").textContent);
    expect(top).toEqual(["Home", "Our Properties", "For Owners", "About Us", "Explore RAK", "Contact", "Book Your Stay"]);
  });
  it("closes a menu with Escape and returns the keyboard to its button", async () => {
    await open("/about");
    const button = within(document.getElementById("mainNav")).getByRole("button", { name: "For Owners" });
    fireEvent.click(button);
    document.querySelector("#ownersMenu a").focus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });
  it("starts with a link that skips the menu", async () => {
    await open("/about");
    const skip = screen.getByRole("link", { name: "Skip to content" });
    expect(document.querySelector("a, button")).toBe(skip);
    fireEvent.click(skip);
    expect(document.activeElement.id).toBe("content");
  });
});

describe("homepage", () => {
  it("offers one main action, which leads to the homes on this page", async () => {
    await open("/");
    await homesShown();
    const hero = document.querySelector(".hero");
    expect([...hero.querySelectorAll(".btn-primary")].map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Book Your Stay", "#property"]]);
    expect(hero.querySelector("form, input")).toBeNull();
    expect(document.querySelector("h1").textContent.replace(/\u00a0/g, " ")).toContain("Ras Al Khaimah");
  });
  it("uses only pictures that exist", async () => {
    await open("/");
    await homesShown();
    for (const img of document.querySelectorAll('img[src^="/"]')) expect(existsSync(`public${img.getAttribute("src")}`), img.src).toBe(true);
    for (const [, file] of readFileSync("index.html", "utf8").matchAll(/(?:srcset|src)="(\/[\w-]+\.webp)/g)) expect(existsSync(`public${file}`), file).toBe(true);
  });
});

describe("moving rows", () => {
  it("repeat the brand phrases for an endless loop, hidden from screen readers, and can be paused", async () => {
    await open("/");
    const marquee = document.querySelector(".marquee");
    const halves = [...marquee.querySelectorAll(".loop-half")].map((half) => half.textContent);
    expect(halves).toHaveLength(2);
    expect(halves[1]).toBe(halves[0]);
    for (const phrase of ["Holiday homes", "Coastal living", "Ras Al Khaimah", "Thoughtful property management", "Exceptional stays"]) expect(halves[0]).toContain(phrase);
    expect(marquee.querySelector(".loop-track").getAttribute("aria-hidden")).toBe("true");
    const pause = within(marquee).getByRole("button", { name: "Pause moving row" });
    fireEvent.click(pause);
    expect(pause.getAttribute("aria-pressed")).toBe("true");
    expect(marquee.className).toContain("is-paused");
  });
  it("never run for visitors who avoid motion", () => {
    const css = readFileSync("src/site.css", "utf8");
    // Every endless animation needs the "motion" class, which index.html sets only when motion is welcome.
    const endless = css.split("}").filter((rule) => /animation:[^;]*infinite/.test(rule));
    expect(endless.length).toBeGreaterThan(0);
    for (const rule of endless) expect(rule).toContain(".motion ");
    expect(readFileSync("index.html", "utf8")).toContain("prefers-reduced-motion: no-preference");
  });
});

it("shows the homes with live prices in the hero, and a headline that reads as one sentence", async () => {
  await open("/");
  await homesShown();
  expect(document.querySelector("h1").textContent.replace(/\u00a0/g, " ")).toBe("Holiday homes on the coast of Ras Al Khaimah");
  const links = [...document.querySelectorAll(".hero-homes a")];
  expect(links.map((a) => a.getAttribute("href"))).toEqual(["/property/848600", "/property/761286"]);
  expect(links[0].textContent).toContain("From AED 136.00");
});

it("has the footer panel with verified content only", async () => {
  await open("/about");
  const panel = document.querySelector("footer .footer-panel");
  expect([...panel.querySelectorAll("#footer-panel-contact-info a")].map((a) => a.getAttribute("href"))).toEqual(["tel:+971501522647", "https://wa.me/971585018581", "mailto:info@holidayhomehost.ae", "mailto:reservations@holidayhomehost.ae", "https://www.instagram.com/holidayhomehost"]);
  expect([...panel.querySelectorAll(".footer-legal a")].map((a) => a.getAttribute("href"))).toEqual(["/booking-terms", "/security-deposit"]);
  expect(panel.textContent).toContain("Holiday Home Host FZ-LLC");
  expect(panel.textContent).not.toMatch(/certified|accredited|DTCM|Dubai|privacy|terms of service/i);
});

it("shows no founder photo until it is approved", async () => {
  await open("/about");
  expect(document.querySelector("#founder img")).toBeNull();
  expect(document.body.innerHTML).not.toContain("dara-img");
});

it("offers the calendar on phones beside the price", async () => {
  await open("/property/848600");
  const bar = await waitFor(() => document.querySelector(".pd-mobile-bar") ?? Promise.reject(new Error("no bar")));
  expect(bar.textContent).toBe("From AED 136.00/ nightCheck dates");
  expect(within(bar).getByRole("link").getAttribute("href")).toBe("#availability");
});

describe("colours", () => {
  const css = readFileSync("src/styles.css", "utf8");
  const token = (name) => {
    const [, value] = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
    const other = /^var\(--([\w-]+)\)$/.exec(value);
    return other ? token(other[1]) : value;
  };
  const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => {
    const [light, dark] = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
  };
  it("keep the brand palette", () => {
    expect(["color-primary", "color-secondary", "color-accent-light", "color-action", "color-deep", "color-text"].map(token))
      .toEqual(["#F7F7E9", "#E7E1D3", "#8FBBC1", "#2D7D8A", "#15333B", "#202426"]);
    expect(["color-background", "color-surface", "color-heading", "color-button-primary"].map(token)).toEqual(["#F7F7E9", "#E7E1D3", "#202426", "#2D7D8A"]);
  });
  it.each(["text-dark", "text-body", "text-muted", "accent-text"])("%s is readable on every background", (text) => {
    for (const background of ["color-background", "color-surface", "color-surface-soft", "color-surface-raised"]) expect(contrast(text, background), background).toBeGreaterThanOrEqual(4.5);
  });
  it("buttons and form borders are easy to see", () => {
    for (const background of ["color-button-primary", "color-button-hover", "color-deep"]) expect(contrast("color-on-action", background), background).toBeGreaterThanOrEqual(4.5);
    expect(contrast("color-text", "color-accent-light")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("color-text", "color-accent-soft")).toBeGreaterThanOrEqual(4.5);
    for (const line of ["color-field-border", "color-action", "color-focus"]) for (const background of ["color-background", "color-surface", "color-surface-raised"]) expect(contrast(line, background), `${line} on ${background}`).toBeGreaterThanOrEqual(3);
  });
});
