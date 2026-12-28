import { describe, expect, it, vi } from "vitest";
import { createLodgifyClient } from "../lib/lodgify/client.mjs";
import { normalizeQuote } from "../lib/lodgify/normalizeQuote.mjs";
import { createBookingHandlers, createBookingServices } from "../lib/lodgify/bookingHandlers.mjs";
import { formatAed, sumFils, toFils, toSignedFils } from "../lib/shared/money.mjs";
import { addDays, countNights, toDayNumber, todayInDubai } from "../lib/shared/stayDates.mjs";
import { allProperties, fakeLodgify, json, PRIVATE, quoteAnswer, quoteRefusal, studio, VERIFIED_QUOTES } from "./fixtures/lodgify.mjs";

const NOW = Date.parse("2026-12-28T08:00:00Z"); // midday in Dubai
const STAY = { propertyId: 848600, arrival: "2026-12-29", departure: "2026-12-31", guests: 2 };
const isQuote = (path) => path.startsWith("/v2/quote/");

function setup({ entries = allProperties(), quote, apiKey = PRIVATE.apiKey, now = NOW, override, timeoutMs = 1000 } = {}) {
  const log = vi.fn();
  const api = fakeLodgify(entries, {
    override: (path, query, call) => (quote && isQuote(path) ? quote(query, call) : override?.(path, query, call)),
  });
  const client = createLodgifyClient({ apiKey, fetchImpl: api.fetchImpl, log, options: { retryDelayMs: 1, timeoutMs } });
  const clock = () => now;
  const { quote: handler } = createBookingHandlers({ services: createBookingServices({ client, log, now: clock }), log, now: clock });
  const get = async (query, method = "GET") => {
    const headers = {};
    const res = { setHeader: (k, v) => (headers[k.toLowerCase()] = v), end(body) { this.body = body; } };
    await handler({ method, url: `/api/quote?${typeof query === "string" ? query : new URLSearchParams(query)}` }, res);
    return { status: res.statusCode, headers, text: res.body, data: JSON.parse(res.body) };
  };
  return { get, log, api, quotes: () => api.calls.filter((c) => isQuote(c.url.pathname)) };
}

describe("money", () => {
  it("turns verified AED amounts into exact fils", () => {
    expect([136, 209, 429, 998.42, 417.14, 0.29, 1857.99].map(toFils)).toEqual([13600, 20900, 42900, 99842, 41714, 29, 185799]);
    expect([-22.5, -1307.4, 0, -0].map(toSignedFils)).toEqual([-2250, -130740, 0, 0]);
  });
  it.each([[null], [undefined], ["136"], [NaN], [Infinity], [34.676185619581844], [1e15], [{}]])("refuses %j", (value) => {
    expect(toFils(value)).toBeNull();
    expect(toSignedFils(value)).toBeNull();
  });
  it("accepts no zero or negative price", () => {
    expect([toFils(0), toFils(-1)]).toEqual([null, null]);
  });
  it("writes AED the same way everywhere", () => {
    expect([13600, 20900, 42900, -2250, 123456789, 5].map(formatAed)).toEqual(["AED 136.00", "AED 209.00", "AED 429.00", "-AED 22.50", "AED 1,234,567.89", "AED 0.05"]);
    expect([null, undefined, 1.5, NaN, "100"].map(formatAed)).toEqual([null, null, null, null, null]);
  });
});

describe("stay dates", () => {
  it("counts nights without the departure date", () => {
    expect(countNights("2027-01-08", "2027-01-11")).toBe(3);
    expect(countNights("2026-12-31", "2027-01-01")).toBe(1);
    expect(countNights("2027-03-27", "2027-03-29")).toBe(2); // clocks change in Europe
  });
  it.each(["2027-02-29", "2027-13-01", "2027-1-1", "27-01-01", "2027-01-01T00:00:00Z", " 2027-01-01", "", null, 20270101])("refuses %j", (date) => {
    expect(toDayNumber(date)).toBeNull();
  });
  it("accepts a leap day and adds days across months", () => {
    expect(toDayNumber("2028-02-29")).not.toBeNull();
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("uses the date in Dubai, four hours ahead of UTC", () => {
    expect(todayInDubai(Date.parse("2026-12-28T19:59:00Z"))).toBe("2026-12-28");
    expect(todayInDubai(Date.parse("2026-12-28T20:00:00Z"))).toBe("2026-12-29");
  });
});

describe("quote request", () => {
  it("calls only the verified endpoint, with the verified parameters", async () => {
    const { get, quotes } = setup();
    expect((await get(STAY)).status).toBe(200);
    expect(quotes()).toHaveLength(1);
    const { url, init } = quotes()[0];
    expect(url.origin + url.pathname).toBe("https://api.lodgify.com/v2/quote/848600");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      arrival: "2026-12-29", departure: "2026-12-31", "roomTypes[0].Id": "915765", "roomTypes[0].guest_breakdown.adults": "2",
    });
    expect(init.method).toBe("GET");
  });
  it.each([[848600, "915765"], [761286, "828417"], [796112, "863264"]])("uses the room of property %i", async (propertyId, room) => {
    const { get, quotes } = setup();
    expect((await get({ ...STAY, propertyId })).data.quote.propertyId).toBe(propertyId);
    expect(quotes()[0].url.searchParams.get("roomTypes[0].Id")).toBe(room);
  });
  it("asks Lodgify again every time, and forbids storing the answer", async () => {
    let total = 998.42;
    const { get, quotes } = setup({ quote: () => json(quoteAnswer({ total })) });
    const first = await get(STAY);
    total = 1100;
    const second = await get(STAY);
    expect([first.data.quote.totalFils, second.data.quote.totalFils]).toEqual([99842, 110000]);
    expect(quotes()).toHaveLength(2);
    expect([first.headers["cache-control"], second.headers["cache-control"]]).toEqual(["no-store", "no-store"]);
    expect(first.data.fetchedAt).toBe("2026-12-28T08:00:00.000Z");
  });
});

describe("financial breakdown", () => {
  it.each(Object.entries(VERIFIED_QUOTES))("matches Lodgify exactly for %s", async (_, amounts) => {
    const answer = quoteAnswer({ ...amounts });
    const [q] = answer;
    const stay = { propertyId: q.property_id, arrival: q.date_arrival.slice(0, 10), departure: q.date_departure.slice(0, 10), guests: 2 };
    const { get } = setup({ quote: () => json(answer) });
    const { quote } = (await get(stay)).data;
    const line = Object.fromEntries(quote.breakdown.map((l) => [l.type, l.amountFils]));
    const [rate, discount, cleaning, taxes] = q.room_types[0].price_types.map((g) => Math.round(g.subtotal * 100));
    expect(line).toMatchObject({ accommodation: rate, discount, cleaningFee: cleaning });
    expect(line.discount).toBeLessThan(0);
    expect(line.touristTax + line.destinationFee).toBe(taxes);
    expect(quote.totalFils).toBe(Math.round(q.amount_gross * 100));
    expect(sumFils(Object.values(line))).toBe(quote.totalFils);
  });

  const stay = { ...STAY, roomTypeId: 915765, nights: 2 };
  const changed = (edit, amounts) => {
    const answer = quoteAnswer(amounts);
    edit(answer[0], answer[0].room_types[0].price_types);
    return normalizeQuote(answer, stay);
  };

  it("contains only the approved fields", () => {
    const quote = normalizeQuote(quoteAnswer(), stay);
    expect(Object.keys(quote).sort()).toEqual(["arrival", "breakdown", "currency", "departure", "guests", "nights", "propertyId", "totalFils"]);
    expect(quote.breakdown.every((line) => Object.keys(line).join() === "type,amountFils")).toBe(true);
  });
  it("keeps the AED 1,500 authorisation out of the total and the answer", async () => {
    const { text, data } = await setup().get(STAY);
    expect(data.quote.totalFils).toBe(99842);
    expect(text.replace(/"requestId":"[^"]*"/, "")).not.toMatch(/1500|150000|deposit|protection|authori|refund|cancel|payment|agreement|promotion/i);
    const without = changed((q) => delete q.scheduled_damage_protection);
    expect(without).toEqual(normalizeQuote(quoteAnswer(), stay));
  });
  it("ignores total_including_vat", () => {
    expect(changed((q) => (q.total_including_vat = 5000)).totalFils).toBe(99842);
  });
  it("adds an extra guest fee as its own line", () => {
    const quote = changed((q, groups) => {
      groups[2].prices.push({ description: "Additional guest", amount: 100, fee_type: 1 });
      groups[2].subtotal = 300;
    }, { total: 1098.42 });
    expect(quote.breakdown).toContainEqual({ type: "otherFees", amountFils: 10000 });
    expect(quote.totalFils).toBe(109842);
  });
  it("leaves out a discount when there is none", () => {
    const quote = changed((q, groups) => groups.splice(1, 1), { total: 1020.92 });
    expect(quote.breakdown.map((l) => l.type)).toEqual(["accommodation", "cleaningFee", "touristTax", "destinationFee"]);
  });
  it.each([
    ["the lines miss the total by one fils", (q) => (q.amount_gross = 998.43)],
    ["a subtotal disagrees", (q, g) => (g[3].subtotal = 70.91)],
    ["a price type is unknown", (q, g) => (g[2].type = 3)],
    ["a discount is positive", (q, g) => { g[1].prices[0].amount = 22.5; g[1].subtotal = 22.5; q.amount_gross = 1043.42; }],
    ["an amount is missing", (q, g) => delete g[2].prices[0].amount],
    ["an amount has converted decimals", (q, g) => (g[2].prices[0].amount = 200.123456)],
    ["an unknown extra is present", (q) => (q.other_items = [{ amount: 0 }])],
    ["there are no lines", (q) => (q.room_types[0].price_types = [])],
  ])("shows Lodgify's total without a breakdown when %s", (_, edit) => {
    const quote = changed(edit);
    expect(quote.breakdown).toBeNull();
    expect(quote.totalFils).toBeGreaterThan(0);
  });
  it.each([
    ["no total", (q) => (q.amount_gross = null)], ["a zero total", (q) => (q.amount_gross = 0)], ["a negative total", (q) => (q.amount_gross = -5)],
    ["a text total", (q) => (q.amount_gross = "998.42")], ["no currency", (q) => delete q.currency_code],
    ["another property", (q) => (q.property_id = 761286)], ["another room", (q) => (q.room_types[0].room_type_id = 1)],
    ["other dates", (q) => (q.date_departure = "2027-01-01T00:00:00")], ["other guests", (q) => (q.room_types[0].people = 1)],
    ["no rooms", (q) => (q.room_types = null)],
  ])("refuses an answer with %s", (_, edit) => {
    expect(() => changed(edit)).toThrow(expect.objectContaining({ code: "INVALID_QUOTE_DATA" }));
  });
  it.each([[{}], [[]], [[null]], [[quoteAnswer()[0], quoteAnswer()[0]]]])("refuses an unexpected answer", (body) => {
    expect(() => normalizeQuote(body, stay)).toThrow(expect.objectContaining({ code: "INVALID_QUOTE_DATA" }));
  });
  it("never shows a quote in another currency", () => {
    expect(() => changed((q) => (q.currency_code = "EUR"))).toThrow(expect.objectContaining({ code: "UNSUPPORTED_CURRENCY" }));
  });
});

describe("request validation", () => {
  it.each([
    ["no property", { propertyId: undefined }, "INVALID_PROPERTY_ID"], ["a word as property", { propertyId: "abc" }, "INVALID_PROPERTY_ID"],
    ["property 0", { propertyId: 0 }, "INVALID_PROPERTY_ID"], ["no arrival", { arrival: undefined }, "INVALID_STAY_DATES"],
    ["an impossible arrival", { arrival: "2027-02-30", departure: "2027-03-05" }, "INVALID_STAY_DATES"], ["a bad departure", { departure: "tomorrow" }, "INVALID_STAY_DATES"],
    ["the same day", { departure: STAY.arrival }, "INVALID_STAY_DATES"], ["departure first", { departure: "2026-12-28" }, "INVALID_STAY_DATES"],
    ["a past arrival", { arrival: "2026-12-27" }, "ARRIVAL_IN_PAST"], ["no guests", { guests: undefined }, "INVALID_GUEST_COUNT"],
    ["0 guests", { guests: 0 }, "INVALID_GUEST_COUNT"], ["-1 guests", { guests: -1 }, "INVALID_GUEST_COUNT"], ["1.5 guests", { guests: 1.5 }, "INVALID_GUEST_COUNT"],
  ])("answers 400 for %s, without calling Lodgify", async (_, change, code) => {
    const { get, api } = setup();
    const query = Object.fromEntries(Object.entries({ ...STAY, ...change }).filter(([, v]) => v !== undefined));
    const { status, data, headers } = await get(query);
    expect([status, data.error.code, headers["cache-control"]]).toEqual([400, code, "no-store"]);
    expect(data).not.toHaveProperty("quote");
    expect(api.calls).toHaveLength(0);
  });
  it("refuses a repeated value", async () => {
    const { get, api } = setup();
    expect((await get(`${new URLSearchParams(STAY)}&guests=1`)).data.error.code).toBe("INVALID_GUEST_COUNT");
    expect(api.calls).toHaveLength(0);
  });
  it("judges today by Dubai time", async () => {
    const lateEvening = Date.parse("2026-12-28T21:00:00Z"); // already the 29th in Dubai
    const { get } = setup({ now: lateEvening });
    expect((await get({ ...STAY, arrival: "2026-12-28" })).data.error.code).toBe("ARRIVAL_IN_PAST");
    expect((await get(STAY)).status).toBe(200);
  });
  it.each([
    ["an unknown property", { propertyId: 42 }, 404, "PROPERTY_NOT_FOUND"], ["too many guests", { guests: 3 }, 422, "TOO_MANY_GUESTS"],
    ["an arrival after the booking window", { arrival: "2027-03-29", departure: "2027-04-02" }, 422, "OUTSIDE_BOOKING_WINDOW"],
  ])("refuses %s before asking for a quote", async (_, change, status, code) => {
    const { get, quotes } = setup();
    const result = await get({ ...STAY, ...change });
    expect([result.status, result.data.error.code]).toEqual([status, code]);
    expect(quotes()).toHaveLength(0);
  });
  it("lets Lodgify decide on the last day of the booking window", async () => {
    const { get, quotes } = setup();
    expect((await get({ ...STAY, arrival: "2027-03-28", departure: "2027-03-30" })).status).toBe(200);
    expect(quotes()).toHaveLength(1);
  });
  it("refuses an inactive property", async () => {
    const entry = studio();
    entry.item.is_active = false;
    expect((await setup({ entries: [entry] }).get(STAY)).data.error.code).toBe("PROPERTY_NOT_FOUND");
  });
  it("still quotes when the starting price is unavailable", async () => {
    const entry = studio();
    entry.item.original_min_price = null;
    expect((await setup({ entries: [entry] }).get(STAY)).data.quote.totalFils).toBe(99842);
  });
  it("accepts only GET", async () => {
    const { get, api } = setup();
    expect((await get(STAY, "POST")).status).toBe(405);
    expect(api.calls).toHaveLength(0);
  });
});

describe("when Lodgify refuses or fails", () => {
  it.each([
    ["The house is already booked on these dates", "DATES_UNAVAILABLE"], ["Arrival date is before today", "ARRIVAL_IN_PAST"],
    ["The departure date is not valid", "OUTSIDE_BOOKING_WINDOW"], ["The number of people is too high.", "TOO_MANY_GUESTS"],
    [`Something new about ${PRIVATE.contactEmail}`, "QUOTE_REFUSED"],
  ])("turns %j into %s", async (message, code) => {
    const { get, quotes, log } = setup({ quote: () => quoteRefusal(message) });
    const { data, text } = await get(STAY);
    expect(data.error.code).toBe(code);
    expect(text).not.toContain(message);
    expect(text.replace(/"requestId":"[^"]*"/, "")).not.toMatch(/correlation|666/); // a random ID can contain 666
    expect(JSON.stringify(log.mock.calls)).not.toContain(message);
    expect(quotes()).toHaveLength(1); // a refusal is not repeated
  });
  it("passes on the minimum number of nights", async () => {
    const { data, status } = await setup({ quote: () => quoteRefusal("The minimum stay for this rental is 4 days") }).get(STAY);
    expect(status).toBe(422);
    expect(data.error).toMatchObject({ code: "MINIMUM_STAY_NOT_MET", details: { minimumNights: 4 } });
  });
  it.each([
    ["a rejected key", () => json("", 403), 502, "LODGIFY_AUTH_ERROR"], ["a server error", () => json("Trace: at secret.js", 500), 503, "LODGIFY_UNAVAILABLE"],
    ["rate limiting", () => json("", 429), 503, "LODGIFY_UNAVAILABLE"], ["malformed JSON", () => json("<html>"), 502, "LODGIFY_INVALID_DATA"],
    ["an unreadable refusal", () => json("<html>", 400), 502, "LODGIFY_INVALID_DATA"], ["an object instead of a list", () => json({}), 502, "LODGIFY_INVALID_DATA"],
    ["an empty list", () => json([]), 502, "INVALID_QUOTE_DATA"], ["a network failure", () => { throw new Error(PRIVATE.apiKey); }, 503, "LODGIFY_UNAVAILABLE"],
    ["a timeout", () => new Promise(() => {}), 504, "LODGIFY_TIMEOUT"],
  ])("reports %s safely", async (_, quote, status, code) => {
    const { get, log } = setup({ quote, timeoutMs: 20 });
    const result = await get(STAY);
    expect([result.status, result.data.error.code, result.headers["cache-control"]]).toEqual([status, code, "no-store"]);
    expect(result.data).not.toHaveProperty("quote");
    expect(result.text + JSON.stringify(log.mock.calls)).not.toMatch(/secret\.js|<html|test-key/);
  });
  it("reports a missing key without calling Lodgify", async () => {
    const { get, api } = setup({ apiKey: "" });
    const { status, data } = await get(STAY);
    expect([status, data.error.code]).toEqual([503, "LODGIFY_CONFIGURATION_ERROR"]);
    expect(api.calls).toHaveLength(0);
  });
  it("recovers after a failure, because failures are never kept", async () => {
    let down = true;
    const { get } = setup({ quote: () => (down ? json("", 429) : json(quoteAnswer())) });
    expect((await get(STAY)).status).toBe(503);
    down = false;
    expect((await get(STAY)).data.quote.totalFils).toBe(99842);
  });
});
