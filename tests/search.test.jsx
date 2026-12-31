// @vitest-environment jsdom
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkEnv } from "../lib/config/checkEnv.mjs";
import { createBookingHandlers, createBookingServices } from "../lib/lodgify/bookingHandlers.mjs";
import { createLodgifyClient } from "../lib/lodgify/client.mjs";
import { createPropertyHandlers } from "../lib/lodgify/propertiesHandler.mjs";
import { createPropertyService } from "../lib/lodgify/propertyService.mjs";
import App from "../src/App.jsx";
import { PropertiesProvider } from "../src/context/PropertiesProvider.jsx";
import { estimate, readNumber } from "../src/lib/estimate.js";
import { clearPropertyCache } from "../src/lib/propertiesApi.js";
import { findSearchProblems, readSearch, sortHomes, toQuery } from "../src/lib/staySearch.js";
import { allProperties, availabilityAnswer, fakeLodgify, json, PRIVATE, quoteAnswer, quoteRefusal, studio, VERIFIED_PERIODS } from "./fixtures/lodgify.mjs";

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const NOW = Date.parse("2026-12-28T08:00:00Z");
const [STUDIO, ONE, TWO] = [848600, 761286, 796112];
const TOTALS = { [STUDIO]: 998.42, [ONE]: 912.46, [TWO]: 3641.28 };
/** The real calendars, and a price that Lodgify really gave for each home. */
const real = (path, query) => {
  const id = Number(/\/(\d+)$/.exec(path)?.[1]);
  if (path.startsWith("/v2/availability/") && VERIFIED_PERIODS[id]) return json(availabilityAnswer(id, VERIFIED_PERIODS[id]));
  if (path.startsWith("/v2/quote/")) {
    const cost = TOTALS[id] ?? 500;
    return json(quoteAnswer({
      propertyId: id, roomTypeId: Number(query.get("roomTypes[0].Id")), arrival: query.get("arrival"), departure: query.get("departure"), people: Number(query.get("roomTypes[0].guest_breakdown.adults")),
      rate: cost, discount: 0, cleaning: 0, touristTax: 0, destinationFee: 0, taxes: 0, total: cost,
    }));
  }
  return null;
};

function setup({ entries = allProperties(), override, limits, apiKey = PRIVATE.apiKey } = {}) {
  const log = vi.fn();
  const now = () => NOW;
  const api = fakeLodgify(entries, { override: async (path, query) => (await override?.(path, query)) ?? real(path, query) });
  const client = createLodgifyClient({ apiKey, fetchImpl: api.fetchImpl, log, options: { retryDelayMs: 1, timeoutMs: 50 } });
  const open = { limit: 1000, windowMs: 60_000 };
  const booking = createBookingHandlers({ services: createBookingServices({ client, log, now }), limits: limits ?? { availability: open, quote: open, checkout: open, search: open }, log, now });
  const properties = createPropertyHandlers({ service: createPropertyService({ client, log, now }), log });
  const call = async (path) => {
    const handler = path === "/api/properties" ? properties.list : path.startsWith("/api/properties/") ? properties.detail : booking[/^\/api\/(\w+)/.exec(path)[1]];
    const res = { headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(body) { this.body = body; } };
    await handler({ method: "GET", url: path, headers: { "x-real-ip": "203.0.113.7" } }, res);
    return { status: res.statusCode, headers: res.headers, text: res.body, data: JSON.parse(res.body) };
  };
  const search = async (arrival, departure, guests = 2) => call(`/api/search?${new URLSearchParams({ arrival, departure, guests })}`);
  return { call, search, api, log };
}
const byHome = ({ data }) => Object.fromEntries(data.results.map(({ propertyId, status, reason, totalFils }) => [propertyId, status === "available" ? totalFils : reason?.code ?? status]));

describe("GET /api/search", () => {
  it("gives each home its own answer: 8 to 10 January is free in the one-bedroom only", async () => {
    const answer = await setup().search("2027-01-08", "2027-01-10");
    expect(answer.status).toBe(200);
    expect(byHome(answer)).toEqual({ [STUDIO]: "DATES_UNAVAILABLE", [ONE]: 91246, [TWO]: "DATES_UNAVAILABLE" });
    expect(answer.data).toMatchObject({ arrival: "2027-01-08", departure: "2027-01-10", guests: 2, nights: 2 });
    expect(answer.headers["cache-control"]).toBe("no-store");
  });
  it("finds all three homes when all are free, each with its own price in AED", async () => {
    const answer = await setup().search("2026-12-29", "2026-12-31");
    expect(byHome(answer)).toEqual({ [STUDIO]: 99842, [ONE]: 91246, [TWO]: 364128 });
    for (const { currency } of answer.data.results) expect(currency).toBe("AED");
  });
  it("leaves out homes that are too small, without asking Lodgify for a price", async () => {
    const { search, api } = setup();
    expect(byHome(await search("2026-12-29", "2026-12-31", 4))).toEqual({ [STUDIO]: "TOO_MANY_GUESTS", [ONE]: "TOO_MANY_GUESTS", [TWO]: 364128 });
    expect(api.calls.filter(({ url }) => url.pathname.startsWith("/v2/quote/"))).toHaveLength(1);
  });
  it("applies Lodgify's stay rules and its refusal of a price", async () => {
    // 3 January needs four nights in the test calendar.
    const free = (path) => (path.startsWith("/v2/availability/") ? json(availabilityAnswer(Number(path.split("/").pop()), [{ start: "2026-12-28", end: "2027-03-27", available: 1, closed_period: null, bookings: [] }])) : null);
    const short = await setup({ override: free }).search("2027-01-02", "2027-01-04");
    expect(short.data.results[0].reason).toEqual({ code: "MINIMUM_STAY_NOT_MET", details: { minimumNights: 4 } });
    const refused = await setup({ override: (path) => (path.startsWith("/v2/quote/") ? quoteRefusal("Private reason") : null) }).search("2026-12-29", "2026-12-31");
    expect(refused.data.results.every(({ status }) => status === "unavailable")).toBe(true);
    expect(refused.text).not.toContain("Private reason");
  });
  it("shows a new Lodgify home without a code change", async () => {
    const extra = studio();
    extra.item = { ...extra.item, id: 900001 };
    const { search } = setup({ entries: [...allProperties(), extra], override: (path) => (path === "/v2/availability/900001" ? json([]) : null) });
    const { data } = await search("2026-12-29", "2026-12-31");
    expect(data.results.map(({ propertyId }) => propertyId)).toContain(900001);
    expect(data.results.find(({ propertyId }) => propertyId === 900001).status).toBe("unknown"); // its calendar is empty, so it is never called free
  });
  it("calls a home unknown, not free, when only its calendar or price fails", async () => {
    for (const part of ["/v2/availability/848600", "/v2/quote/848600"]) {
      const answer = await setup({ override: (path) => (path === part ? json({}, 500) : null) }).search("2026-12-29", "2026-12-31");
      expect(byHome(answer), part).toEqual({ [STUDIO]: "unknown", [ONE]: 91246, [TWO]: 364128 });
    }
  });
  it("reports an error, and no homes, when Lodgify is down or the key is rejected", async () => {
    const down = await setup({ override: () => json({}, 500) }).search("2026-12-29", "2026-12-31");
    expect([down.status, down.data.results]).toEqual([503, undefined]);
    const locked = await setup({ override: () => json({}, 401) }).search("2026-12-29", "2026-12-31");
    expect([locked.status, locked.data.error.code]).toEqual([502, "LODGIFY_AUTH_ERROR"]);
    const broken = await setup({ override: (path) => (/availability/.test(path) ? json({}, 500) : null) }).search("2026-12-29", "2026-12-31");
    expect(broken.status).toBe(503);
  });
  it.each([
    ["arrival=2026-12-31&departure=2026-12-29&guests=2", "INVALID_STAY_DATES"], ["arrival=2027-02-30&departure=2027-03-02&guests=2", "INVALID_STAY_DATES"], ["guests=2", "INVALID_STAY_DATES"],
    ["arrival=2026-12-20&departure=2026-12-22&guests=2", "ARRIVAL_IN_PAST"], ["arrival=2026-12-29&departure=2026-12-31&guests=0", "INVALID_GUEST_COUNT"], ["arrival=2026-12-29&departure=2026-12-31&guests=2&guests=3", "INVALID_GUEST_COUNT"],
  ])("refuses %s before any call to Lodgify", async (query, code) => {
    const { call, api } = setup();
    const { status, data } = await call(`/api/search?${query}`);
    expect([status, data.error.code]).toEqual([400, code]);
    expect(api.calls).toHaveLength(0);
  });
  it("limits searches per visitor, and shows nothing private", async () => {
    const one = { limit: 1, windowMs: 60_000 };
    const { search } = setup({ limits: { availability: one, quote: one, checkout: one, search: one } });
    const first = await search("2026-12-29", "2026-12-31");
    for (const value of Object.values(PRIVATE)) if (typeof value === "string") expect(first.text).not.toContain(value);
    expect(first.text).not.toMatch(/checkout|deposit|cancel|bookings/i);
    expect((await search("2026-12-29", "2026-12-31")).status).toBe(429);
  });
});

describe("the search in an address", () => {
  it("survives a round trip, and ignores what it does not understand", () => {
    const search = { area: "Marjan Island", arrival: "2027-01-08", departure: "2027-01-10", guests: 3, sort: "price" };
    expect(readSearch(new URLSearchParams(toQuery(search)))).toEqual(search);
    expect(readSearch(new URLSearchParams("guests=-4&arrival=soon&departure=2027-01-10&sort=constructor"))).toEqual({ area: "", arrival: "", departure: "", guests: 1, sort: "" });
    expect(toQuery({ area: "", arrival: "", departure: "", guests: 1, sort: "" })).toBe("");
  });
  it("finds problems with dates before it asks the server", () => {
    const today = "2026-12-28";
    const check = (arrival, departure) => Object.keys(findSearchProblems({ arrival, departure }, today));
    expect(check("", "")).toEqual([]);
    expect(check("2026-12-28", "2026-12-29")).toEqual([]);
    expect(check("2026-12-29", "")).toEqual(["departure"]);
    expect(check("", "2026-12-29")).toEqual(["arrival"]);
    expect(check("2026-12-27", "2026-12-29")).toEqual(["arrival"]);
    expect(check("2026-12-29", "2026-12-29")).toEqual(["departure"]);
    expect(check("2027-03-20", "2027-04-20")).toEqual(["departure"]);
  });
  it("sorts by price with unknown prices last", () => {
    const homes = [{ id: 1 }, { id: 2, p: 300 }, { id: 3, p: 200 }];
    expect(sortHomes(homes, "price", (home) => home.p).map(({ id }) => id)).toEqual([3, 2, 1]);
  });
});

describe("search page", () => {
  let current;
  const Address = () => { const { pathname, search, hash } = useLocation(); current = pathname + search + hash; return null; };
  const open = async (path, options) => {
    const backend = setup(options);
    const asked = [];
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      asked.push(url);
      const { status, text } = await backend.call(url);
      return new Response(text, { status, headers: { "content-type": "application/json" } });
    }));
    render(<MemoryRouter initialEntries={[path]}><PropertiesProvider><App /><Address /></PropertiesProvider></MemoryRouter>);
    await waitFor(() => expect(document.querySelector("h1")).toBeTruthy());
    return { asked };
  };
  const main = () => within(document.querySelector("main"));
  const heading = (name) => screen.findByRole("heading", { name });
  const homes = (list) => [...document.querySelectorAll(list)].map((el) => el.textContent);

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    clearPropertyCache();
    window.scrollTo = () => {};
    vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.head.innerHTML = "";
  });

  it("goes from the homepage to results, to the right home with the dates chosen, on this website", async () => {
    await open("/");
    const form = await screen.findByRole("search");
    fireEvent.change(within(form).getByLabelText("Arrival"), { target: { value: "2027-01-08" } });
    fireEvent.change(within(form).getByLabelText("Departure"), { target: { value: "2027-01-10" } });
    fireEvent.change(within(form).getByLabelText("Guests"), { target: { value: "2" } });
    fireEvent.click(within(form).getByRole("button", { name: "Search" }));
    await heading("1 holiday home available");
    expect(current).toBe("/search?arrival=2027-01-08&departure=2027-01-10&guests=2");
    const link = main().getByRole("link", { name: /^View and book/ });
    expect(link.getAttribute("href")).toBe("/property/761286?arrival=2027-01-08&departure=2027-01-10&guests=2#availability");
    expect(document.querySelector(".search-price .price").textContent).toBe("AED 912.46");
    fireEvent.click(link);
    await waitFor(() => expect(document.querySelector(".stay-quote-step")?.textContent).toContain("8 Jan 2027 to 10 Jan 2027, 2 nights"));
    expect(document.querySelector(".stay-quote-form select").value).toBe("2");
    fireEvent.click(screen.getByRole("button", { name: "Check price" }));
    await waitFor(() => expect(document.querySelector(".stay-quote-side").textContent).toContain("AED 912.46"));
  });
  it("opens a shared address with its dates, and says why the others do not fit", async () => {
    await open("/search?arrival=2026-12-29&departure=2026-12-31&guests=3");
    await heading("2 holiday homes available");
    expect(main().getByLabelText("Arrival").value).toBe("2026-12-29");
    expect(main().getByLabelText("Guests").value).toBe("3");
    expect(homes(".search-others .search-reason")).toEqual(["This home hosts up to 2 guests."]);
    expect(document.querySelector('.search-others a[href*="arrival"]')).toBeNull();
  });
  it("sorts by the total price, and keeps the choice in the address", async () => {
    await open("/search?arrival=2026-12-29&departure=2026-12-31");
    await heading("3 holiday homes available");
    fireEvent.change(main().getByLabelText("Sort by"), { target: { value: "price" } });
    await waitFor(() => expect(homes(".search-price .price")).toEqual(["AED 912.46", "AED 998.42", "AED 3,641.28"]));
    expect(current).toContain("sort=price");
  });
  it("takes its areas from Lodgify and filters by them", async () => {
    await open("/search?area=Marjan+Island");
    await heading("1 holiday home");
    expect([...main().getByLabelText("Area").options].map((o) => o.textContent)).toEqual(["All areas", "Hayat Island, Mina Al Arab", "Marjan Island"]);
    expect(document.querySelector(".search-home a").getAttribute("href")).toBe("/property/796112#availability");
  });
  it("shows all homes with starting prices, and asks for no stay, without dates", async () => {
    const { asked } = await open("/search");
    await heading("3 holiday homes");
    expect(asked.some((url) => url.startsWith("/api/search"))).toBe(false);
    expect(document.querySelector("main").textContent).toContain("From AED 136.00");
    expect(document.querySelector("main").textContent).not.toMatch(/\bavailable\b/i);
  });
  it("says that nothing is free, and offers no booking button", async () => {
    await open("/search?arrival=2027-01-02&departure=2027-01-06");
    await heading("No home is free for this search");
    expect(main().queryByRole("link", { name: /View and book/ })).toBeNull();
    expect(homes(".search-others .search-reason")).toHaveLength(3);
  });
  it("shows an error with a retry when Lodgify fails, never a free home", async () => {
    let down = true;
    await open("/search?arrival=2026-12-29&departure=2026-12-31", { override: (path) => (down && /availability/.test(path) ? json({}, 500) : null) });
    await heading("We couldn't check availability");
    expect(document.querySelector(".search-home")).toBeNull();
    down = false;
    fireEvent.click(main().getByRole("button", { name: "Try again" }));
    await heading("3 holiday homes available");
  });
  it("explains wrong dates in an address and in the form, without a request", async () => {
    const { asked } = await open("/search?arrival=2026-12-01&departure=2026-12-03");
    await heading("Please check your dates");
    fireEvent.change(main().getByLabelText("Arrival"), { target: { value: "2027-01-08" } });
    fireEvent.click(main().getByRole("button", { name: "Search" }));
    expect(main().getByLabelText("Departure").getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(main().getByLabelText("Departure"));
    expect(asked.some((url) => url.startsWith("/api/search"))).toBe(false);
  });
  it("ignores dates in a home's address that cannot be right", async () => {
    await open("/property/848600?arrival=1999-01-01&departure=1999-01-03&guests=40");
    await waitFor(() => expect(document.querySelector(".stay-quote-step")?.textContent).toBe("Choose your arrival date."));
  });
});

describe("revenue estimate", () => {
  const input = { rate: 500, occupancy: 50, feePercent: 10, costs: 1000 };
  it("is revenue minus the fee minus the costs", () => {
    expect(estimate(input)).toEqual({ revenue: 7600, yearlyRevenue: 91200, fee: 760, result: 5840, yearlyResult: 70080 });
    expect(estimate({ ...input, rate: 0 }).result).toBe(-1000);
    expect(estimate({ ...input, feePercent: 100, costs: 0 }).result).toBe(0);
  });
  it.each(["rate", "occupancy", "feePercent", "costs"])("gives no result without the %s", (name) => {
    expect(estimate({ ...input, [name]: null }).result).toBeNull();
  });
  it("reads only sensible numbers", () => {
    expect(["", " ", "abc", "-1", "101", "Infinity", "0", "12.5", "100"].map((text) => readNumber(text, 100))).toEqual([null, null, null, null, null, null, 0, 12.5, 100]);
  });
});

describe("server settings", () => {
  const full = { LODGIFY_API_KEY: "test-lodgify-value", RESEND_API_KEY: "re_TESTONLY_12345", ENQUIRY_TO: "inbox@company.example", ENQUIRY_FROM: "web@company.example" };
  it("accepts a complete setup, and one without enquiries", () => {
    expect(checkEnv(full)).toEqual({ booking: true, enquiries: true, problems: [] });
    expect(checkEnv({ LODGIFY_API_KEY: full.LODGIFY_API_KEY })).toEqual({ booking: true, enquiries: false, problems: [] });
    expect(checkEnv({ ...full, ENQUIRY_TO: undefined })).toEqual({ booking: true, enquiries: true, problems: [] }); // the approved addresses are used
  });
  it("names what is missing or public, and never shows a value", () => {
    const { problems } = checkEnv({ ...full, LODGIFY_API_KEY: " ", ENQUIRY_FROM: "", VITE_RESEND_API_KEY: "re_TESTONLY_99999" });
    expect(problems).toHaveLength(3);
    expect(problems.join()).toMatch(/LODGIFY_API_KEY is missing.*ENQUIRY_FROM.*VITE_RESEND_API_KEY would be public/);
    expect(checkEnv({ ...full, ENQUIRY_FROM: "not an address" }).problems.join()).toMatch(/not written correctly/);
    expect(problems.join()).not.toMatch(/TESTONLY|example/);
  });
});
