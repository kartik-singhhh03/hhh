# Client requirements

State of 31 December 2026.

**Source.** The project holds no separate brief written by the client. The client's own words
appear as quoted feedback in the first audit brief. This list covers that feedback, the
platform brief, the briefs of Phases 1 to 10, the final implementation brief, and the briefs of
31 December 2026 for the complete journeys and the enquiry form. If the
client sent another document, compare it with this list.

**Status.** COMPLETE: built and checked as the evidence says. PARTIAL: a part is missing.
NOT IMPLEMENTED: not built. BLOCKED: finished as far as possible, waits for the client or an
account. UNVERIFIED: built, but the decisive check has not been possible.

**Evidence.** "Tests" are automated and use saved Lodgify answers. "Browser" is a real Chrome
with a stand-in for Lodgify. "Live" is `scripts/smoke-live.mjs` against the real account: last
passed on 28 December 2026 with 86 of 86 checks, **before** the search and the content of
Phases 5 to 10 were added. It must be repeated.

## A. Client feedback, point by point

| # | Requirement | Implementation | Where | Status | Evidence | Remaining |
|---|---|---|---|---|---|---|
| A1 | All active Lodgify homes appear, not only two; new ones by themselves | Paged catalogue from Lodgify, no fixed list | `lib/lodgify/propertyService.mjs`, `/api/properties` | COMPLETE | Live (3 homes); tests with new and removed homes | – |
| A2 | Correct locations, several areas | Area, emirate and country from a reviewed list | `lib/config/locationPolicy.mjs` | COMPLETE | Live; tests | Review the area of each new home |
| A3 | Chosen dates are checked in Lodgify; a clear message when taken | Live calendar per home, rules for minimum stay and check-in, second check before checkout | `AvailabilityCalendar.jsx`, `availabilityService.mjs` | COMPLETE | Live; all 90 nights of each home compared with Lodgify's own calendar | – |
| A4 | Correct prices in AED, no wrong conversion | `original_min_price` only. AED 135, 209 and 429 on 31 December 2026 | `lib/shared/money.mjs`, `normalizeProperty.mjs` | COMPLETE | Live; tests | – |
| A5 | Each home has its own booking link | Link built from the home's own ID, checked by server and browser | `lib/shared/checkoutUrl.mjs` | COMPLETE | Live; tests; browser for all three | – |
| A6 | One set of contact details everywhere | Two phones, WhatsApp and four addresses from one source | `src/config/business.js` | COMPLETE | Confirmed by the client; tests on all pages | – |
| A7 | WhatsApp link opens WhatsApp | `https://wa.me/971585018581` in the button and all links | `WhatsAppButton.jsx`, `src/lib/whatsapp.js` | COMPLETE | Confirmed by the client; tests; browser | Open it once on a phone |
| A8 | Privacy policy and terms are not empty | Page structure ready, unpublished, no dead links | `src/content/legalPages.js` | BLOCKED | Tests | Approved texts |
| A9 | Licence information | Registration, authority and licence number in the footer of every page | `Footer.jsx` | COMPLETE | Confirmed by the client; tests on all pages | Permits of single homes, if there are any |
| A10 | No Dubai or DTCM wording | Removed; Ras Al Khaimah wording | Owner pages, calculator | COMPLETE | Tests search every page | – |
| A11 | Not "exclusively on Hayat Island" | Reworded | `/about` | COMPLETE | Tests | – |
| A12 | Commission 20% or 15% | No percentage published. One neutral notice | `ownerContent.js`, `BUSINESS_CLAIMS.md` | BLOCKED | Tests refuse both figures | Client decides |
| A13 | Demo founder and invented testimonials removed | Removed. "Daria, Founder" only | `/about` | COMPLETE | Tests | Portrait and biography, if wanted |
| A14 | Basics work before the final design | Done in that order | – | COMPLETE | – | – |

## B. Search and booking

| # | Requirement | Implementation | Where | Status | Evidence | Remaining |
|---|---|---|---|---|---|---|
| B1 | Search on the homepage by area, dates and guests, on this website | Search form above the homes and at `/search` | `SearchForm.jsx`, `Search.jsx` | COMPLETE | Tests; browser | – |
| B2 | Results use real availability and fresh prices; taken homes are excluded or labelled | Server asks for each home. Others are listed separately with the reason | `searchService.mjs`, `/api/search` | UNVERIFIED | Tests with saved real calendars; browser | Live check with `smoke-live.mjs` |
| B3 | Search can be refreshed, shared and changed | Everything is in the address | `src/lib/staySearch.js` | COMPLETE | Tests; browser | – |
| B4 | Sorting, filters, empty, loading and error states | Sort by price or space; area and guest filters; all states | `Search.jsx` | COMPLETE | Tests; browser | – |
| B5 | Areas and guest numbers from Lodgify, not fixed | Read from the homes | `listAreas` | COMPLETE | Tests | – |
| B6 | Dates and guests continue to the home | Passed in the address and checked again | `PropertyDetails.jsx`, `StayQuote.jsx` | COMPLETE | Tests; browser | – |
| B7 | Fresh quote before checkout, and a new check at the handover | Calendar, quote, then the link. A changed price is shown first | `bookingHandlers.mjs` | COMPLETE | Live; tests | – |
| B8 | Cleaning fee, tax, discount and total are shown and add up | Lodgify's lines, only when they equal the total | `QuoteBreakdown.jsx`, `normalizeQuote.mjs` | COMPLETE | Live, equal to the fils | – |
| B9 | Minimum and maximum stay, blocked dates, guest limit | One set of rules for server and browser | `lib/shared/stayRules.mjs` | COMPLETE | Live; tests | – |
| B10 | Never claim a booking before Lodgify confirms it | Wording at quote, checkout and FAQ | `StayQuote.jsx`, `guestFaq.js` | COMPLETE | Tests | – |
| B11 | Lodgify failure never looks like a free date or an old price | Errors, or facts without prices | `propertyService.mjs`, `searchService.mjs` | COMPLETE | Tests; browser | – |
| B12 | Dates never shift with the time zone; today is Dubai's date | Dates stay text | `lib/shared/stayDates.mjs` | COMPLETE | Tests | – |
| B13 | Different price for children | Every guest is priced as an adult, and the page says so | `quoteService.mjs` | BLOCKED | – | Client explains the rule for children |
| B14 | Payment by a real guest on Lodgify's page | Lodgify's own page, not part of this website | – | UNVERIFIED | The links were compared, no booking was made | Client makes one own test booking |

## C. The three homes

Studio 848600 / room 915765 / from AED 135 (136 until 28 December 2026). 1 bedroom 761286 / 828417 / AED 209.
2 bedrooms 796112 / 863264 / AED 429. The numbers are never written into the website's code
as prices.

| # | Requirement | Implementation | Where | Status | Evidence | Remaining |
|---|---|---|---|---|---|---|
| C1 | Capacity, bedrooms, beds, bathrooms, size, amenities, check-in and check-out from Lodgify | Yes, a missing fact is left out | `PropertyDetails.jsx` | COMPLETE | Live; tests | – |
| C2 | Description | Lodgify text plus short own titles and room texts | `src/content/propertyContent.js` | PARTIAL | Tests | Client reads the texts |
| C3 | Unapproved sentences and fees stay hidden | Filter by claim | `approvalGate.js` | BLOCKED | Tests | `PENDING_PROPERTY_CONTENT.md` |
| C4 | Photos from Lodgify, gallery, none with a private sign | Live photos; three hidden by ID | `photoPreferences.js`, `Lightbox.jsx` | COMPLETE | Tests; browser | Better removed in Lodgify too |
| C5 | No building, unit, address or coordinates | Only listed fields leave the server | `normalizeProperty.mjs` | COMPLETE | Live comparison with the private values; tests | – |
| C6 | One home never shows another home's data | Everything is bound to the ID | `StayQuote.jsx` | COMPLETE | Tests; browser | – |
| C7 | House rules, location, host, questions, related pages | Sections on each page | `PropertyDetails.jsx` | COMPLETE | Tests; browser | – |

## D. Pages for guests

| # | Requirement | Where | Status | Evidence | Remaining |
|---|---|---|---|---|---|
| D1 | Homepage, calm coastal style, brand colours, clear ways for guests and owners | `/`, colours in `src/styles.css` | COMPLETE | Browser; tests of the palette and its contrast | – |
| D2 | Guest FAQ, six groups | `/guest-faq` | COMPLETE | Tests | Answers that wait for policies point to the checkout |
| D3 | How to book, five steps | `/#how-to-book`, `/guest-faq` | COMPLETE | Tests | – |
| D4 | Booking terms | `/booking-terms` | BLOCKED | Tests: no invented term | Approved terms |
| D5 | Cancellation and refund policy | `/cancellation-policy` | BLOCKED | Tests: unpublished, not linked | Approved policy |
| D6 | Security deposit | `/security-deposit` | BLOCKED | Tests: no amount | Approved policy |
| D7 | Information before arrival | `/guest-faq` | COMPLETE | Tests | – |
| D8 | Explore Ras Al Khaimah: editorial page with real photos, categories, official links, no invented times or prices | `/explore-rak`, `IMAGE_SOURCES.md` | COMPLETE | Tests; browser at nine widths | Four places have no licensed photo and are shown as text |
| D9 | Special offers and monthly stays, no fixed discount, no private code | `/special-offers` | COMPLETE | Tests | – |
| D10 | Photo gallery | `/gallery` | COMPLETE | Tests; browser | – |

## E. Pages for owners and partners

| # | Requirement | Where | Status | Evidence | Remaining |
|---|---|---|---|---|---|
| E1 | For property owners, journey in six steps | `/property-owners`, `/how-it-works` | COMPLETE | Tests | – |
| E2 | Services: management, performance, reporting, conversion | `/services` | COMPLETE | Tests | – |
| E3 | Post-handover services, also for investors abroad | `/post-handover-services` | COMPLETE | Tests | – |
| E4 | Commission page without a figure, with every kind of cost | `/commission` | BLOCKED | Tests | A12 |
| E5 | Calculator: revenue − management fee − costs = result, own figures only, wrong figures explained, not a promise | `/roi-calculator`, `src/lib/estimate.js` | COMPLETE | Tests of the formula and its limits | – |
| E6 | About us, exact legal name, no invented history | `/about` | COMPLETE | Tests | Founder details, if wanted |
| E7 | Partnerships, agreements, real estate agencies, no invented partner | `/partnerships`, `/partnership-agreements`, `/real-estate-agencies` | COMPLETE | Tests | – |
| E8 | No unsupported claims, ratings or guarantees | All pages | COMPLETE | Tests search every page | `BUSINESS_CLAIMS.md` |

## F. Navigation and enquiries

| # | Requirement | Implementation | Where | Status | Evidence | Remaining |
|---|---|---|---|---|---|---|
| F1 | Home, Our Properties, For Owners (Commission, Services, How It Works, ROI Calculator), About Us, Explore RAK, Contact, Book Your Stay | Exactly this order. The owner menu also holds its overview and Post-Handover Services. The guest pages moved into "Our Properties" | `Navbar.jsx` | COMPLETE | Tests; browser | – |
| F2 | Every link and button leads somewhere | No dead links or empty pages | All pages | COMPLETE | Tests follow all internal links | – |
| F3 | Enquiries: general, guest, existing reservation, offers, owner, services, post-handover, partner | One form in three versions, choices filled in by the link | `EnquiryForm.jsx`, `lib/shared/enquiry.mjs` | COMPLETE | Tests; browser | – |
| F4 | Real delivery through Resend, to the company and the visitor | Server code finished | `lib/enquiry/` | BLOCKED | Tests and browser with a stand-in. **No real email was sent** | Account, domain, sender address. The mailboxes are confirmed: reservations@ for stays, info@ for the rest |
| F5 | Never a false success; retry; no duplicates | "Sent" only after Resend accepts | `handler.mjs` | COMPLETE | Tests; browser | – |
| F6 | Checks, spam and abuse protection | Limits, hidden field, origin check | `handler.mjs` | PARTIAL | Tests | Limits count per server instance. Add firewall rules |
| F8 | Enquiry form: email, names, phone with country, date, time, rental, notes, consent | All fields in this order. Rentals come from Lodgify and are checked again on the server | `EnquiryForm.jsx`, `lib/shared/` | COMPLETE | Tests; browser | – |
| F9 | Emails with reference, UAE time, all fields, consent and page; acknowledgement without promises | Two templates, escaped, Reply-To set | `lib/enquiry/emails.mjs` | COMPLETE | Tests; browser with a stand-in | Real delivery: F4 |
| F10 | reCAPTCHA notice only when it is active | Not used, not claimed | – | NOT IMPLEMENTED | Tests | Optional |
| F7 | No public enquiries before the approved privacy policy | The public website refuses until the page is published | `handler.mjs`, `api/enquiry.js` | COMPLETE | Tests | Privacy policy |

## G. Technology

| # | Requirement | Implementation | Status | Evidence | Remaining |
|---|---|---|---|---|---|
| G1 | Lodgify key only on the server | No key in the browser code, answers or logs | COMPLETE | Tests; scan of the build | – |
| G2 | Settings are checked | `scripts/check-env.mjs`; the server refuses malformed values | COMPLETE | Tests | – |
| G3 | Time limits, retries, limited parallel calls, caching | `client.mjs`, `cache.mjs` | COMPLETE | Tests | Cache is per server instance |
| G4 | Rate limits | Per visitor and endpoint | PARTIAL | Tests | Firewall in the client's Vercel |
| G5 | Security headers, no foreign websites | `vercel.json` | UNVERIFIED | Tests of the file; never seen on a server | Check after the first deployment |
| G6 | Logs without personal data | Codes and request IDs only | COMPLETE | Tests | – |
| G7 | Titles, descriptions, canonical, sitemap, robots | `src/lib/seo.js`, `public/` | COMPLETE | Tests | Search Console after launch |
| G8 | Social preview | One picture for the whole website | PARTIAL | Tests | A preview per home needs server-rendered pages |
| G9 | Pictures in fitting sizes, small first load | WebP, sizes by screen | COMPLETE | Build; browser | Measure real speed after deployment |
| G10 | Phones, tablets, desktops | 320 to 1920 pixels | COMPLETE | Browser at all nine required widths | Real devices, Safari and Firefox are untested |
| G11 | Accessibility: keyboard, focus, contrast, reduced motion | All pages | COMPLETE | axe without findings; keyboard checks | Not tried with a real screen reader |
| G12 | Automated tests, lint, build | `npm test`, `npm run lint`, `npm run build` | COMPLETE | All pass | – |
| G13 | End-to-end tests in the repository (Playwright was a suggestion) | The journey is tested with Vitest and a simulated browser | PARTIAL | `tests/search.test.jsx`, `tests/frontend.test.jsx` | Real-browser checks were run by hand, they are not in the repository |
| G14 | Webhooks from Lodgify | Not used. Data is read when needed, at most 5 minutes old | NOT IMPLEMENTED | – | Optional. Only useful with a shared store |
| G15 | Monitoring and alerts | Structured logs | NOT IMPLEMENTED | – | Set up in the client's accounts, `PRODUCTION.md` |
| G17 | Browser icon from the company's monogram | `public/favicon.*` | COMPLETE | Tests; loaded in Chrome | – |
| G16 | Domain, www redirect, new accounts | Steps are written down | NOT IMPLEMENTED | – | `PRODUCTION.md`. Needs the client's accounts |
| G17 | Private information out of the repository | Removed from the files. The old history still has it | PARTIAL | Scan | New repository without history |
| G18 | Development tools without known weaknesses | Production libraries: none known | PARTIAL | `npm audit` | Vite and Vitest need a major update. They do not run on the website |
