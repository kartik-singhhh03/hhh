# Lodgify integration

Lodgify is the source of truth for properties, prices and availability. All
Lodgify code runs on the server. The browser only ever calls this
website's own `/api/` addresses.

## How a request flows

1. `api/properties.js` and `api/properties/[id].js` (Vercel), or
   `vite.lodgifyApi.mjs` (local), start the shared handlers.
2. `propertiesHandler.mjs` adds a request ID, cache headers and safe errors.
3. `propertyService.mjs` collects the properties and caches them.
4. `client.mjs` makes the read-only calls to `https://api.lodgify.com`.
5. `normalizeProperty.mjs` builds the public model from an explicit field list.

In the browser, `src/lib/propertiesApi.js` is the only code that loads property
data. Components read it with `useProperties()` (all) or `useProperty(id)` (one).

| Address | Answer |
|---|---|
| `GET /api/properties` | `{ properties, partial, stale, fetchedAt, expiresAt, requestId }` |
| `GET /api/properties/:id` | The same, with `property`. 404 if unknown, 400 if not a number |
| `GET /api/availability?propertyId=` (optional `&startDate=&endDate=`) | `{ propertyId, maxGuests, firstArrival, lastDeparture, days, fetchedAt, expiresAt, requestId }` |
| `GET /api/quote?propertyId=&arrival=&departure=&guests=` | `{ quote, fetchedAt, requestId }`. See Quotes |
| `GET /api/search?arrival=&departure=&guests=` | `{ arrival, departure, guests, nights, results, fetchedAt, requestId }`. See Search |
| `GET /api/checkout?` with the same values as a quote | `{ checkoutUrl, quote, fetchedAt, requestId }`. See Booking |

`vercel.json` must keep `/api/` out of the page rewrite. Otherwise Vercel answers
`/api/properties/:id` with the homepage.

Lodgify calls used: `GET /v2/properties`, `GET /v2/properties/{id}/rooms`,
`GET /v2/rates/settings`, `GET /v2/availability/{id}`, `GET /v2/rates/calendar` and
`GET /v2/quote/{id}`. Never use `checkout.lodgify.com/api`: it is undocumented.

## Rules to keep

- **Price:** `min_price` is in euros even when `currency_code` is AED. Only
  `original_min_price` is AED. If anything about the currency is unclear, show no price.
- **Starting price:** it is a "from" price, never a booking total.
- **Privacy:** never copy a raw Lodgify object. Add each public field by name in
  `normalizeProperty.mjs`, and to the approved list in `tests/security.test.mjs`.
- **Rate settings** contain private promotion codes. `getStaySettings` returns only
  the check-in hour, check-out hour and currency.
- **Quotes (Phase 2):** the total is `amount_gross`. `total_including_vat` was empty
  in every live quote, and `security_deposit` was 0 although a deposit hold applied.

## Location privacy

Public responses give the general area, emirate and country only. No building or
tower name, address, unit number or coordinates may appear, including in titles,
descriptions, photo captions and the curated text.

- Areas come from the reviewed list in `lib/config/locationPolicy.mjs`. A property in
  an area that is not listed still appears, with the emirate and country only, until
  someone reviews the area and adds it.
- Known building names are listed in the same file.
- A paragraph that still names a building after rewriting is dropped.
- `removeBuildingNames` rewrites free text. It recognises names followed by a word
  such as Tower, Residence or Building. It also learns names from the private
  address, so a name used alone ("in Pacific") is caught too.
- Limit: a building whose name appears alone, and has no such word anywhere in
  Lodgify, cannot be recognised. Check the text of each new property.

## Disconnected files

Nothing in the application uses these files. Lint blocks new imports, and a test
follows every import from the real entry points to prove it. They are kept until
their removal is approved.

| File | Was used for |
|---|---|
| `lib/lodgify/fetchProperties.mjs`, `mergeProperties.mjs`, `fallbackProperties.mjs` | The first integration. Mislabels euros, invents prices, holds unit numbers |
| `lib/lodgify/staticPropertyAssets.mjs`, `legacyPropertyAdapter.mjs` | Curated facts and the old page format |
| `src/data/featuredProperties.js` | Built-in browser copy with AED 650 and 850 |
| `src/components/MarjanIslandAdvantage.jsx` | One property's photos as an area promotion |
| `src/components/LodgifyBookingBox.jsx` | A booking box fixed to property 761286 |
| `src/components/LodgifySearchBar.jsx` | Replaced by `/search`. Sent guests to another website, holidayhomehost.ae. That site was down (error 525) for at least 11 minutes on 28 December 2026, and its address stops working when the domain moves here |
| `src/lib/sanitizeHtml.js` and the `dompurify` package | HTML descriptions; they are plain text now |

`src/data/propertyRoutes.js` stays in use: it keeps two old public links working.

## Money

`lib/shared/money.mjs` is the only place that reads, checks or formats prices. The
server and the browser both use it.

- Money is whole fils everywhere (AED 136 is `13600`). Decimals exist only when an
  amount arrives from Lodgify and when it is displayed, as `AED 136.00`.
- Starting prices come from `original_min_price`, never `min_price`, which is in
  euros even when `currency_code` says AED.
- No exchange rate, discount, fee or tax rule may be written into this project.

## Quotes

`quoteService.mjs` checks the request, asks Lodgify's `GET /v2/quote/{id}`, and
`normalizeQuote.mjs` builds the public answer. Lodgify is the only authority.

| Public field | Lodgify field |
|---|---|
| `totalFils` | `amount_gross`. `total_including_vat` is empty and is not used |
| `accommodation` | `room_types[0].price_types`, type 0 |
| `discount` (negative) | type 1 |
| `cleaningFee`, `otherFees` | type 2, sorted by description |
| `touristTax`, `destinationFee`, `otherTaxes` | type 4, sorted by description |

- The breakdown is sent only when every line is understood and the lines equal
  `amount_gross` to the fils. Otherwise it is `null` and only the total is shown.
- An answer for another property, room, date, guest count or currency is refused.
- Quotes are never cached: not here, not by the CDN, not in the browser.
- Dates stay `YYYY-MM-DD` text (`lib/shared/stayDates.mjs`). Today is Dubai's date.
- The booking window is read from Lodgify. Only an arrival clearly beyond it is
  refused here; Lodgify decides the rest.
- Every guest is priced as an adult. A child price has not been verified.
- Not read at all: `scheduled_damage_protection`, `security_deposit`,
  `scheduled_payments`, and the cancellation, deposit and agreement texts. They wait
  for the owner's approval.

## Booking

`StayQuote.jsx` is the whole journey of one property: calendar, guests, price and
checkout. `PropertyDetails.jsx` gives it a `key` with the property ID, so a new
property always starts empty. There is no shared booking state and no default property.

**Calendar.** `normalizeAvailability.mjs` reads `periods` from
`GET /v2/availability/{id}`: `start`, `end` (both are nights), `available` (1 or 0) and
`closed_period`. A night is free only if `available` is above 0 and `closed_period` is
null. A night that is not mentioned is unavailable. An unreadable answer is an error.

`isAvailable` and `isCheckInAvailable` are not in that answer. They belong to
`checkout.lodgify.com/api/…/calendar`, which Lodgify's own widget uses. It is
undocumented, so it must not be used here. There, booked nights do say
`isCheckInAvailable: true`, so that flag alone never means free.

`checkIn` is worked out instead: the night is free and some valid stay can start on it.
Compared with the widget's flags on 28 December 2026: availability matched on all 270
nights and check-in on 268. The other two were the last night of the window, where we
are stricter. `WIDGET_FLAGS` in the test fixtures keeps this comparison.

`in_out` in `GET /v1/properties/{id}` lists check-in dates, booked ones included. It is
not a source of availability. No property has a check-in restriction today. If one
appears, `smoke-live.mjs` reports it.

**Stay rules.** `lib/shared/stayRules.mjs` decides whether a stay fits. Minimum and
maximum stay come from `GET /v2/rates/calendar`. The strictest minimum of all nights
counts, as Lodgify's own refusals showed. If that call fails, no rule is made up.

**Checkout.** `GET /api/checkout` loads a new calendar, checks the stay, asks for a new
quote, and only then builds the link with `lib/shared/checkoutUrl.mjs`. Host, website
and format are fixed there. The browser compares the link with its own before it leaves.
Lodgify takes the booking and the payment, and checks the dates again itself.

**Rate limits.** `RATE_LIMITS` in `system.mjs`, per visitor address and per minute. They
are counted in the memory of one server instance, so they are not a guaranteed limit
across Vercel. Add a Vercel firewall rule for `/api/` for that.

## Search

`SearchForm.jsx` (homepage and `/search`) and `src/pages/Search.jsx`. The whole search is in
the address (`area`, `arrival`, `departure`, `guests`, `sort`), so it can be reloaded and
shared. Areas and the largest number of guests come from the homes that Lodgify lists.

`searchService.mjs` answers for every home, with the calendar and the fresh quote that the
page of the home uses too:

| `status` | Meaning |
|---|---|
| `available` | The calendar allows the stay and Lodgify priced it now. Comes with `totalFils` and `currency` |
| `unavailable` | A clear no, with a `reason.code` from the table under Errors |
| `unknown` | The calendar or the price could not be read. Never shown as free |

If no home could be checked, the answer is an error. Without dates the page lists homes with
their starting prices and says nothing about availability. A result links to the home's page
with the same dates. There the price is asked for again, and checkout checks everything once
more. The calendar behind a search may be 60 seconds old.

## Guest pages

`/guest-faq`, `/booking-terms`, `/security-deposit`, `/explore-rak` and
`/special-offers`. Their text is in `src/content/`. Facts about homes come from
`useProperties()` and are never typed in.

`tests/guest.test.jsx` refuses amounts, percentages, refund promises, reply times,
contact details and journey times on these pages. When the owner approves a policy,
change the text and the matching test together.

Phone numbers come from `src/config/business.js`. The enquiry
forms are described in `ENQUIRIES.md`.

## Photos

All photos come from Lodgify, in Lodgify's order. `src/config/photoPreferences.js` holds
the only exceptions, by Lodgify photo ID: the photo to show first, those to show last,
and those that must not be shown because the building's name is readable. The API still
returns hidden photos, so remove them in Lodgify as well.

`src/components/Photo.jsx` asks Lodgify's image server for a size that fits the screen
(`?w=`). Without that, some photos are up to 6000 pixels wide.

## Property pages: where each text comes from

| Kind | Where | Changed by |
|---|---|---|
| Facts, prices, amenities, times, photos, rules | Lodgify, through `/api/properties` | the owner, in Lodgify |
| Short titles, introductions, room texts | `src/content/propertyContent.js`, by property ID | a code change, after review |
| Unapproved claims and fees | held back by `src/content/approvalGate.js`, listed in `docs/PENDING_PROPERTY_CONTENT.md` | the client's written approval |
| General guidance for guests | `src/content/guestFaq.js`, `src/content/legalPages.js` | a code change, after review |

`src/lib/presentProperty.js` joins these once, where the data arrives. A short title applies only while the Lodgify name is the one it was written for. A new home needs no code: it uses Lodgify's own text, after the approval gate.

## Caching

| Data | Lifetime |
|---|---|
| Property list and starting prices | 5 minutes |
| Photos, amenities, capacity, check-in times | 15 minutes |
| Names and descriptions | 5 minutes, because they arrive with the property list |
| Availability | 60 seconds. Checkout always loads a new calendar |
| Quotes (Phase 2) | Never cached |

Limits:

- The cache is in the memory of one server instance. Vercel can run several
  instances and stop any of them, so it is not shared or permanent.
- Vercel's CDN also keeps the response, but only for the time the data has left.
  A price is therefore at most 5 minutes old in total.
- If Lodgify is down, the last good facts and photos may be served for up to 24
  hours, marked `stale`, with every price removed. With nothing saved, the API
  returns an error. A rejected key always returns an error.
- An open page refreshes when its data expires. If that fails, its prices go.
- If some details fail to load, the CDN keeps that partial answer for 30 seconds.

## Errors

| Code | Status | Meaning |
|---|---|---|
| `LODGIFY_CONFIGURATION_ERROR` | 503 | Key missing or malformed |
| `LODGIFY_AUTH_ERROR` | 502 | Lodgify refused the key (401 or 403) |
| `LODGIFY_TIMEOUT` | 504 | No answer in 6 seconds, twice |
| `LODGIFY_UNAVAILABLE` | 503 | Network failure, 429, 5xx or a redirect |
| `LODGIFY_INVALID_DATA` | 502 | Unexpected answer |
| `INVALID_PROPERTY_DATA` | 502 | No usable property record |
| `INVALID_PROPERTY_ID` | 400 | The address does not hold a property number |
| `PROPERTY_NOT_FOUND` | 404 | Not an active Lodgify property |
| `INVALID_STAY_DATES`, `ARRIVAL_IN_PAST`, `INVALID_GUEST_COUNT` | 400 | The quote request is wrong |
| `TOO_MANY_GUESTS`, `OUTSIDE_BOOKING_WINDOW`, `DATES_UNAVAILABLE`, `MINIMUM_STAY_NOT_MET`, `QUOTE_REFUSED` | 422 | The stay cannot be priced. The minimum stay adds `details.minimumNights` |
| `CHECK_IN_NOT_ALLOWED`, `MAXIMUM_STAY_EXCEEDED` | 422 | The stay does not fit the calendar. The maximum adds `details.maximumNights` |
| `INVALID_DATE_RANGE` | 400 | The calendar request is wrong |
| `RATE_LIMITED` | 429 | Too many calls. `Retry-After` says how long to wait |
| `INVALID_AVAILABILITY_DATA` | 502 | Lodgify's calendar cannot be read |
| `INVALID_QUOTE_DATA`, `UNSUPPORTED_CURRENCY` | 502 | Lodgify's quote is incomplete or not in AED |

Use the `requestId` in the response to find the matching server log lines.

## Commands

```bash
npm install      # needed once, for the new test tools
npm test         # mocked, never calls Lodgify
npm run lint     # needs Node 20.19 or newer
npm run build
node scripts/smoke-live.mjs   # live, read-only: runs the app with your real key
```

`LODGIFY_API_KEY` is the only variable needed. It must never start with `VITE_`.
