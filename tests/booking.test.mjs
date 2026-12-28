import { describe, expect, it, vi } from "vitest";
import { createBookingHandlers, createBookingServices } from "../lib/lodgify/bookingHandlers.mjs";
import { createLodgifyClient } from "../lib/lodgify/client.mjs";
import { normalizeAvailability } from "../lib/lodgify/normalizeAvailability.mjs";
import { createRateLimiter, visitorAddress } from "../lib/lodgify/rateLimiter.mjs";
import { buildCheckoutUrl } from "../lib/shared/checkoutUrl.mjs";
import { addDays } from "../lib/shared/stayDates.mjs";
import { findStayProblem, indexDays, listDepartures } from "../lib/shared/stayRules.mjs";
import {
  allProperties, availabilityAnswer, fakeLodgify, json, period, PRIVATE, quoteAnswer, quoteRefusal, rateCalendar, studio, VERIFIED_PERIODS, WIDGET_FLAGS,
} from "./fixtures/lodgify.mjs";

const NOW = Date.parse("2026-12-28T08:00:00Z");
const TODAY = "2026-12-28";
const PROPERTIES = [[848600, 915765, 2], [761286, 828417, 3], [796112, 863264, 5]];
const real = (path) => {
  const id = /^\/v2\/availability\/(\d+)$/.exec(path)?.[1];
  return id ? json(availabilityAnswer(Number(id), VERIFIED_PERIODS[id])) : null;
};

function setup({ entries = allProperties(), override, limits, now = NOW, apiKey = PRIVATE.apiKey } = {}) {
  let time = now;
  const clock = () => time;
  const log = vi.fn();
  const api = fakeLodgify(entries, { override: (path, query, n) => override?.(path, query, n) ?? real(path) });
  const client = createLodgifyClient({ apiKey, fetchImpl: api.fetchImpl, log, options: { retryDelayMs: 1, timeoutMs: 50 } });
  const open = { limit: 1000, windowMs: 60_000 };
  const handlers = createBookingHandlers({
    services: createBookingServices({ client, log, now: clock }), limits: limits ?? { availability: open, quote: open, checkout: open }, log, now: clock,
  });
  const call = async (name, query, { method = "GET", ip = "203.0.113.7" } = {}) => {
    const headers = {};
    const res = { setHeader: (k, v) => (headers[k.toLowerCase()] = v), end(body) { this.body = body; } };
    await handlers[name]({ method, url: `/api/${name}?${typeof query === "string" ? query : new URLSearchParams(query)}`, headers: { "x-real-ip": ip } }, res);
    return { status: res.statusCode, headers, text: res.body, data: JSON.parse(res.body) };
  };
  const paths = () => api.calls.map((c) => c.url.pathname);
  return { call, log, api, paths, advance: (ms) => (time += ms) };
}

const request = { propertyId: 848600, roomTypeId: 915765, firstNight: TODAY, nights: 90, firstArrival: TODAY };
const normalize = (periods, { rules = null, ...change } = {}) => normalizeAvailability(availabilityAnswer(848600, periods), rules, { ...request, ...change });
const free = (calendar) => calendar.days.filter((d) => d.available).map((d) => d.date);

describe("availability from Lodgify", () => {
  it("reads available 1 and 0, with both ends of a period as nights", () => {
    const calendar = normalize([period(TODAY, "2026-12-30", 1), period("2026-12-31", "2027-01-02", 0)], { nights: 7 });
    expect(free(calendar)).toEqual([TODAY, "2026-12-29", "2026-12-30"]);
    expect(calendar.lastDeparture).toBe("2027-01-04");
  });
  it("treats a closed period as unavailable, even if it says available", () => {
    expect(free(normalize([period(TODAY, "2027-03-27", 1, 5931852)]))).toEqual([]);
  });
  it("reads several periods, and matches the real calendars", () => {
    const calendar = normalizeAvailability(availabilityAnswer(761286, VERIFIED_PERIODS[761286]), null, { ...request, propertyId: 761286, roomTypeId: 828417 });
    expect(calendar.days).toHaveLength(90);
    expect(free(calendar).filter((d) => d < "2027-02-13")).toEqual([
      TODAY, "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-08", "2027-01-09", "2027-01-10",
      "2027-01-20", "2027-01-21", "2027-01-22", "2027-01-23", "2027-01-24", "2027-01-25", "2027-01-26", "2027-01-27",
    ]);
  });
  it("never offers a night that Lodgify did not mention, or that two periods dispute", () => {
    expect(free(normalize([period(TODAY, TODAY, 1), period("2026-12-30", "2026-12-30", 1)], { nights: 4 }))).toEqual([TODAY, "2026-12-30"]);
    expect(free(normalize([period(TODAY, "2026-12-30", 1), period("2026-12-29", "2026-12-29", 0)], { nights: 3 }))).toEqual([TODAY, "2026-12-30"]);
    expect(free(normalize([period("2026-12-29", "2026-12-29", 0), period(TODAY, "2026-12-30", 1)], { nights: 3 }))).toEqual([TODAY, "2026-12-30"]);
  });
  it("works out where a stay can start", () => {
    const rules = [TODAY, "2026-12-29", "2026-12-30"].map((date) => ({ date, minNights: 2, maxNights: 365 }));
    const calendar = normalize([period(TODAY, "2026-12-30", 1), period("2026-12-31", "2027-03-27", 0)], { rules });
    expect(calendar.days.slice(0, 4).map((d) => [d.available, d.checkIn])).toEqual([[true, true], [true, true], [true, false], [false, false]]);
  });
  it.each(PROPERTIES)("agrees with Lodgify's own widget about property %i on all 90 nights", async (propertyId) => {
    const flags = WIDGET_FLAGS[propertyId].flatMap(([available, checkIn, nights]) => Array(nights).fill([available === 1, available === 1 && checkIn === 1]));
    const { data } = await setup().call("availability", { propertyId });
    expect(flags).toHaveLength(90);
    expect(data.days.map((d) => d.available)).toEqual(flags.map(([available]) => available));
    // The last night can only end after the window, so we are stricter there.
    expect(data.days.slice(0, 89).map((d) => d.checkIn)).toEqual(flags.slice(0, 89).map(([, checkIn]) => checkIn));
    expect(data.days[89].checkIn).toBe(false);
  });
  it("tells a booking, an owner's block, a free night without check-in and a departure day apart", async () => {
    const { call } = setup();
    const { data } = await call("availability", { propertyId: 761286 });
    const dayByDate = indexDays(data.days);
    const state = (date) => [dayByDate.get(date).available, dayByDate.get(date).checkIn];
    expect(state("2027-01-05")).toEqual([false, false]); // booked: check-in alone would not make it free
    expect(state("2027-01-12")).toEqual([false, false]); // closed by the owner
    expect(state("2027-01-10")).toEqual([true, false]); // free to sleep, but no stay can start
    expect(state("2027-01-08")).toEqual([true, true]);
    expect(listDepartures(data, dayByDate, "2027-01-08")).toEqual(["2027-01-10", "2027-01-11"]); // 11 is closed, and a fine departure
  });
  it("does not use flags from another Lodgify service, even if they appeared", () => {
    const periods = [{ ...period(TODAY, "2027-03-27", 0), isAvailable: true, isCheckInAvailable: true, in_out: { check_in: [{ date: TODAY }] } }];
    expect(free(normalize(periods))).toEqual([]);
  });
  const broken = (change) => [{ ...period(TODAY, "2027-03-27", 1), ...change }];
  it.each([
    ["an object", {}], ["an empty list", []], ["another property", availabilityAnswer(761286, VERIFIED_PERIODS[761286])], ["another room", availabilityAnswer(848600, VERIFIED_PERIODS[848600], 1)],
    ["no periods", availabilityAnswer(848600, null)], ["an empty calendar", availabilityAnswer(848600, [])], ["a null period", availabilityAnswer(848600, [null])],
    ["no availability", availabilityAnswer(848600, broken({ available: undefined }))], ["text availability", availabilityAnswer(848600, broken({ available: "1" }))], ["true instead of 1", availabilityAnswer(848600, broken({ available: true }))],
    ["no closed_period field", availabilityAnswer(848600, broken({ closed_period: undefined }))], ["a bad start", availabilityAnswer(848600, broken({ start: "soon" }))], ["an end before the start", availabilityAnswer(848600, broken({ end: "2026-01-01" }))],
  ])("refuses %s instead of guessing", (_, body) => {
    expect(() => normalizeAvailability(body, null, request)).toThrow(expect.objectContaining({ code: "INVALID_AVAILABILITY_DATA" }));
  });
});

describe("whether a stay is possible", () => {
  const build = (from, spec, extra = {}) => {
    const days = [...spec].map((c, i) => ({ date: addDays(from, i), available: c !== "x", minNights: c >= "1" && c <= "9" ? Number(c) : null, maxNights: null }));
    return { firstArrival: from, lastDeparture: addDays(from, days.length), days, ...extra };
  };
  const problem = (calendar, arrival, departure) => findStayProblem(calendar, indexDays(calendar.days), arrival, departure);

  it("needs every night, but not the departure date", () => {
    const calendar = build("2027-01-08", "...x..."); // 8, 9 and 10 are free, 11 is taken
    expect(problem(calendar, "2027-01-08", "2027-01-11")).toBeNull();
    expect(problem(calendar, "2027-01-08", "2027-01-12")).toEqual({ code: "DATES_UNAVAILABLE" });
    expect(problem(calendar, "2027-01-11", "2027-01-13")).toEqual({ code: "DATES_UNAVAILABLE" });
    expect(problem(calendar, "2027-01-12", "2027-01-13")).toBeNull();
  });
  it("allows departure on the last day of the window, and not after it", () => {
    const calendar = build("2027-01-01", "...");
    expect(problem(calendar, "2027-01-02", "2027-01-04")).toBeNull();
    expect(problem(calendar, "2027-01-02", "2027-01-05")).toEqual({ code: "OUTSIDE_BOOKING_WINDOW" });
  });
  it("needs an arrival date that allows check-in, even when the night is free", () => {
    const calendar = build("2027-01-01", "....");
    calendar.days[1].checkIn = false;
    expect(problem(calendar, "2027-01-02", "2027-01-04")).toEqual({ code: "CHECK_IN_NOT_ALLOWED" });
    expect(problem(calendar, "2027-01-01", "2027-01-03")).toBeNull(); // passing over it is fine
  });
  it("applies the strictest minimum of all nights, as Lodgify does", () => {
    const calendar = build("2027-01-02", "242222");
    expect(problem(calendar, "2027-01-02", "2027-01-04")).toEqual({ code: "MINIMUM_STAY_NOT_MET", details: { minimumNights: 4 } });
    expect(problem(calendar, "2027-01-02", "2027-01-06")).toBeNull();
    expect(problem(calendar, "2027-01-04", "2027-01-06")).toBeNull();
  });
  it("applies a maximum stay", () => {
    const calendar = build("2027-01-01", "......");
    calendar.days[2].maxNights = 3;
    expect(problem(calendar, "2027-01-01", "2027-01-05")).toEqual({ code: "MAXIMUM_STAY_EXCEEDED", details: { maximumNights: 3 } });
    expect(problem(calendar, "2027-01-01", "2027-01-04")).toBeNull();
  });
  it.each([
    ["the same day", "2027-01-02", "2027-01-02", "INVALID_STAY_DATES"], ["departure first", "2027-01-03", "2027-01-02", "INVALID_STAY_DATES"],
    ["an impossible date", "2027-01-02", "2027-02-30", "INVALID_STAY_DATES"], ["a past arrival", "2026-12-31", "2027-01-02", "ARRIVAL_IN_PAST"],
  ])("refuses %s", (_, arrival, departure, code) => {
    expect(problem(build("2027-01-01", "...."), arrival, departure)).toEqual({ code });
  });
  it("crosses months, years and leap days", () => {
    expect(problem(build("2026-12-30", "...."), "2026-12-30", "2027-01-03")).toBeNull();
    expect(problem(build("2028-02-28", "..x"), "2028-02-28", "2028-03-01")).toBeNull(); // nights 28 and 29 February
    expect(problem(build("2028-02-28", ".x."), "2028-02-28", "2028-03-01")).toEqual({ code: "DATES_UNAVAILABLE" });
    expect(problem(build("2027-02-28", ".x"), "2027-02-28", "2027-03-01")).toBeNull();
  });
  it("lists only valid departures", () => {
    const calendar = build("2027-01-01", "222.x..");
    expect(listDepartures(calendar, indexDays(calendar.days), "2027-01-01")).toEqual(["2027-01-03", "2027-01-04", "2027-01-05"]);
    expect(listDepartures(calendar, indexDays(calendar.days), "2027-01-05")).toEqual([]);
  });
  it("agrees with what Lodgify itself accepted and refused on 28 December 2026", async () => {
    const { call } = setup();
    const answer = async (id, arrival, departure) => {
      const { data } = await call("availability", { propertyId: id });
      return problem(data, arrival, departure)?.code ?? "accepted";
    };
    for (const [id, arrival, departure, expected] of [
      [848600, "2026-12-29", "2026-12-31", "accepted"], [848600, "2027-01-31", "2027-02-07", "accepted"], [848600, "2027-01-31", "2027-02-28", "accepted"],
      [761286, "2026-12-29", "2026-12-31", "accepted"], [761286, "2027-01-20", "2027-01-27", "accepted"], [761286, "2027-02-13", "2027-03-13", "accepted"],
      [796112, "2026-12-29", "2026-12-31", "accepted"], [796112, "2027-01-13", "2027-01-20", "accepted"],
      [848600, "2026-12-29", "2026-12-30", "MINIMUM_STAY_NOT_MET"], [761286, "2027-01-01", "2027-01-03", "DATES_UNAVAILABLE"],
      [848600, "2027-01-03", "2027-01-05", "DATES_UNAVAILABLE"], [796112, "2027-01-02", "2027-01-04", "DATES_UNAVAILABLE"],
      [848600, "2026-12-18", "2026-12-20", "ARRIVAL_IN_PAST"], [848600, "2028-05-11", "2028-05-14", "OUTSIDE_BOOKING_WINDOW"],
    ]) expect([id, arrival, departure, await answer(id, arrival, departure)]).toEqual([id, arrival, departure, expected]);
  });
});

describe("GET /api/availability", () => {
  it.each(PROPERTIES)("asks Lodgify for property %i and its own room, with the verified parameters", async (propertyId, room, maxGuests) => {
    const { call, api } = setup();
    const { status, data } = await call("availability", { propertyId });
    expect([status, data.propertyId, data.maxGuests, data.days.length]).toEqual([200, propertyId, maxGuests, 90]);
    const query = (path) => Object.fromEntries(api.calls.find((c) => c.url.pathname === path).url.searchParams);
    expect(query(`/v2/availability/${propertyId}`)).toEqual({ start: TODAY, end: "2027-03-27" });
    expect(query("/v2/rates/calendar")).toEqual({ HouseId: String(propertyId), RoomTypeId: String(room), StartDate: TODAY, EndDate: "2027-03-27" });
  });
  it("sends only the approved fields, and nothing private", async () => {
    const { text, data } = await setup().call("availability", { propertyId: 848600 });
    expect(Object.keys(data).sort()).toEqual(["days", "expiresAt", "fetchedAt", "firstArrival", "lastDeparture", "maxGuests", "propertyId", "requestId"]);
    expect(Object.keys(data.days[0]).sort()).toEqual(["available", "checkIn", "date", "maxNights", "minNights"]);
    expect(text.replace(/"requestId":"[^"]*"/, "")).not.toMatch(/Hidden|guest_name|booking|closed_period|price|promotion|990011/i);
  });
  it("is at most 60 seconds old, here and in the CDN", async () => {
    const { call, paths, advance } = setup();
    const count = () => paths().filter((p) => p.startsWith("/v2/availability")).length;
    await call("availability", { propertyId: 848600 });
    advance(20_000);
    expect((await call("availability", { propertyId: 848600 })).headers["cache-control"]).toBe("public, max-age=0, s-maxage=40");
    expect(count()).toBe(1);
    advance(40_000);
    await call("availability", { propertyId: 848600 });
    expect(count()).toBe(2);
  });
  it("shares one load between simultaneous visitors", async () => {
    const { call, paths } = setup();
    await Promise.all([1, 2, 3].map(() => call("availability", { propertyId: 848600 })));
    expect(paths().filter((p) => p.startsWith("/v2/availability"))).toHaveLength(1);
  });
  it("returns part of the window on request", async () => {
    const { data } = await setup().call("availability", { propertyId: 848600, startDate: "2027-01-01", endDate: "2027-01-04" });
    expect(data.days.map((d) => [d.date, d.available])).toEqual([["2027-01-01", true], ["2027-01-02", true], ["2027-01-03", false], ["2027-01-04", false]]);
  });
  it.each([
    ["no property", "", "INVALID_PROPERTY_ID"], ["a word", "propertyId=abc", "INVALID_PROPERTY_ID"], ["two properties", "propertyId=848600&propertyId=761286", "INVALID_PROPERTY_ID"],
    ["only a start", "propertyId=848600&startDate=2027-01-01", "INVALID_DATE_RANGE"], ["an impossible date", "propertyId=848600&startDate=2027-02-30&endDate=2027-03-01", "INVALID_DATE_RANGE"],
    ["an end before the start", "propertyId=848600&startDate=2027-01-05&endDate=2027-01-01", "INVALID_DATE_RANGE"], ["a past start", "propertyId=848600&startDate=2026-12-27&endDate=2027-01-01", "INVALID_DATE_RANGE"],
  ])("answers 400 for %s, without calling Lodgify", async (_, query, code) => {
    const { call, api } = setup();
    const { status, data } = await call("availability", query);
    expect([status, data.error.code]).toEqual([400, code]);
    expect(api.calls).toHaveLength(0);
  });
  it("refuses unknown and inactive properties, and dates outside the window", async () => {
    const entries = allProperties();
    entries[1].item.is_active = false;
    const { call, paths } = setup({ entries });
    expect((await call("availability", { propertyId: 42 })).data.error.code).toBe("PROPERTY_NOT_FOUND");
    expect((await call("availability", { propertyId: 761286 })).data.error.code).toBe("PROPERTY_NOT_FOUND");
    expect(paths().some((p) => p.startsWith("/v2/availability"))).toBe(false);
    expect((await call("availability", { propertyId: 848600, startDate: "2027-03-20", endDate: "2027-03-28" })).data.error.code).toBe("OUTSIDE_BOOKING_WINDOW");
  });
  it.each([
    ["a server error", () => json("Trace secret.js", 500), 503, "LODGIFY_UNAVAILABLE"], ["a rejected key", () => json("", 403), 502, "LODGIFY_AUTH_ERROR"], ["a timeout", () => new Promise(() => {}), 504, "LODGIFY_TIMEOUT"],
    ["malformed JSON", () => json("<html>"), 502, "LODGIFY_INVALID_DATA"], ["an unreadable calendar", () => json([{}]), 502, "INVALID_AVAILABILITY_DATA"],
  ])("reports %s as an error, never as free dates, and does not remember it", async (_, fail, status, code) => {
    let down = true;
    const { call } = setup({ override: (path) => (down && path.startsWith("/v2/availability") ? fail() : null) });
    const result = await call("availability", { propertyId: 848600 });
    expect([result.status, result.data.error.code, result.headers["cache-control"]]).toEqual([status, code, "no-store"]);
    expect(result.data).not.toHaveProperty("days");
    expect(result.text).not.toMatch(/secret\.js|<html/);
    down = false;
    expect((await call("availability", { propertyId: 848600 })).status).toBe(200);
  });
  it("still works without stay rules, and invents none", async () => {
    const { data } = await setup({ override: (path) => (path === "/v2/rates/calendar" ? json("", 500) : null) }).call("availability", { propertyId: 848600 });
    expect(data.days[0]).toEqual({ date: TODAY, available: true, minNights: null, maxNights: null, checkIn: true });
  });
  it("reads the booking window and advance notice from Lodgify", async () => {
    const entry = studio();
    entry.settings = { ...entry.settings, booking_window_days: 30, advance_notice_days: 2 };
    const { data } = await setup({ entries: [entry] }).call("availability", { propertyId: 848600 });
    expect([data.days.length, data.lastDeparture, data.firstArrival]).toEqual([30, "2027-01-27", "2026-12-30"]);
    expect(data.days.slice(0, 3).map((d) => d.checkIn)).toEqual([false, false, true]);
  });
  it("starts on today's date in Dubai", async () => {
    const { data } = await setup({ now: Date.parse("2026-12-28T20:30:00Z") }).call("availability", { propertyId: 848600 });
    expect(data.days[0].date).toBe("2026-12-29");
  });
});

describe("GET /api/checkout", () => {
  const STAY = { propertyId: 848600, arrival: "2026-12-29", departure: "2026-12-31", guests: 2 };

  it.each(PROPERTIES)("hands property %i over to its own checkout page", async (propertyId, room, maxGuests) => {
    const { call, api } = setup();
    const { status, data, headers } = await call("checkout", { ...STAY, propertyId, guests: maxGuests });
    expect(status).toBe(200);
    expect(data.checkoutUrl).toBe(`https://checkout.lodgify.com/en/holiday-home-host/${propertyId}/reservation?currency=AED&arrival=2026-12-29&departure=2026-12-31&adults=${maxGuests}`);
    expect(data.quote).toMatchObject({ propertyId, arrival: STAY.arrival, departure: STAY.departure, guests: maxGuests, currency: "AED" });
    expect(headers["cache-control"]).toBe("no-store");
    expect(api.calls.filter((c) => /quote|availability/.test(c.url.pathname)).every((c) => c.url.pathname.endsWith(`/${propertyId}`))).toBe(true);
    expect(api.calls.every((c) => c.init.method === "GET" && c.url.origin === "https://api.lodgify.com")).toBe(true); // nothing is booked
  });
  it("loads a new calendar and a new quote every time, calendar first", async () => {
    const { call, paths } = setup();
    await call("availability", { propertyId: 848600 });
    const before = paths().length;
    await call("checkout", STAY);
    await call("checkout", STAY);
    const later = paths().slice(before).filter((p) => /availability|quote/.test(p));
    expect(later).toEqual(["/v2/availability/848600", "/v2/quote/848600", "/v2/availability/848600", "/v2/quote/848600"]);
  });
  it("refuses dates that were taken after the calendar was shown", async () => {
    let gone = false;
    const { call, paths } = setup({ override: (path) => (gone && path.startsWith("/v2/availability") ? json(availabilityAnswer(848600, [period(TODAY, "2027-03-27", 0)])) : null) });
    expect((await call("availability", { propertyId: 848600 })).data.days[1].available).toBe(true);
    gone = true;
    const { status, data } = await call("checkout", STAY);
    expect([status, data.error.code]).toEqual([422, "DATES_UNAVAILABLE"]);
    expect(data).not.toHaveProperty("checkoutUrl");
    expect(paths().some((p) => p.startsWith("/v2/quote"))).toBe(false);
  });
  const failing = (prefix, answer) => ({ override: (path) => (path.startsWith(prefix) ? answer() : null) });
  it.each([
    ["the calendar fails", failing("/v2/availability", () => json("", 500)), "LODGIFY_UNAVAILABLE"], ["the quote fails", failing("/v2/quote", () => json("", 500)), "LODGIFY_UNAVAILABLE"],
    ["Lodgify refuses the stay", failing("/v2/quote", () => quoteRefusal("The house is already booked on these dates")), "DATES_UNAVAILABLE"],
    ["the quote is in euros", failing("/v2/quote", () => json([{ ...quoteAnswer()[0], currency_code: "EUR" }])), "UNSUPPORTED_CURRENCY"],
    ["the quote is for another property", failing("/v2/quote", () => json(quoteAnswer({ propertyId: 761286 }))), "INVALID_QUOTE_DATA"],
    ["the quote is for other guests", failing("/v2/quote", () => json(quoteAnswer({ people: 1 }))), "INVALID_QUOTE_DATA"],
  ])("gives no link when %s", async (_, options, code) => {
    const { data } = await setup(options).call("checkout", STAY);
    expect(data.error.code).toBe(code);
    expect(data).not.toHaveProperty("checkoutUrl");
  });
  it.each([
    ["a missing property", { propertyId: "" }, "INVALID_PROPERTY_ID"], ["an unknown property", { propertyId: 42 }, "PROPERTY_NOT_FOUND"], ["a past arrival", { arrival: "2026-12-27" }, "ARRIVAL_IN_PAST"],
    ["one night", { departure: "2026-12-30" }, "MINIMUM_STAY_NOT_MET"], ["no guests", { guests: 0 }, "INVALID_GUEST_COUNT"], ["a negative count", { guests: -1 }, "INVALID_GUEST_COUNT"],
    ["3 guests in the studio", { guests: 3 }, "TOO_MANY_GUESTS"], ["4 in the one bedroom", { propertyId: 761286, guests: 4 }, "TOO_MANY_GUESTS"], ["6 in the two bedroom", { propertyId: 796112, guests: 6 }, "TOO_MANY_GUESTS"],
    ["a bad date", { arrival: "29-12-2026" }, "INVALID_STAY_DATES"], ["dates beyond the window", { arrival: "2027-03-26", departure: "2027-03-30" }, "OUTSIDE_BOOKING_WINDOW"],
  ])("refuses %s", async (_, change, code) => {
    const { data } = await setup().call("checkout", { ...STAY, ...change });
    expect(data.error?.code).toBe(code);
    expect(data).not.toHaveProperty("checkoutUrl");
  });
  it("ignores a link, price or availability sent by the browser", async () => {
    const { data } = await setup().call("checkout", { ...STAY, checkoutUrl: "https://evil.example/", redirect: "//evil.example", total: 1, available: true });
    expect(new URL(data.checkoutUrl).host).toBe("checkout.lodgify.com");
    expect(data.quote.totalFils).toBe(99842);
  });
  it("accepts only GET", async () => {
    const { call, api } = setup();
    expect((await call("checkout", STAY, { method: "POST" })).status).toBe(405);
    expect(api.calls).toHaveLength(0);
  });
});

describe("checkout link", () => {
  const stay = { propertyId: 796112, arrival: "2027-01-13", departure: "2027-01-20", guests: 5 };
  it("uses the fixed host and the verified format", () => {
    expect(buildCheckoutUrl(stay)).toBe("https://checkout.lodgify.com/en/holiday-home-host/796112/reservation?currency=AED&arrival=2027-01-13&departure=2027-01-20&adults=5");
  });
  it.each([{ propertyId: undefined }, { propertyId: "../../evil" }, { propertyId: 0 }, { arrival: "x" }, { departure: "2027-01-13" }, { guests: "2&x=1" }, { guests: 0 }])("throws for %j, instead of using a default", (change) => {
    expect(() => buildCheckoutUrl({ ...stay, ...change })).toThrow(TypeError);
  });
});

describe("rate limits", () => {
  const limits = { availability: { limit: 3, windowMs: 60_000 }, quote: { limit: 2, windowMs: 60_000 }, checkout: { limit: 1, windowMs: 60_000 } };
  const STAY = { propertyId: 848600, arrival: "2026-12-29", departure: "2026-12-31", guests: 2 };

  it.each([["availability", 3], ["quote", 2], ["checkout", 1]])("limits %s to %i calls per visitor, then recovers", async (name, limit) => {
    const { call, api, advance, log } = setup({ limits });
    for (let i = 0; i < limit; i += 1) expect((await call(name, STAY)).status).toBe(200);
    const before = api.calls.length;
    const refused = await call(name, STAY);
    expect([refused.status, refused.data.error.code, refused.headers["retry-after"], refused.headers["cache-control"]]).toEqual([429, "RATE_LIMITED", "60", "no-store"]);
    expect(api.calls).toHaveLength(before);
    expect((await call(name, STAY, { ip: "198.51.100.9" })).status).toBe(200);
    advance(60_000);
    expect((await call(name, STAY)).status).toBe(200);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/203\.0\.113|198\.51\.100/); // addresses are never logged
  });
  it("remembers a limited number of visitors", () => {
    const check = createRateLimiter({ limit: 1, windowMs: 1000, now: () => 0, maxVisitors: 2 });
    expect(["a", "b", "c", "a"].map(check)).toEqual([0, 0, 0, 0]);
    expect(check("a")).toBe(1);
  });
  it("uses the address that Vercel sets, not one the visitor can add", () => {
    expect(visitorAddress({ headers: { "x-real-ip": "1.1.1.1", "x-forwarded-for": "6.6.6.6" } })).toBe("1.1.1.1");
    expect(visitorAddress({ headers: { "x-forwarded-for": "6.6.6.6" }, socket: { remoteAddress: "2.2.2.2" } })).toBe("2.2.2.2");
    expect(visitorAddress({})).toBe("unknown");
  });
});

it("reads stay rules without prices or private promotions", async () => {
  const fetchImpl = async () => json(rateCalendar("2027-01-02", "2027-01-03"));
  const client = createLodgifyClient({ apiKey: "k", fetchImpl, log: vi.fn() });
  expect(await client.getStayRules(848600, { roomTypeId: 915765, start: "2027-01-02", end: "2027-01-03" })).toEqual([
    { date: "2027-01-02", minNights: 2, maxNights: 365 }, { date: "2027-01-03", minNights: 4, maxNights: 365 },
  ]);
});
