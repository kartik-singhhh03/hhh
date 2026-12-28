#!/usr/bin/env node
/**
 * Lodgify API discovery probe. READ-ONLY: every request is a GET.
 *
 *   node scripts/lodgify-probe.mjs --dry-run   (sends nothing)
 *   node scripts/lodgify-probe.mjs
 *
 * - Hosts are fixed in this file. The key goes only to api.lodgify.com over
 *   HTTPS, and is never printed or written. Redirects are refused.
 * - Creates nothing: no bookings, payment links or webhooks. The v2 quote call
 *   is a GET that calculates a price.
 * - Bookings, guests and messages are never requested.
 * - Responses are sanitised in memory. Text in an unrecognised field is dropped.
 * - One request at a time, with a timeout, a request cap and a stop on 429.
 * - Every run writes to its own new folder, ignored by Git. Nothing is overwritten.
 *
 * Only the documented API is called. Test dates come from its availability and
 * rates. The undocumented checkout service is never contacted.
 *
 * Output: discovery/lodgify/<time>/REPORT.md, summary.json, fixtures/*.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = join(ROOT, "discovery");
const RUN = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
const OUT = join(BASE, "lodgify", RUN);
const API = "https://api.lodgify.com";
const API_HOST = "api.lodgify.com";
const DRY_RUN = process.argv.includes("--dry-run");
const TIMEOUT_MS = 20_000;
const PAUSE_MS = 300;
const MAX_REQUESTS = 200;
const MAX_PROPERTIES = 8;
const MAX_BODY = 5_000_000;

function loadKey() {
  if (process.env.LODGIFY_API_KEY) return process.env.LODGIFY_API_KEY.trim();
  const file = join(ROOT, ".env.local");
  if (!existsSync(file)) return "";
  const line = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .find((l) => /^\s*LODGIFY_API_KEY\s*=/.test(l));
  return line ? line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "") : "";
}

if (DRY_RUN) {
  console.log("Dry run: nothing sent, nothing written.");
  console.log(`Key found: ${loadKey() ? "yes" : "no"}`);
  console.log(`Only host contacted: ${API_HOST}`);
  console.log(`Limits: ${MAX_REQUESTS} requests, ${MAX_PROPERTIES} properties, 1 at a time, ${TIMEOUT_MS / 1000}s timeout`);
  console.log(`Output folder: discovery/lodgify/${RUN}`);
  process.exit(0);
}

const KEY = loadKey();
if (!KEY) {
  console.error("LODGIFY_API_KEY not found in the environment or .env.local. Nothing was sent.");
  process.exit(1);
}

/* ---------- sanitising ---------- */
// Personal, access or unit-identifying fields. Values are replaced, keys kept.
const REDACT_KEY =
  /^(guest|guests_info|guest_name|contact|owner|subowner|email|phone|phone_number|first_name|last_name|ip_address|ip_country|internal_name|address|zip|key_code|access_code|wifi.*password|password|secret|token|api_?key|notes?|traceId|correlation_id|event_id|idempotencyKey|rate_policy_user_id|bookings|payment_url|target_url|agreement_url|codes|promotion_?codes?|user_id|channel_listing_urls)$/i;

// Text is kept only for these fields. Any other text becomes "[text, n chars]".
const TEXT_OK =
  /^(name|description|city|state|country|country_code|currency_code|currencyCode|code|symbol|message|title|detail|status|type|text|bracket|prefix|url|image_url|area_unit|agreement_text|cancellation_policy_text|security_deposit_text|created_at|updated_at|in_out_max_date|date|start|end|period_start|period_end|date_arrival|date_departure|date_due|arrival|departure|check_in|check_out|check_in_hour|check_out_hour|check_in_time|check_out_time|fee_type|room_rate_type|charge_type|price_type|frequency_type|checkoutProvider|subscription_plans)$/i;
// Unit identifiers that may sit inside free text.
const UNIT = /\b(?:flat|unit|apt|apartment|villa)\.?\s*(?:no\.?\s*|#\s*)?\d+\w*|\bT\d+[-\s]?(?:flat\s*)?\d{2,4}\b|\b[A-Z]-\d{3,4}\b/gi;

function sanitise(value, key = "") {
  if (REDACT_KEY.test(key) && value !== null && value !== undefined) {
    if (Array.isArray(value)) return [`[redacted ${value.length} item(s)]`];
    return `[redacted ${typeof value}]`;
  }
  if (Array.isArray(value)) return value.map((v) => sanitise(v, v && typeof v === "object" ? "" : key));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitise(v, k)]));
  }
  if (typeof value === "string") {
    if (!TEXT_OK.test(key)) return `[text, ${value.length} chars]`;
    if (/url$/i.test(key) && !/^(https?:)?\/\/l\.icdbcdn\.com\//i.test(value)) return "[redacted url]";
    return value
      .split(KEY).join("[redacted key]")
      .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[redacted email]")
      .replace(/(?:\+|\b00)\d[\d\s()-]{7,}\d/g, "[redacted phone]")
      .replace(UNIT, "[redacted unit]");
  }
  if (typeof value === "number" && /^(latitude|longitude|lat|lng)$/i.test(key)) {
    return Math.round(value * 100) / 100; // area level only
  }
  return value;
}

function fieldPaths(value, prefix = "", acc = new Map()) {
  if (Array.isArray(value)) {
    if (!value.length) acc.set(`${prefix}[]`, "empty");
    value.slice(0, 5).forEach((v) => fieldPaths(v, `${prefix}[]`, acc));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) fieldPaths(v, prefix ? `${prefix}.${k}` : k, acc);
  } else {
    const type = value === null ? "null" : typeof value;
    const seen = acc.get(prefix);
    if (!seen || seen === "null") acc.set(prefix, type);
    else if (type !== "null" && !seen.split("|").includes(type)) acc.set(prefix, `${seen}|${type}`);
  }
  return acc;
}

const save = (path, text) => writeFileSync(path, text, { flag: "wx" }); // fails if the file exists

/* ---------- requests ---------- */
const results = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class Stop extends Error {}

async function get(name, url, { badKey = false, shapeOnly = false } = {}) {
  if (results.length >= MAX_REQUESTS) throw new Stop(`request cap of ${MAX_REQUESTS} reached`);
  const target = new URL(url);
  if (target.protocol !== "https:" || target.host !== API_HOST) throw new Stop("unexpected host");
  await wait(PAUSE_MS);
  const headers = { Accept: "application/json" };
  headers["X-ApiKey"] = badKey ? "invalid-key-for-test" : KEY;
  const started = Date.now();
  const record = { name, url: decodeURIComponent(url), status: null, ms: null };
  let body = null;
  try {
    const res = await fetch(target, { method: "GET", headers, redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) });
    record.status = res.status;
    record.contentType = res.headers.get("content-type");
    record.rateLimit = Object.fromEntries(
      [...res.headers].filter(([k]) => /ratelimit|retry-after/i.test(k)),
    );
    const text = await res.text();
    if (text.length > MAX_BODY) throw new RangeError("body too large");
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      record.note = `Non-JSON body, ${text.length} characters`;
    }
  } catch (error) {
    record.status = "NETWORK_ERROR";
    record.note = error.name;
  }
  record.ms = Date.now() - started;
  record.fields = Object.fromEntries(fieldPaths(sanitise(body)));
  results.push(record);
  save(
    join(OUT, "fixtures", `${name}.json`),
    JSON.stringify({ request: record.url, status: record.status, body: shapeOnly ? "[fields only]" : sanitise(body) }, null, 2),
  );
  console.log(`${String(record.status).padEnd(14)} ${name}`);
  if (record.status === 429) throw new Stop("Lodgify returned 429 (rate limited)");
  return { ok: record.status === 200, status: record.status, body };
}

const qs = (o) => new URLSearchParams(o).toString();
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (date, n) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai" }).format(new Date());

/** One entry per night, from the official availability periods and daily rates. */
function buildNights(availability, rates) {
  const nights = new Map();
  for (const item of rates?.calendar_items ?? []) {
    const price = item.date && item.prices?.[0];
    if (price) nights.set(item.date, { min: price.min_stay, max: price.max_stay, price: price.price_per_day, open: false });
  }
  const periods = (Array.isArray(availability) ? availability : []).flatMap((a) => a.periods ?? []);
  for (const period of periods) {
    for (let d = period.start; d <= period.end; d = addDays(d, 1)) { // end date is included
      if (nights.has(d)) nights.get(d).open = period.available > 0;
    }
  }
  return nights;
}
/** First stay of `count` nights, all open and allowed, or the first closed pair of nights. */
function findStay(nights, count, open = true) {
  for (const [arrival, first] of nights) {
    if (arrival <= today) continue;
    const stay = Array.from({ length: count }, (_, i) => nights.get(addDays(arrival, i)));
    if (stay.some((n) => !n || n.open !== open)) continue;
    if (open && (first.min > count || first.max < count)) continue;
    return [arrival, addDays(arrival, count)];
  }
  return null;
}
const centsOf = (n) => Math.round(Number(n) * 100);

const comparisons = [];

async function main() {
  mkdirSync(join(OUT, "fixtures"), { recursive: true });
  const ignore = join(BASE, ".gitignore");
  if (!existsSync(ignore)) save(ignore, "*\n"); // keeps results out of the public repository
  console.log(`Read-only probe, ${today} (Asia/Dubai)\n`);

  /* Properties, paging and errors */
  const list = await get("v2-properties", `${API}/v2/properties?${qs({ page: 1, size: 50, includeCount: true })}`);
  if (list.status === 401 || list.status === 403) {
    console.error("\nLodgify rejected the key, so the probe stopped. Check it in Lodgify's Public API settings.");
    return finish([]);
  }
  await get("v2-properties-page2-size1", `${API}/v2/properties?${qs({ page: 2, size: 1, includeCount: true })}`);
  await get("v2-properties-page1-size1", `${API}/v2/properties?${qs({ page: 1, size: 1, includeCount: true })}`);
  await get("v2-properties-page2-size2", `${API}/v2/properties?${qs({ page: 2, size: 2, includeCount: true })}`);
  await get("v2-properties-page-past-end", `${API}/v2/properties?${qs({ page: 99, size: 50 })}`);
  await get("v2-properties-size-over-max", `${API}/v2/properties?${qs({ page: 1, size: 200 })}`);
  await get("v2-properties-updated-since", `${API}/v2/properties?${qs({ updatedSince: addDays(today, -30), size: 50 })}`);
  await get("v2-deleted-properties", `${API}/v2/deletedProperties`);
  await get("error-invalid-key", `${API}/v2/properties?size=1`, { badKey: true });
  await get("error-unknown-property", `${API}/v2/properties/999999999`);

  const items = Array.isArray(list.body?.items) ? list.body.items : [];
  listed = items;
  const from = today;
  const to = addDays(today, 89);
  await get("v2-availability-all", `${API}/v2/availability?${qs({ start: from, end: to, includeDetails: false })}`);

  if (items.length > MAX_PROPERTIES) console.log(`Testing the first ${MAX_PROPERTIES} of ${items.length} properties.`);
  for (const item of items.slice(0, MAX_PROPERTIES)) {
    const id = Number(item.id);
    if (!Number.isInteger(id)) continue;
    const room = item.rooms?.[0]?.id;
    await get(`v2-property-${id}`, `${API}/v2/properties/${id}?includeInOut=false`);
    await get(`v2-property-rooms-${id}`, `${API}/v2/properties/${id}/rooms`);
    await get(`v1-property-${id}`, `${API}/v1/properties/${id}`);
    if (room) await get(`v1-property-room-${id}`, `${API}/v1/properties/${id}/rooms/${room}`);
    const availability = await get(`v2-availability-${id}`, `${API}/v2/availability/${id}?${qs({ start: from, end: to })}`);
    await get(`v2-rates-settings-${id}`, `${API}/v2/rates/settings?${qs({ houseId: id })}`);
    let rates = null;
    if (room) {
      rates = await get(
        `v2-rates-calendar-${id}`,
        `${API}/v2/rates/calendar?${qs({ HouseId: id, RoomTypeId: room, StartDate: from, EndDate: to })}`,
      );
    }

    /* Quotes: a GET that calculates a price. Nothing is reserved. */
    const nights = buildNights(availability.body, rates?.body);
    const two = findStay(nights, 2);
    const guests = "roomTypes[0].guest_breakdown.adults";
    const cases = [
      ["2n", two, { [guests]: 2 }],
      ["2n-people", two, { "roomTypes[0].People": 2 }],
      ["7n", findStay(nights, 7), { [guests]: 2 }],
      ["28n", findStay(nights, 28), { [guests]: 2 }],
      ["closed", findStay(nights, 2, false), { [guests]: 2 }],
      ["below-minimum", two && [two[0], addDays(two[0], 1)], { [guests]: 2 }],
      ["too-many-guests", two, { [guests]: 30 }],
      ["past-dates", [addDays(today, -10), addDays(today, -8)], { [guests]: 2 }],
      ["beyond-window", [addDays(today, 500), addDays(today, 503)], { [guests]: 2 }],
    ];
    for (const [label, dates, party] of cases) {
      if (!dates) {
        comparisons.push({ id, label, result: "SKIPPED: no matching dates" });
        continue;
      }
      const [arrival, departure] = dates;
      const quote = await get(
        `v2-quote-${id}-${label}`,
        `${API}/v2/quote/${id}?${qs({ arrival, departure, "roomTypes[0].Id": room ?? "", ...party })}`,
      );
      const q = Array.isArray(quote.body) ? quote.body[0] : quote.body;
      let base = 0;
      for (let d = arrival; d < departure; d = addDays(d, 1)) base += centsOf(nights.get(d)?.price ?? NaN);
      const expected = /^(2n|7n|28n)/.test(label) ? "accepted" : "refused";
      const actual = quote.ok ? "accepted" : "refused";
      comparisons.push({
        id, label, arrival, departure, status: quote.status,
        total: q?.total_including_vat ?? null, currency: q?.currency_code ?? null,
        deposit: typeof q?.security_deposit === "object" ? "object, see fixture" : (q?.security_deposit ?? null),
        nightlyRatesSum: Number.isNaN(base) ? null : base / 100,
        message: quote.ok ? null : sanitise(quote.body?.message ?? null, "message"),
        result: actual === expected ? `as expected (${actual})` : `CHECK: ${actual}, expected ${expected}`,
      });
    }
  }

  /* Lists existing subscriptions only. Creates nothing. */
  await get("webhooks-list", `${API}/webhooks/v1/list`, { shapeOnly: true });
  finish(items);
}

let listed = [];
function finish(items, stopped = "") {
  const summary = {
    generated: today,
    stoppedEarly: stopped || null,
    propertyCount: items.length,
    properties: items.map((p) => ({
      id: p.id, name: sanitise(p.name, "name"), is_active: p.is_active, currency_code: p.currency_code,
      price_unit_in_days: p.price_unit_in_days, min_price: p.min_price, original_min_price: p.original_min_price,
      hide_address: p.hide_address, updated_at: p.updated_at,
    })),
    comparisons,
    requests: results,
  };
  save(join(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  const cell = (v) => String(v ?? "").replaceAll("|", "\\|");
  const md = [
    `# Lodgify API probe, ${today}`, "",
    `Properties returned: ${items.length}. Requests: ${results.length}, all GET.${stopped ? ` Stopped early: ${stopped}.` : ""}`, "",
    "## Prices", "", "| ID | Name | Active | Currency | min_price | original_min_price | Days basis |", "|---|---|---|---|---|---|---|",
    ...summary.properties.map((p) => `| ${[p.id, p.name, p.is_active, p.currency_code, p.min_price, p.original_min_price, p.price_unit_in_days].map(cell).join(" | ")} |`), "",
    "## Quotes", "", "Compare accepted totals with the same dates on Lodgify's checkout page.", "", "| ID | Case | Dates | Total | Currency | Nightly rates sum | Deposit | Message | Result |", "|---|---|---|---|---|---|---|---|---|",
    ...comparisons.map((c) => `| ${[c.id, c.label, c.arrival ? `${c.arrival} to ${c.departure}` : "", c.total, c.currency, c.nightlyRatesSum, c.deposit, c.message ?? (c.status === 200 ? "" : c.status), c.result].map(cell).join(" | ")} |`), "",
    "## Requests", "", "| Status | ms | Name | Request |", "|---|---|---|---|",
    ...results.map((r) => `| ${[r.status, r.ms, r.name, r.url].map(cell).join(" | ")} |`), "",
  ];
  save(join(OUT, "REPORT.md"), md.join("\n"));
  const failed = results.filter((r) => r.status !== 200 && !/^error-|closed|below-minimum|too-many|past-|beyond-window|over-max|-people$/.test(r.name));
  console.log(`\n${results.length} requests. ${failed.length} unexpected non-200: ${failed.map((r) => r.name).join(", ") || "none"}`);
  console.log(`Quotes:\n${comparisons.map((c) => `  ${c.id} ${c.label}: ${c.result}`).join("\n") || "  not run"}`);
  console.log(`Saved to discovery/lodgify/${RUN} (sanitised, ignored by Git).`);
}

main().catch((error) => {
  const reason = error instanceof Stop ? error.message : `${error.name}${error.code ? ` ${error.code}` : ""}`;
  console.error(`Probe stopped: ${reason}`);
  if (error instanceof Stop) finish(listed, reason);
  process.exit(1);
});
