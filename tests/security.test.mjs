import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createLodgifyClient } from "../lib/lodgify/client.mjs";
import { ERROR_CODES, LodgifyError, toPublicError } from "../lib/lodgify/errors.mjs";
import { safeLogEntry } from "../lib/lodgify/logger.mjs";
import { createPropertyService } from "../lib/lodgify/propertyService.mjs";
import { createPropertyHandlers } from "../lib/lodgify/propertiesHandler.mjs";
import { toPlainText } from "../lib/lodgify/text.mjs";
import { businessConfig, getApprovedBusinessValue } from "../src/config/business.js";
import { allProperties, fakeLodgify, json, PRIVATE, staySettings } from "./fixtures/lodgify.mjs";

const FORBIDDEN_KEYS = /address|latitude|longitude|coordinates|internal_?name|contact|agreement|promotion|codes?$|fees|taxes|zip|channel|min_?price|max_?price|subscription/i;

function walkKeys(value, found = new Set()) {
  if (Array.isArray(value)) value.forEach((v) => walkKeys(v, found));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      found.add(k);
      walkKeys(v, found);
    }
  }
  return found;
}
function expectNothingPrivate(body) {
  // Random IDs and clock times can contain any digits by chance.
  const text = body.replace(/"(?:requestId|fetchedAt|expiresAt)":"[^"]*"/g, "");
  for (const [name, value] of Object.entries(PRIVATE)) expect(text, name).not.toContain(String(value));
  expect(text).not.toMatch(/FLAT|Example Tower|Example Street|Hidden|4321|25\.7|55\.8|undefined|NaN/);
}
function fakeResponse() {
  const headers = {};
  return { headers, statusCode: 0, setHeader: (k, v) => (headers[k.toLowerCase()] = v), end(body) { this.body = body; } };
}
async function callApi(entries = allProperties(), options = {}, method = "GET", url = "/api/properties") {
  const api = fakeLodgify(entries, options);
  const log = vi.fn();
  const client = createLodgifyClient({ apiKey: PRIVATE.apiKey, fetchImpl: api.fetchImpl, log, options: { retryDelayMs: 1 } });
  const handlers = createPropertyHandlers({ service: createPropertyService({ client, log }), log });
  const res = fakeResponse();
  await (url === "/api/properties" ? handlers.list : handlers.detail)({ method, url }, res);
  return { res, data: JSON.parse(res.body), log, api };
}

describe("public property objects", () => {
  it("contain only the approved fields", async () => {
    const client = createLodgifyClient({ apiKey: "k", fetchImpl: fakeLodgify(allProperties()).fetchImpl, log: vi.fn() });
    const { properties } = await createPropertyService({ client, log: vi.fn() }).listPublicProperties();
    expect(properties).toHaveLength(3);
    for (const property of properties) {
      expect(Object.keys(property).sort()).toEqual([
        "adultsOnly", "amenities", "bathrooms", "bedrooms", "beds", "checkInTime", "checkOutTime", "city", "country", "description",
        "floorArea", "generalLocation", "houseRules", "id", "maxGuests", "name", "petsAllowed", "photos", "propertyType",
        "region", "roomTypeId", "startingPrice",
      ]);
      expect([...walkKeys(property)].filter((k) => FORBIDDEN_KEYS.test(k))).toEqual([]);
    }
    expectNothingPrivate(JSON.stringify(properties));
  });

  it("drop a new Lodgify field until someone approves it", async () => {
    const entries = allProperties();
    entries[0].item.future_secret = "FUTURE-VALUE";
    entries[0].rooms[0].future_secret = "FUTURE-VALUE";
    entries[0].settings.future_secret = "FUTURE-VALUE";
    expect((await callApi(entries)).res.body).not.toContain("FUTURE-VALUE");
  });

  it("stay private when hide_address is false or missing", async () => {
    const entries = allProperties();
    entries[0].item.hide_address = false;
    delete entries[1].item.hide_address;
    expectNothingPrivate((await callApi(entries)).res.body);
  });

  it("remove unit numbers, emails and phones typed into free text", () => {
    const text = toPlainText("Lovely home T9-FLAT 901, unit 14, Apt-10, Flat No. B-12, A-101, Tower 9. Call +971 50 000 0001, 050 000 0001 or private.owner@example.com today");
    expect(text).not.toMatch(/901|14|\b10\b|12|101|Tower 9|000|@/);
    expect(text).toContain("Lovely home");
  });

  it("drop a photo caption that names a tower", async () => {
    expect((await callApi()).res.body).not.toMatch(/tower 9/i);
  });
});

describe("GET /api/properties", () => {
  it("names no building in any text a visitor can read, for every property", async () => {
    const { data } = await callApi();
    const text = JSON.stringify(data);
    expect(text).not.toMatch(/pacific|bay residen|tower/i);
    expect(data.properties.map((p) => p.generalLocation)).toEqual([
      "Hayat Island, Mina Al Arab, Ras al Khaimah, United Arab Emirates",
      "Marjan Island, Ras al Khaimah, United Arab Emirates",
      "Hayat Island, Mina Al Arab, Ras al Khaimah, United Arab Emirates",
    ]);
  });

  it("exposes nothing private", async () => {
    const { res, data } = await callApi();
    expect(res.statusCode).toBe(200);
    expect(data.properties).toHaveLength(3);
    expectNothingPrivate(res.body);
    expect(res.body).not.toMatch(/q=-?\d+\.\d+/); // no coordinates in map links
  });

  it("reports how fresh the data is", async () => {
    const { data } = await callApi();
    expect(data).toMatchObject({ partial: false, stale: false });
    expect(Date.parse(data.expiresAt) - Date.parse(data.fetchedAt)).toBe(300_000);
  });

  it("sends AED starting prices in fils, and none when the currency is not confirmed", async () => {
    const entries = allProperties();
    entries[1].item.currency_code = "EUR";
    const { data } = await callApi(entries);
    expect(data.properties.map((p) => p.startingPrice?.amountFils ?? null)).toEqual([null, 42900, 13600]);
  });

  it("includes a fourth property without any code change", async () => {
    const extra = allProperties()[0];
    extra.item = { ...extra.item, id: 999001, name: "Fourth home", rooms: [{ id: 5 }] };
    const { data } = await callApi([...allProperties(), extra]);
    expect(data.properties.map((p) => p.id)).toEqual([761286, 796112, 848600, 999001]);
    expect((await callApi([...allProperties(), extra], {}, "GET", "/api/properties/999001")).data.property.name).toBe("Fourth home");
  });

  it("lets the CDN keep prices for at most 5 minutes, and never serve them stale", async () => {
    const { res } = await callApi();
    const seconds = Number(/s-maxage=(\d+)/.exec(res.headers["cache-control"])[1]);
    expect(seconds).toBeGreaterThan(0);
    expect(seconds).toBeLessThanOrEqual(300);
    expect(res.headers["cache-control"]).not.toContain("stale");
  });

  it("keeps a partial result only briefly", async () => {
    const { res, data } = await callApi(allProperties(), { override: (p) => (p.includes("848600/rooms") ? json("", 500) : null) });
    expect(data.partial).toBe(true);
    expect(Number(/s-maxage=(\d+)/.exec(res.headers["cache-control"])[1])).toBeLessThanOrEqual(30);
  });

  it.each([[401, 502, "LODGIFY_AUTH_ERROR"], [429, 503, "LODGIFY_UNAVAILABLE"], [500, 503, "LODGIFY_UNAVAILABLE"], [404, 502, "LODGIFY_INVALID_DATA"]])("turns upstream %i into a safe %i error with no invented prices", async (upstream, status, code) => {
    const { res, data } = await callApi([], { override: () => json({ message: `raw text ${PRIVATE.apiKey}` }, upstream) });
    expect(res.statusCode).toBe(status);
    expect(data).toEqual({ error: { code, message: expect.any(String), retryable: expect.any(Boolean) }, requestId: expect.stringMatching(/^[\da-f-]{36}$/) });
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers["x-request-id"]).toBe(data.requestId);
    expect(res.body).not.toMatch(/raw text|lodgify\.com|AED|stack/);
    expectNothingPrivate(res.body);
  });

  it("turns a timeout into a safe 504", async () => {
    const client = createLodgifyClient({ apiKey: "k", log: vi.fn(), options: { timeoutMs: 10, retryDelayMs: 1 }, fetchImpl: () => new Promise(() => {}) });
    const res = fakeResponse();
    await createPropertyHandlers({ service: createPropertyService({ client, log: vi.fn() }), log: vi.fn() }).list({ method: "GET" }, res);
    expect([res.statusCode, JSON.parse(res.body).error.code]).toEqual([504, "LODGIFY_TIMEOUT"]);
  });

  it("reports a missing key safely", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = fakeResponse();
    await createPropertyHandlers({ getApiKey: () => undefined }).list({ method: "GET" }, res);
    expect(res.statusCode).toBe(503);
    expect(JSON.parse(res.body).error.code).toBe("LODGIFY_CONFIGURATION_ERROR");
    expect(res.body).not.toContain("LODGIFY_API_KEY");
  });

  it.each(["POST", "PUT", "DELETE"])("refuses %s without calling Lodgify", async (method) => {
    const { res, api } = await callApi(allProperties(), {}, method);
    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe("GET");
    expect(api.calls).toHaveLength(0);
  });
});

describe("GET /api/properties/:id", () => {
  const detail = (id, entries, options) => callApi(entries, options, "GET", `/api/properties/${id}`);

  it("returns exactly the requested property, with nothing private", async () => {
    for (const [id, guests] of [[848600, 2], [761286, 3], [796112, 5]]) {
      const { res, data } = await detail(id);
      expect(res.statusCode).toBe(200);
      expect(data.property).toMatchObject({ id, maxGuests: guests });
      expect(data).not.toHaveProperty("properties");
      expectNothingPrivate(res.body);
    }
  });
  it("answers 404 for an unknown property", async () => {
    const { res, data } = await detail(123456);
    expect([res.statusCode, data.error.code, res.headers["cache-control"]]).toEqual([404, "PROPERTY_NOT_FOUND", "no-store"]);
    expect(data).not.toHaveProperty("property");
  });
  it.each(["abc", "0", "-1", "1.5", "848600x", "0848600", "%2e%2e", "9".repeat(20), ""])("answers 400 for the ID %j without calling Lodgify", async (id) => {
    const { res, data, api } = await detail(id);
    expect([res.statusCode, data.error.code]).toEqual([400, "INVALID_PROPERTY_ID"]);
    expect(api.calls).toHaveLength(0);
  });
  it("accepts the ID as Vercel passes it", async () => {
    const client = createLodgifyClient({ apiKey: "k", log: vi.fn(), fetchImpl: fakeLodgify(allProperties()).fetchImpl });
    const { detail: handler } = createPropertyHandlers({ service: createPropertyService({ client, log: vi.fn() }), log: vi.fn() });
    const res = fakeResponse();
    await handler({ method: "GET", url: "/anything", query: { id: "796112" } }, res);
    expect(JSON.parse(res.body).property.id).toBe(796112);
    const twice = fakeResponse();
    await handler({ method: "GET", url: "/anything", query: { id: ["1", "2"] } }, twice);
    expect(twice.statusCode).toBe(400);
  });
  it("reports a rejected key and malformed data safely", async () => {
    expect((await detail(848600, [], { override: () => json("", 401) })).data.error.code).toBe("LODGIFY_AUTH_ERROR");
    expect((await detail(848600, [], { override: () => json("<html>") })).data.error.code).toBe("LODGIFY_INVALID_DATA");
  });
});

describe("errors and logs", () => {
  it("defines exactly the agreed codes", () => {
    expect([...ERROR_CODES].sort()).toEqual([
      "ARRIVAL_IN_PAST", "CHECK_IN_NOT_ALLOWED", "DATES_UNAVAILABLE", "ENQUIRY_NOT_SENT", "ENQUIRY_UNAVAILABLE", "INVALID_AVAILABILITY_DATA", "INVALID_DATE_RANGE", "INVALID_ENQUIRY", "INVALID_GUEST_COUNT", "INVALID_PROPERTY_DATA", "INVALID_PROPERTY_ID",
      "INVALID_QUOTE_DATA", "INVALID_STAY_DATES", "LODGIFY_AUTH_ERROR", "LODGIFY_CONFIGURATION_ERROR", "LODGIFY_INVALID_DATA",
      "LODGIFY_TIMEOUT", "LODGIFY_UNAVAILABLE", "MAXIMUM_STAY_EXCEEDED", "MINIMUM_STAY_NOT_MET", "OUTSIDE_BOOKING_WINDOW", "PROPERTY_NOT_FOUND",
      "QUOTE_REFUSED", "RATE_LIMITED", "TOO_MANY_GUESTS", "UNSUPPORTED_CURRENCY",
    ]);
    expect(() => new LodgifyError("NOPE")).toThrow(TypeError);
  });
  it("hides the details of an unexpected error", () => {
    const { body } = toPublicError(new Error(`boom ${PRIVATE.apiKey} at /var/task/x.mjs`), "id-1");
    expect(JSON.stringify(body)).not.toMatch(/boom|var\/task/);
    expectNothingPrivate(JSON.stringify(body));
  });
  it("logs only approved fields", () => {
    expect(safeLogEntry({ requestId: "r", status: 200, apiKey: "x", body: {}, url: "u", message: "m", propertyId: 1 })).toEqual({ requestId: "r", propertyId: 1, status: 200 });
  });
  it.each([["success", {}], ["failure", { override: () => json({ message: PRIVATE.contactEmail }, 500) }]])("logs nothing private on %s", async (_name, options) => {
    const { log } = await callApi(allProperties(), options);
    expect(log).toHaveBeenCalled();
    expectNothingPrivate(JSON.stringify(log.mock.calls));
    for (const [, fields] of log.mock.calls) {
      expect(["requestId", "operation", "propertyId", "status", "durationMs", "code"]).toEqual(expect.arrayContaining(Object.keys(fields)));
    }
  });
});

describe("source code rules", () => {
  const read = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.(m?js|jsx)$/.test(f.name))
    .map((f) => [join(f.parentPath ?? f.path, f.name), readFileSync(join(f.parentPath ?? f.path, f.name), "utf8")]);

  it("keeps the key and the Lodgify API out of browser code", () => {
    for (const [file, text] of read("src")) expect(text, file).not.toMatch(/LODGIFY_API_KEY|X-ApiKey|api\.lodgify\.com|lib\/lodgify/);
  });
  it("never uses the undocumented checkout API or a VITE_ key", () => {
    for (const [file, text] of [...read("src"), ...read("lib"), ...read("api")]) expect(text, file).not.toMatch(/checkout\.lodgify\.com\/api|VITE_LODGIFY/);
  });
});

describe("disconnected files", () => {
  /** Follows every static and lazy import from the real entry points. */
  function reachable(entries) {
    const seen = new Set();
    const visit = (file) => {
      if (seen.has(file)) return;
      seen.add(file);
      const text = readFileSync(file, "utf8");
      const targets = [...text.matchAll(/(?:^|\n)(?:import|export)[^;]*?["'](\.[^"']+)["']/g), ...text.matchAll(/import\(\s*["'](\.[^"']+)["']/g)];
      for (const [, target] of targets) {
        const base = join(file, "..", target);
        const found = [base, `${base}.js`, `${base}.jsx`, `${base}.mjs`].find((f) => /\.(?:m?js|jsx)$/.test(f) && existsSync(f));
        if (found) visit(found);
      }
    };
    entries.forEach(visit);
    return [...seen];
  }
  const files = reachable(["api/properties.js", "api/properties/[id].js", "api/quote.js", "api/availability.js", "api/checkout.js", "vite.config.js", "src/main.jsx"]);

  it("are not reachable from the API, the dev server or any page", () => {
    expect(files).toEqual(expect.arrayContaining([expect.stringContaining("GalleryPage.jsx"), expect.stringContaining("PropertyDetails.jsx"), expect.stringContaining("normalizeProperty.mjs")]));
    expect(files.filter((f) => /(?:merge|fetch|fallback|featured)Properties\.|staticPropertyAssets|legacyPropertyAdapter|MarjanIslandAdvantage|LodgifyBookingBox/.test(f))).toEqual([]);
  });

  it("leaves no property facts or prices written into active pages", () => {
    for (const file of files.filter((f) => f.startsWith("src"))) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/Bay Residence|Pacific (?:Tower|Apartment|Residence)|AED ?850/i);
      // Amounts of the unapproved deposit, and any copy of Lodgify's pricing rules.
      expect(text, file).not.toMatch(/AED ?1,?500|damage_protection|security_deposit|cancellation_policy/i);
      // Old public links must keep working.
      // The edited texts are keyed by property ID. tests/property.test.jsx checks what they say.
      if (!/propertyRoutes|content\/propertyContent/.test(file)) expect(text, file).not.toMatch(/\b(?:761286|796112|848600)\b/);
    }
    expect(readFileSync("index.html", "utf8")).not.toMatch(/AED|aggregateRating/);
  });
});

describe("business configuration", () => {
  it("holds a value only when it is approved", () => {
    expect(getApprovedBusinessValue("founderName")).toBe("Daria");
    expect(getApprovedBusinessValue("legalName")).toBe("Holiday Home Host FZ-LLC");
    for (const [key, entry] of Object.entries(businessConfig)) {
      if (!["legalName", "founderName", "publicPhone", "secondaryPhone", "whatsappNumber", "generalEmail", "bookingEmail", "otherEmails", "licence", "instagramUrl"].includes(key)) expect(entry, key).toEqual({ status: "pending", value: null });
    }
    expect(JSON.stringify(businessConfig)).not.toMatch(/layla/i);
    expect(() => getApprovedBusinessValue("typo")).toThrow();
  });
  it("does not let test data stand in for real stay settings", () => {
    expect(staySettings()).not.toHaveProperty("promotions");
  });
});

it("keeps flat numbers and exact positions of the homes out of the repository", () => {
  const files = ["src", "lib", "api", "docs", "tests", "scripts"].flatMap((dir) => readdirSync(dir, { recursive: true }).map((file) => `${dir}/${file}`)).filter((file) => /\.(?:m?js|jsx|md|json)$/.test(file));
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    // The invented values of the test fixtures are allowed.
    expect(text.replaceAll("25.7123456", "").replaceAll("55.8123456", ""), file).not.toMatch(/\b(?:25\.[678]|55\.[789])\d{4,}/);
    if (!file.startsWith("tests/")) expect(text, file).not.toMatch(/\bT\d-FLAT \d(?!01\b)|\b[2-9CFGHJMPQRVWX]{4}\+[2-9CFGHJMPQRVWX]{2}\b/);
  }
});
