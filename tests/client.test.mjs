import { describe, expect, it, vi } from "vitest";
import { createLodgifyClient } from "../lib/lodgify/client.mjs";
import { allProperties, fakeLodgify, json, PRIVATE, rateSettings, studio } from "./fixtures/lodgify.mjs";

const KEY = PRIVATE.apiKey;

function setup(fetchImpl, options = {}) {
  const log = vi.fn();
  const mock = vi.fn(fetchImpl);
  const client = createLodgifyClient({ apiKey: KEY, fetchImpl: mock, log, options: { retryDelayMs: 1, ...options } });
  return { client, mock, log };
}
const never = (_url, { signal }) =>
  new Promise((_, reject) => signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));

describe("request safety", () => {
  it("calls only the fixed Lodgify host, over HTTPS, with GET", async () => {
    const { fetchImpl, calls } = fakeLodgify(allProperties());
    const { client } = setup(fetchImpl);
    await client.listProperties();
    await client.getRooms(848600);
    await client.getStaySettings(848600);
    expect(calls.map((c) => c.url.origin)).toEqual(Array(3).fill("https://api.lodgify.com"));
    expect(calls.every((c) => c.init.method === "GET")).toBe(true);
  });

  it("sends the key in the X-ApiKey header and never in the URL", async () => {
    const { fetchImpl, calls } = fakeLodgify(allProperties());
    await setup(fetchImpl).client.listProperties();
    expect(calls[0].init.headers["X-ApiKey"]).toBe(KEY);
    expect(calls[0].url.href).not.toContain(KEY);
  });

  it("offers no way to choose a host, path or method", () => {
    const { client } = setup(async () => json([]));
    expect(Object.keys(client).sort()).toEqual(["getAvailability", "getQuote", "getRooms", "getStayRules", "getStaySettings", "listProperties"]);
    expect(Object.isFrozen(client)).toBe(true);
  });

  it.each([["../../v1/x"], ["1/../../x"], [0], [-1], [1.5], [null], ["848600"]])("rejects the property id %j before any request", async (id) => {
    const { client, mock } = setup(async () => json([]));
    await expect(client.getRooms(id)).rejects.toMatchObject({ code: "INVALID_PROPERTY_DATA" });
    expect(mock).not.toHaveBeenCalled();
  });

  it.each([301, 302, 307, 308])("refuses a %i redirect and does not follow it", async (status) => {
    const { client, mock } = setup(async () => json("", status, { Location: "https://evil.example/" }));
    await expect(client.listProperties()).rejects.toMatchObject({ code: "LODGIFY_UNAVAILABLE" });
    expect(mock).toHaveBeenCalledTimes(1);
    expect(mock.mock.calls[0][1].redirect).toBe("manual");
  });
});

describe("configuration", () => {
  it.each([[undefined], [""], ["   "], ["bad\nkey"], ["clé"]])("fails safely for the key %j without sending anything", async (apiKey) => {
    const mock = vi.fn();
    const client = createLodgifyClient({ apiKey, fetchImpl: mock, log: vi.fn() });
    await expect(client.listProperties()).rejects.toMatchObject({ code: "LODGIFY_CONFIGURATION_ERROR" });
    expect(mock).not.toHaveBeenCalled();
  });
});

describe("timeouts and retries", () => {
  it("times out, retries once, then reports LODGIFY_TIMEOUT", async () => {
    const { client, mock } = setup(never, { timeoutMs: 15 });
    await expect(client.listProperties()).rejects.toMatchObject({ code: "LODGIFY_TIMEOUT", retryable: true });
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("also times out when the body stalls after the headers arrive", async () => {
    const { client } = setup(async () => new Response(new ReadableStream({ start() {} })), { timeoutMs: 15 });
    await expect(client.listProperties()).rejects.toMatchObject({ code: "LODGIFY_TIMEOUT" });
  });

  it("recovers from one transient server error", async () => {
    const { fetchImpl } = fakeLodgify([studio()], { override: (_p, _q, n) => (n === 1 ? json("", 503) : null) });
    const { client, mock } = setup(fetchImpl);
    await expect(client.listProperties()).resolves.toHaveLength(1);
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("recovers from one network failure", async () => {
    let n = 0;
    const { client } = setup(async () => {
      n += 1;
      if (n === 1) throw new TypeError("fetch failed");
      return json({ count: 0, items: [] });
    });
    await expect(client.listProperties()).resolves.toEqual([]);
  });

  it.each([500, 502, 503, 504])("retries %i at most once", async (status) => {
    const { client, mock } = setup(async () => json("", status));
    await expect(client.listProperties()).rejects.toMatchObject({ code: "LODGIFY_UNAVAILABLE" });
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it.each([
    [400, "LODGIFY_INVALID_DATA"],
    [401, "LODGIFY_AUTH_ERROR"],
    [403, "LODGIFY_AUTH_ERROR"],
    [404, "LODGIFY_INVALID_DATA"],
    [429, "LODGIFY_UNAVAILABLE"],
  ])("does not retry %i and reports %s", async (status, code) => {
    const { client, mock } = setup(async () => json({ message: "raw upstream text" }, status));
    await expect(client.listProperties()).rejects.toMatchObject({ code, upstreamStatus: status });
    expect(mock).toHaveBeenCalledTimes(1);
  });
});

describe("response validation", () => {
  it.each([["not json"], ["<html>error</html>"], [""], ["null"], ["[]"], ['{"items":"x"}']])("rejects the body %j without a retry", async (body) => {
    const { client, mock } = setup(async () => json(body));
    await expect(client.listProperties()).rejects.toMatchObject({ code: "LODGIFY_INVALID_DATA" });
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("rejects an oversized body", async () => {
    const { client } = setup(async () => json(`{"items":[],"x":"${"a".repeat(200)}"}`), { maxBodyBytes: 100 });
    await expect(client.listProperties()).rejects.toMatchObject({ code: "LODGIFY_INVALID_DATA" });
  });

  it("returns only stay times, currency and booking limits from rate settings", async () => {
    const { client } = setup(async () => json(rateSettings()));
    await expect(client.getStaySettings(1)).resolves.toEqual({ checkInHour: 15, checkOutHour: 11, currencyCode: "AED", bookingWindowDays: 90, advanceNoticeDays: null });
  });
});

describe("pagination", () => {
  const many = (n) => Array.from({ length: n }, (_, i) => ({ item: { id: i + 1 } }));

  it("collects every property across pages", async () => {
    const { fetchImpl, calls } = fakeLodgify(many(120));
    const found = await setup(fetchImpl).client.listProperties();
    expect(found).toHaveLength(120);
    expect(calls.map((c) => c.url.searchParams.get("page"))).toEqual(["1", "2", "3"]);
  });

  it("works when Lodgify leaves out the count", async () => {
    const pages = [many(50), many(60).slice(50)].map((p) => p.map((e) => e.item));
    const { client, mock } = setup(async (url) => json({ items: pages[new URL(url).searchParams.get("page") - 1] }));
    await expect(client.listProperties()).resolves.toHaveLength(60);
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("stops and records a warning when a page adds nothing new", async () => {
    const { client, mock, log } = setup(async (url) =>
      json({ count: 9, items: new URL(url).searchParams.get("page") === "1" ? [{ id: 1 }] : [] }));
    await expect(client.listProperties()).resolves.toHaveLength(1);
    expect(mock).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledWith("warn", expect.objectContaining({ code: "LODGIFY_INVALID_DATA" }));
  });
});

describe("concurrency", () => {
  it("never runs more than three requests at once, and finishes all of them", async () => {
    let active = 0;
    let peak = 0;
    const { client, mock } = setup(async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active -= 1;
      return json([]);
    });
    await Promise.all(Array.from({ length: 12 }, (_, i) => client.getRooms(i + 1)));
    expect(peak).toBe(3);
    expect(mock).toHaveBeenCalledTimes(12);
  });

  it("frees its place after a failure", async () => {
    const { client } = setup(async () => json("", 404));
    const results = await Promise.allSettled(Array.from({ length: 7 }, (_, i) => client.getRooms(i + 1)));
    expect(results.every((r) => r.status === "rejected")).toBe(true);
  });
});
