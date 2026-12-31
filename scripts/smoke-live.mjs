#!/usr/bin/env node
/**
 * Live smoke test. READ-ONLY.
 *
 *   node scripts/smoke-live.mjs
 *
 * Starts the real app on this computer, calls GET /api/properties,
 * GET /api/properties/:id, GET /api/availability, GET /api/quote,
 * GET /api/search and GET /api/checkout over HTTP, and checks the answers against what Lodgify
 * returns at the same moment. It books, reserves and charges nothing, sends no
 * message, and never opens the checkout link: it only compares the text. The key is read from .env.local or the environment, sent only to api.lodgify.com, and
 * never printed or saved. Private Lodgify values stay in memory and are used
 * only to prove that none of them reached the public answer.
 *
 * Saves the public answer and the results to discovery/smoke/ (ignored by Git).
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, loadEnv } from "vite";
import { formatAed, sumFils } from "../lib/shared/money.mjs";
import { addDays, todayInDubai } from "../lib/shared/stayDates.mjs";
import { indexDays, listDepartures } from "../lib/shared/stayRules.mjs";
import { createPropertyHandlers } from "../lib/lodgify/propertiesHandler.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(ROOT);
const KEY = (loadEnv("development", ROOT, "").LODGIFY_API_KEY || process.env.LODGIFY_API_KEY || "").trim();
if (!KEY) {
  console.error("LODGIFY_API_KEY is not set, so no live test was run.\nAdd this line to .env.local in the project folder, then run the command again:\n\nLODGIFY_API_KEY=your-key-from-Lodgify");
  process.exit(1);
}

/** Known values, checked in Lodgify on 28 December 2026, starting prices on 31 December. Change them if the owner edits Lodgify. */
const EXPECTED = {
  848600: { roomTypeId: 915765, aed: 135, bedrooms: 1, bathrooms: 1, beds: 1, maxGuests: 2, sqft: 490, photos: 10, area: "Hayat Island, Mina Al Arab" },
  761286: { roomTypeId: 828417, aed: 209, bedrooms: 1, bathrooms: 1, beds: 2, maxGuests: 3, sqft: 807, photos: 16, area: "Hayat Island, Mina Al Arab" },
  796112: { roomTypeId: 863264, aed: 429, bedrooms: 2, bathrooms: 3, beds: 3, maxGuests: 5, sqft: 1084, photos: 18, area: "Marjan Island" },
};

const checks = [];
const check = (name, pass, note = "") => {
  checks.push({ name, pass: Boolean(pass), note });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${note ? `  (${note})` : ""}`);
};

async function read(path) {
  const res = await fetch(`https://api.lodgify.com${path}`, {
    headers: { "X-ApiKey": KEY, Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Lodgify answered ${res.status}`);
  return res.json();
}

/** Private values, read directly from Lodgify and never printed or saved. */
async function loadPrivateValues() {
  const items = (await read("/v2/properties?page=1&size=50&includeCount=true")).items;
  const codes = [];
  for (const { id } of items) {
    const settings = await read(`/v2/rates/settings?houseId=${id}`);
    for (const promotion of settings.promotions ?? []) codes.push(...(promotion.codes ?? []).map((c) => c.code));
  }
  const flat = (value) => (value && typeof value === "object" ? Object.values(value).flatMap(flat) : [value]);
  return {
    items,
    secrets: {
      "internal names": items.map((i) => i.internal_name),
      "exact addresses": items.map((i) => i.address),
      "exact coordinates": items.flatMap((i) => [i.latitude, i.longitude]).filter(Boolean).map((n) => String(n).slice(0, 7)),
      "promotion codes": codes,
      "owner contact details": items.flatMap((i) => flat(i.contact)).filter((v) => typeof v === "string" && /@|\d{7}/.test(v)),
      "euro prices": items.flatMap((i) => [i.min_price, i.max_price]).filter((n) => n && !Number.isInteger(n)).map((n) => Number(n).toFixed(2)),
      "Lodgify key": [KEY],
    },
  };
}

const server = await createServer({ root: ROOT, logLevel: "silent", server: { port: 0, host: "127.0.0.1" } });
let exitCode = 1;
try {
  await server.listen();
  const { port } = server.httpServer.address();
  const origin = `http://127.0.0.1:${port}`;
  const call = async (path) => {
    const response = await fetch(`${origin}${path}`, { signal: AbortSignal.timeout(60_000) });
    const text = await response.text();
    return { response, text, body: JSON.parse(text) };
  };
  console.log("App running locally. Calling its property, calendar, quote and checkout API with live data...\n");

  const { response, text, body } = await call("/api/properties");
  check("running app answers 200 from Lodgify", response.status === 200 && Array.isArray(body.properties), `status ${response.status}${body.error ? ` ${body.error.code}` : ""}`);
  if (response.status !== 200) throw new Error("The live request failed, so nothing else can be checked");
  check("every detail call succeeded, and the data is current", body.partial === false && body.stale === false);

  const properties = body.properties;
  const { items, secrets } = await loadPrivateValues();

  const activeIds = items.filter((i) => i.is_active === true).map((i) => i.id).sort((a, b) => a - b);
  check("returns exactly Lodgify's active properties", JSON.stringify(properties.map((p) => p.id)) === JSON.stringify(activeIds), activeIds.join(", "));

  let detailText = "";
  for (const [id, want] of Object.entries(EXPECTED)) {
    const model = properties.find((p) => p.id === Number(id));
    const raw = items.find((i) => i.id === Number(id));
    if (!model || !raw) {
      check(`${id} is present`, false);
      continue;
    }
    check(`${id} room ID`, model.roomTypeId === want.roomTypeId, String(model.roomTypeId));
    check(`${id} starting price in fils`, model.startingPrice?.amountFils === want.aed * 100 && model.startingPrice.currency === "AED", `${model.startingPrice?.amountFils} = AED ${want.aed}`);
    check(`${id} price equals Lodgify's AED field now`, raw.currency_code === "AED" && raw.original_min_price * 100 === model.startingPrice?.amountFils);
    check(`${id} bedrooms, bathrooms, beds, guests`, ["bedrooms", "bathrooms", "beds", "maxGuests"].every((k) => model[k] === want[k]), `${model.bedrooms}, ${model.bathrooms}, ${model.beds}, ${model.maxGuests}`);
    check(`${id} floor area`, model.floorArea?.sqft === want.sqft, `${model.floorArea?.sqft} sq ft`);
    check(`${id} area`, model.city === want.area, model.city ?? "none");
    check(`${id} photos are https links`, model.photos.length === want.photos && model.photos.every((p) => p.url.startsWith("https://")), `${model.photos.length} photos`);
    const detail = await call(`/api/properties/${id}`);
    detailText += detail.text;
    check(`${id} has its own address with the same data`, detail.response.status === 200 && JSON.stringify(detail.body.property) === JSON.stringify(model));
  }
  const unknown = await call("/api/properties/999999999");
  check("an unknown property gives 404 and no property", unknown.response.status === 404 && !unknown.body.property);

  // Live quotes, each compared with Lodgify's own answer for the same stay.
  let quoteText = "";
  const availabilityFields = {};
  const quotes = [];
  const stayQuery = (stay) => new URLSearchParams(stay);
  for (const [id, want] of Object.entries(EXPECTED)) {
    // The calendar, compared with Lodgify's own answer for the same nights.
    const calendar = await call(`/api/availability?propertyId=${id}`);
    quoteText += calendar.text;
    const days = calendar.body.days ?? [];
    check(`${id} has its own live calendar`, calendar.response.status === 200 && calendar.body.propertyId === Number(id) && days.length > 0, `${days.length} nights, ${days.filter((d) => d.available).length} free`);
    if (!days.length) continue;
    const range = new URLSearchParams({ start: days[0].date, end: days.at(-1).date });
    const answer = await read(`/v2/availability/${id}?${range}`);
    const names = [...new Set(answer.flatMap((e) => [...Object.keys(e), ...(e.periods ?? []).flatMap((p) => Object.keys(p).map((k) => `periods.${k}`))]))].sort();
    availabilityFields[id] = names;
    check(`${id} official availability has the expected fields`, ["periods.available", "periods.closed_period", "periods.end", "periods.start"].every((n) => names.includes(n)), names.join(", "));
    const flags = /"(?:isAvailable|isCheckInAvailable)"/i.test(JSON.stringify(answer));
    console.log(`NOTE  ${id} isAvailable / isCheckInAvailable in the official answer: ${flags ? "PRESENT, please report this" : "not present"}`);
    const own = answer.find((e) => e.property_id === Number(id) && e.room_type_id === want.roomTypeId);
    const isFree = (date) => own.periods.some((p) => p.start <= date && date <= p.end && p.available > 0 && p.closed_period === null);
    check(`${id} every night matches Lodgify`, days.every((d) => d.available === isFree(d.date)));

    // Check-in restrictions would show here. These dates never prove that a night is free.
    const allowed = (await read(`/v1/properties/${id}`)).in_out?.check_in?.map((d) => String(d.date).slice(0, 10));
    if (allowed?.length) {
      const extra = days.filter((d) => d.checkIn && !allowed.includes(d.date)).map((d) => d.date);
      check(`${id} offers no arrival that Lodgify's check-in list leaves out`, extra.length === 0, extra.slice(0, 5).join(", ") || `${allowed.length} dates listed`);
    }

    // Stays come from this calendar. No date is assumed to be free.
    const byDate = indexDays(days);
    const guests = want.maxGuests;
    const stays = days.filter((d) => d.checkIn).map((d) => ({ propertyId: Number(id), arrival: d.date, departure: listDepartures(calendar.body, byDate, d.date)[0], guests }));
    const stay = stays[0];
    if (!stay) {
      check(`${id} has a stay to test`, false, "no free stay in the whole window");
      continue;
    }
    const priced = await call(`/api/quote?${stayQuery(stay)}`);
    quoteText += priced.text;
    if (priced.response.status !== 200) {
      check(`${id} gives a live quote`, false, `${stay.arrival} to ${stay.departure}: ${priced.body.error?.code}`);
      continue;
    }

    // The next guest may arrive on the departure date.
    const turnover = stays.find((s) => byDate.get(s.departure)?.available === false);
    if (turnover) {
      const answer = await call(`/api/quote?${stayQuery(turnover)}`);
      quoteText += answer.text;
      check(`${id} Lodgify accepts leaving on a taken date`, answer.response.status === 200, `${turnover.arrival} to ${turnover.departure}${answer.body.error ? ` ${answer.body.error.code}` : ""}`);
    } else console.log(`NOTE  ${id} has no such turnover date now, so that rule was not tested`);

    // The calendar ends every stay inside the window. Lodgify may allow more.
    const lastNight = days.at(-1);
    if (lastNight.available && days.at(-2).available) {
      const late = await call(`/api/quote?${stayQuery({ ...stay, arrival: lastNight.date, departure: addDays(lastNight.date, lastNight.minNights ?? 2) })}`);
      console.log(`NOTE  ${id} leaving after the ${days.length}-night window: Lodgify ${late.response.status === 200 ? "accepts it, so the calendar could show more" : `refuses it (${late.body.error?.code})`}`);
    }

    const handoff = await call(`/api/checkout?${stayQuery(stay)}`);
    quoteText += handoff.text.replace(/"checkoutUrl":"[^"]*",/, "");
    const link = `https://checkout.lodgify.com/en/holiday-home-host/${id}/reservation?currency=AED&arrival=${stay.arrival}&departure=${stay.departure}&adults=${guests}`;
    check(`${id} checkout link is for this property and stay`, handoff.body.checkoutUrl === link, handoff.body.checkoutUrl ?? handoff.body.error?.code);
    check(`${id} checkout has a fresh, equal quote`, handoff.body.quote?.totalFils === priced.body.quote.totalFils && handoff.response.headers.get("cache-control") === "no-store");
    const taken = days.find((d) => !d.available);
    if (taken) {
      const refused = await call(`/api/checkout?${stayQuery({ ...stay, arrival: taken.date, departure: addDays(taken.date, 2) })}`);
      check(`${id} a taken date gets no checkout link`, ["DATES_UNAVAILABLE", "OUTSIDE_BOOKING_WINDOW"].includes(refused.body.error?.code) && !refused.body.checkoutUrl, taken.date);
    } else console.log(`NOTE  ${id} has no taken date now, so that refusal was not tested`);
    const restricted = days.find((d) => d.available && !d.checkIn);
    if (restricted) {
      const refused = await call(`/api/checkout?${stayQuery({ ...stay, arrival: restricted.date, departure: addDays(restricted.date, 1) })}`);
      check(`${id} a free night without check-in gets no link`, refused.response.status === 422 && !refused.body.checkoutUrl, `${restricted.date} ${refused.body.error?.code}`);
    } else console.log(`NOTE  ${id} has no free night without check-in now, so that refusal was not tested`);

    const { quote } = priced.body;
    quotes.push(quote);
    const direct = new URLSearchParams({
      arrival: stay.arrival, departure: stay.departure, "roomTypes[0].Id": want.roomTypeId, "roomTypes[0].guest_breakdown.adults": guests,
    });
    const [source] = await read(`/v2/quote/${id}?${direct}`);
    const fils = (amount) => Math.round(amount * 100);
    const subtotal = (type) => fils(source.room_types[0].price_types.find((g) => g.type === type)?.subtotal ?? 0);
    const line = (...types) => sumFils((quote.breakdown ?? []).filter((l) => types.includes(l.type)).map((l) => l.amountFils));
    check(`${id} total equals Lodgify's amount_gross`, source.currency_code === "AED" && quote.totalFils === fils(source.amount_gross), `${stay.arrival} to ${stay.departure}, ${guests} guests, ${formatAed(quote.totalFils)}`);
    check(`${id} breakdown adds up to the total`, quote.breakdown && sumFils(quote.breakdown.map((l) => l.amountFils)) === quote.totalFils);
    check(`${id} each part equals Lodgify's`, line("accommodation") === subtotal(0) && line("discount") === subtotal(1) && line("cleaningFee", "otherFees") === subtotal(2) && line("touristTax", "destinationFee", "otherTaxes") === subtotal(4));
    const found = await call(`/api/search?${new URLSearchParams({ arrival: stay.arrival, departure: stay.departure, guests })}`);
    const mine = found.body.results?.find((result) => result.propertyId === Number(id));
    check(`${id} search finds this home with the same total`, mine?.status === "available" && mine.totalFils === quote.totalFils, mine?.status ?? found.body.error?.code);
    check(`${id} quote may not be stored`, priced.response.headers.get("cache-control") === "no-store");
    const crowd = await call(`/api/quote?${new URLSearchParams({ propertyId: id, arrival: stay.arrival, departure: stay.departure, guests: want.maxGuests + 1 })}`);
    check(`${id} refuses one guest too many`, crowd.body.error?.code === "TOO_MANY_GUESTS" && !crowd.body.quote);
  }
  check("no deposit, payment or cancellation details in quotes", !/deposit|protection|authori[sz]ation|payment|refund|cancel|agreement|promotion/i.test(quoteText));
  const past = await call(`/api/quote?propertyId=848600&arrival=${addDays(todayInDubai(), -2)}&departure=${addDays(todayInDubai(), 1)}&guests=1`);
  for (const [name, query, code] of [
    ["an unknown property", "propertyId=999999999", "PROPERTY_NOT_FOUND"], ["no property", "", "INVALID_PROPERTY_ID"],
    ["an impossible date", "propertyId=848600&startDate=2027-02-30&endDate=2027-03-01", "INVALID_DATE_RANGE"],
  ]) {
    const { body: answer } = await call(`/api/availability?${query}`);
    check(`${name} gives an error and no calendar`, answer.error?.code === code && !answer.days, answer.error?.code);
  }
  check("a past arrival gives an error and no price", past.response.status === 400 && past.body.error.code === "ARRIVAL_IN_PAST");

  const visible = text + detailText + quoteText;
  for (const [name, values] of Object.entries(secrets)) {
    const usable = values.filter((v) => typeof v === "string" && v.trim().length >= 4);
    const leaked = usable.filter((v) => visible.toLowerCase().includes(v.trim().toLowerCase())).length;
    check(`no ${name} returned`, leaked === 0, `${usable.length} compared`);
  }
  check("no building or tower names", !/pacific|bay residen|\btower/i.test(visible));
  check("no unit numbers", !/\b(?:flat|unit|apt)\.?\s*#?\d|\bT\d-/i.test(visible));
  check("no raw Lodgify fields", !/"(?:internal_name|min_price|original_min_price|latitude|longitude|address_line|zip|contact|promotions|agreement_text|hide_address)"/.test(visible));

  // Real failure: the same handler with a key that Lodgify rejects.
  const failed = { headers: {}, setHeader() {}, end(value) { this.body = value; } };
  await createPropertyHandlers({ getApiKey: () => "invalid-key-for-smoke-test" }).list({ method: "GET" }, failed);
  check("a rejected key gives an error and no prices", failed.statusCode === 502 && !/AED|startingPrice|"properties"/.test(failed.body), `status ${failed.statusCode} ${JSON.parse(failed.body).error.code}`);

  const failures = checks.filter((c) => !c.pass).length;
  const base = join(ROOT, "discovery");
  const out = join(base, "smoke");
  mkdirSync(out, { recursive: true });
  if (!existsSync(join(base, ".gitignore"))) writeFileSync(join(base, ".gitignore"), "*\n", { flag: "wx" });
  const file = `${new Date().toISOString().replace(/[:.TZ]/g, "-")}live.json`;
  if (checks.filter((c) => /^no /.test(c.name)).every((c) => c.pass)) {
    writeFileSync(join(out, file), JSON.stringify({ live: true, checkedAt: new Date().toISOString(), checks, availabilityFields, apiResponse: body, quotes }, null, 2), { flag: "wx" });
    console.log(`\nSaved to discovery/smoke/${file} (ignored by Git)`);
  } else {
    console.log("\nA privacy check failed, so the response was not saved.");
  }
  console.log(`${checks.length - failures} of ${checks.length} checks passed.`);
  exitCode = failures ? 1 : 0;
} catch (error) {
  // Messages here are our own or generic; the key is removed in any case.
  console.error(`\nLive test stopped: ${String(error.message).split(KEY).join("[key]")}`);
} finally {
  await server.close();
}
process.exit(exitCode);
