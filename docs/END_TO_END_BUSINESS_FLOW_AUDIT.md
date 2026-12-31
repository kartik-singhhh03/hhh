# End-to-end business flow audit

State of 31 December 2026.

| Kind of check | What it means here |
|---|---|
| **Live** | Real Lodgify answers, read through the development site on the developer's computer. Only reading, nothing booked |
| **Browser** | Automated Chrome with saved Lodgify answers and a stand-in for Resend |
| **Tests** | `npm test`, with saved answers |
| **Not done** | Real phones, Safari, Firefox, a real payment, a real email, anything on the client's domain |

## Result

| Journey | Status | What is open |
|---|---|---|
| Guest: from the homepage to Lodgify's checkout | **PASS** up to the handover | Payment happens on Lodgify. The client should make one own test booking |
| Owner: from the homepage to an enquiry | **PARTIAL** | Pages, calculator and form work. Delivery waits for Resend, the fee figure for the client |
| Every other enquiry | **PARTIAL** | The same: delivery waits for Resend and the privacy policy |

## 1. Guest

| Step | How it works | Checked |
|---|---|---|
| Find a home | Homepage, `/search`, `/explore-rak`, `/special-offers`. All homes come from Lodgify | Live: 3 homes |
| See the details | `/property/<id>`: facts, photos, rules, calendar | Browser, tests |
| Choose dates | 90 nights of Lodgify's calendar, with minimum stay and check-in rules | Live: calendars of all 3 homes |
| See the price | Fresh quote in AED with every line. It is shown only when the lines add up | Live, below |
| Continue | Calendar and quote are checked once more, then the link to this home's own checkout opens | Live: 3 correct links |
| Pay | Lodgify's page. The website never says "booked" | Not done |

Live values, 2 guests, 5 nights:

| Home | From | Dates | Total | Checkout link |
|---|---|---|---|---|
| Studio, 848600 | AED 135 | 31 Jan to 5 Feb 2027 | AED 1,473.01 | Own ID, AED, dates and guests correct |
| 1 bedroom, 761286 | AED 209 | 20 to 25 Jan 2027 | AED 1,794.79 | The same |
| 2 bedrooms, 796112 | AED 429 | 20 to 25 Jan 2027 | AED 3,421.97 | The same |

The brief names AED 136 for the studio. Lodgify now says 135. The website followed by itself.

**When something fails:** Lodgify down → facts without prices, no booking link. Dates taken
meanwhile → a message and other dates. Price changed → the new price is shown first.

## 2. Owner

Homepage → For Owners → Services → How It Works → Commission → ROI Calculator → Enquiry.
Every step links to the next, and the service that someone was reading about is already
chosen in the form.

| Point | State |
|---|---|
| Management fee | No percentage is published. The calculator asks for the owner's agreed fee |
| Formula | Monthly revenue = nightly rate × 30.4 × share of nights booked. Result = revenue − fee − costs. Shown on the page |
| Wrong figures | New: a negative number, more than 100 % or text now gives a message beside the field. Before, the result only stayed empty |
| Promises | None. "Not a forecast, an offer or a promise of income" |
| Failed sending | Everything entered stays in the form |

## 3. Enquiries

One form with three versions, one endpoint, one place that sends email.

| Enquiry | Start | Already chosen | Mailbox |
|---|---|---|---|
| General | `/contact`, homepage | – | info@ |
| About a home | Property page, "Contact Host" | The home, "Booking a Stay" | reservations@ |
| Existing reservation (new) | `/contact`, guest FAQ | "Existing Reservation", and a hint to add the reference | reservations@ |
| Special offers and longer stays | `/special-offers` | That topic | reservations@ |
| Property owner | `/property-owners` | – | info@ |
| Services, post-handover, setup | The service pages | The service | info@ |
| Existing owner (new choice) | `/property-owners` | – | info@ |
| Partnership | `/partnerships`, agency page | Type of business | info@ |

| Check | Result |
|---|---|
| Required fields, email, phone by country, date, time, rental, consent | Tests, in the browser and again on the server |
| Unknown or invented rental | Refused. The server looks the number up in Lodgify's list and writes the name itself |
| Lodgify down | The enquiry is still delivered, marked "not checked" |
| Double click, second try | One enquiry. Same reference, same content, same key |
| Resend refuses or is down | An honest message, all entries kept, no "sent" |
| Only the confirmation fails | The enquiry counts as received. The page does not mention a confirmation. Logged as `CONFIRMATION_NOT_SENT` |
| Real delivery | **Not done.** No account |

## 4. Pages, links and contact

- 26 addresses at 320, 360, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels: no sideways scrolling, no script error.
- 56 different internal links: all lead to an existing page or section.
- Accessibility (axe, 390 and 1440 pixels, and with every list of the form open): no findings.
- Phone, WhatsApp and email links use the confirmed values. WhatsApp itself was not opened.
- An unknown address shows "page not found" and tells search engines not to list it. The status code is 200, because the site is one application. This is harmless, but not ideal.
- "Explore location" links were taken from the official tourism website. Al Marjan Island has no page of its own there, so its card opens the page about the best beaches.

## 5. Security review

| Area | Finding |
|---|---|
| Secrets | None in the browser code, answers, logs or tracked files. Keys are read only on the server |
| Enquiry endpoint | Size limit, origin check, hidden field, limits, allowlists for every choice, no recipient from the browser, escaped emails |
| CORS | No permission for other websites |
| Headers | Security policy with scripts from this site only, no framing by others. Never seen on the client's server yet |
| Production packages | `npm audit --omit=dev`: 0 findings. The development tools have known findings that do not reach the website. They need Vite 6 or newer |
| Caching | Prices at most 5 minutes, checkout and enquiries never |
| Search engines | Canonical address, sitemap, robots file and preview use holidayhomehost.ae |
| **Open** | Limits count per server instance. Set the firewall rules in `PRODUCTION.md`. The old Git history holds private details: start a new repository |

## 6. What blocks the launch

1. Approved privacy policy.
2. Resend account, domain, sender address. Then one real test per mailbox.
3. The client's own Vercel project, repository and DNS access.
4. Cancellation, payment and deposit terms (`PENDING_CLIENT_APPROVALS.md`).
5. The client's confirmation of the photo rights.
