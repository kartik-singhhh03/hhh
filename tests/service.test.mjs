import { describe, expect, it, vi } from "vitest";
import { CACHE_TTL_MS } from "../lib/config/system.mjs";
import { TtlCache } from "../lib/lodgify/cache.mjs";
import { createLodgifyClient } from "../lib/lodgify/client.mjs";
import { createPropertyService } from "../lib/lodgify/propertyService.mjs";
import { allProperties, fakeLodgify, json, studio } from "./fixtures/lodgify.mjs";

function setup(entries, options) {
  let time = 1_000_000;
  const api = fakeLodgify(entries, options);
  const log = vi.fn();
  const client = createLodgifyClient({ apiKey: "k", fetchImpl: api.fetchImpl, log, options: { retryDelayMs: 1 } });
  const service = createPropertyService({ client, cache: new TtlCache({ now: () => time }), log, now: () => time });
  return { service, api, log, advance: (ms) => (time += ms), count: (path) => api.calls.filter((c) => c.url.pathname.endsWith(path)).length };
}

describe("cache", () => {
  it("uses the agreed lifetimes", () => {
    expect(CACHE_TTL_MS).toEqual({ propertyList: 300_000, propertyDetails: 900_000, availability: 60_000, quote: 0 });
  });
  it("never caches when the lifetime is 0", async () => {
    const cache = new TtlCache();
    const load = vi.fn(async () => 1);
    await cache.getOrLoad("q", CACHE_TTL_MS.quote, load);
    await cache.getOrLoad("q", CACHE_TTL_MS.quote, load);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it("shares one load between simultaneous requests", async () => {
    const load = vi.fn(async () => 1);
    const cache = new TtlCache();
    await Promise.all([cache.getOrLoad("a", 1000, load), cache.getOrLoad("a", 1000, load)]);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it("throws instead of returning an expired value when reloading fails", async () => {
    let time = 0;
    const cache = new TtlCache({ now: () => time });
    await cache.getOrLoad("a", 1000, async () => "old price");
    time = 1000;
    await expect(cache.getOrLoad("a", 1000, async () => { throw new Error("down"); })).rejects.toThrow("down");
  });
  it("does not remember failures, and stays within its size", async () => {
    const cache = new TtlCache({ maxEntries: 1 });
    await expect(cache.getOrLoad("a", 1000, async () => { throw new Error("x"); })).rejects.toThrow();
    expect((await cache.getOrLoad("a", 1000, async () => 2)).value).toBe(2);
    await cache.getOrLoad("b", 1000, async () => 3);
    const reload = vi.fn(async () => 4);
    await cache.getOrLoad("a", 1000, reload);
    expect(reload).toHaveBeenCalled();
  });
});

describe("property service", () => {
  it("returns every active property, including one added later, without code changes", async () => {
    const entries = allProperties();
    const { service, advance } = setup(entries);
    expect((await service.listPublicProperties()).properties.map((p) => p.id)).toEqual([761286, 796112, 848600]);
    const added = studio();
    added.item = { ...added.item, id: 999001, name: "Brand new villa", rooms: [{ id: 77 }] };
    added.rooms[0].id = 77;
    entries.push(added);
    advance(CACHE_TTL_MS.propertyList);
    const { properties, partial } = await service.listPublicProperties();
    expect(properties.at(-1)).toMatchObject({ id: 999001, roomTypeId: 77, name: "Brand new villa", maxGuests: 2 });
    expect(partial).toBe(false);
  });
  it("leaves out properties that are inactive or have no status", async () => {
    const [a, b, c] = allProperties();
    a.item.is_active = false;
    delete b.item.is_active;
    const { service } = setup([a, b, c]);
    expect((await service.listPublicProperties()).properties.map((p) => p.id)).toEqual([796112]);
  });
  it("refreshes prices after 5 minutes and details after 15", async () => {
    const entries = [studio()];
    const { service, advance, count } = setup(entries);
    await service.listPublicProperties();
    advance(CACHE_TTL_MS.propertyList - 1);
    await service.listPublicProperties();
    expect(count("/v2/properties")).toBe(1);
    entries[0].item.original_min_price = 150;
    advance(1);
    expect((await service.listPublicProperties()).properties[0].startingPrice.amountFils).toBe(15000);
    expect([count("/v2/properties"), count("/rooms")]).toEqual([2, 1]);
    advance(CACHE_TTL_MS.propertyDetails);
    await service.listPublicProperties();
    expect(count("/rooms")).toBe(2);
  });
  it("removes prices from the last good facts when Lodgify goes down, for a day at most", async () => {
    let down = false;
    const { service, advance } = setup([studio()], { override: () => (down ? json("", 503) : null) });
    await service.listPublicProperties();
    down = true;
    advance(CACHE_TTL_MS.propertyList);
    const during = await service.listPublicProperties();
    expect(during).toMatchObject({ stale: true, properties: [{ id: 848600, maxGuests: 2, startingPrice: null }] });
    expect((await service.getPublicProperty(848600)).property.startingPrice).toBeNull();
    advance(24 * 60 * 60_000);
    await expect(service.listPublicProperties()).rejects.toMatchObject({ code: "LODGIFY_UNAVAILABLE" });
  });
  it("has nothing to fall back on when Lodgify was never reached", async () => {
    const { service } = setup([studio()], { override: () => json("", 503) });
    await expect(service.listPublicProperties()).rejects.toMatchObject({ code: "LODGIFY_UNAVAILABLE" });
    await expect(service.getPublicProperty(848600)).rejects.toMatchObject({ code: "LODGIFY_UNAVAILABLE" });
  });
  it("does not hide a rejected key behind earlier facts", async () => {
    let denied = false;
    const { service, advance } = setup([studio()], { override: () => (denied ? json("", 401) : null) });
    await service.listPublicProperties();
    denied = true;
    advance(CACHE_TTL_MS.propertyList);
    await expect(service.listPublicProperties()).rejects.toMatchObject({ code: "LODGIFY_AUTH_ERROR" });
  });
  it("loads only the requested property's details, and reuses the list", async () => {
    const { service, api } = setup(allProperties());
    expect((await service.getPublicProperty(761286)).property).toMatchObject({ id: 761286, maxGuests: 3 });
    expect(api.calls).toHaveLength(3); // list, rooms, stay settings
    await service.listPublicProperties();
    expect(api.calls).toHaveLength(7); // four more calls for the other two properties
    await service.getPublicProperty(796112);
    expect(api.calls).toHaveLength(7);
  });
  it("treats unknown and inactive properties as not found", async () => {
    const entries = allProperties();
    entries[0].item.is_active = false;
    const { service } = setup(entries);
    await expect(service.getPublicProperty(848600)).rejects.toMatchObject({ code: "PROPERTY_NOT_FOUND" });
    await expect(service.getPublicProperty(42)).rejects.toMatchObject({ code: "PROPERTY_NOT_FOUND" });
  });
  it("shows a property without room information, with those facts unknown", async () => {
    const entry = studio();
    entry.rooms = [];
    const { properties } = await setup([entry]).service.listPublicProperties();
    expect(properties[0]).toMatchObject({ id: 848600, maxGuests: null, bedrooms: null, amenities: [], startingPrice: { amountFils: 13600 } });
  });
  it("keeps the other properties when one detail call fails, and marks the result partial", async () => {
    const { service } = setup(allProperties(), { override: (path) => (path.includes("848600/rooms") ? json("", 500) : null) });
    const { properties, partial } = await service.listPublicProperties();
    expect(partial).toBe(true);
    expect(properties).toHaveLength(3);
    expect(properties[2]).toMatchObject({ id: 848600, bedrooms: null, maxGuests: null });
  });
  it("skips a malformed record and logs a safe code", async () => {
    const bad = studio();
    bad.item.name = "";
    bad.item.id = 5;
    const { service, log } = setup([bad, ...allProperties()]);
    expect((await service.listPublicProperties()).properties).toHaveLength(3);
    expect(log).toHaveBeenCalledWith("warn", expect.objectContaining({ propertyId: 5, code: "INVALID_PROPERTY_DATA" }));
  });
  it("reports INVALID_PROPERTY_DATA when no record is usable", async () => {
    const bad = studio();
    bad.item.name = null;
    await expect(setup([bad]).service.listPublicProperties()).rejects.toMatchObject({ code: "INVALID_PROPERTY_DATA" });
  });
  it("does not hide an authentication failure in a detail call", async () => {
    const { service } = setup([studio()], { override: (path) => (path.endsWith("/rooms") ? json("", 403) : null) });
    await expect(service.listPublicProperties()).rejects.toMatchObject({ code: "LODGIFY_AUTH_ERROR" });
  });
});
