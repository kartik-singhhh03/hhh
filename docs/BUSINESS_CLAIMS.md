# Business claims

Record of Phase 6 (28 December 2026). No evidence for these claims was found in the
repository or on the company's website. They were removed or reworded. To use one
again, get written proof and the client's approval, then change the page and the
test "claims" in `tests/business.test.jsx`.

| Claim | Where it was |
|---|---|
| 20+ years / decades of experience, founded 2021 | Homepage (Marquee, Trust, Experience), About |
| 98% satisfaction, 5-star experience, "leading", "trusted by" | Homepage, About, Services |
| 24/7 support, answers within minutes or one business day | Homepage, About, Services, How It Works, Commission, partner pages, page head |
| 30% better results, AED 650 a night, 82% occupancy, AED 16K a month, AED 195K a year | For Property Owners |
| AED 620–720 a night, 78–85% occupancy | ROI Calculator |
| Airbnb, Booking.com, Expedia and VRBO as partners or channels | Homepage, About, For Property Owners, Services, How It Works, Commission |
| Owner portal, dashboards, real-time data | Services, How It Works, Commission, partner pages |
| Background checks of guests, insurance | For Property Owners, Services |
| Live in days, two weeks to launch, Day 1/3/7/14 | Services, How It Works |
| Permit at no extra charge; DTCM (a Dubai authority) | How It Works, ROI Calculator, Partnership Agreements |
| Payout by the 10th, 6-month minimum, 30 days' notice, settlement fee, exclusivity, arbitration | How It Works, Partnership Agreements |
| A security deposit from every guest | How It Works |
| Agency commission of 5%, 8% and 12% | For Real Estate Agencies |
| Partner success stories (Premium Properties Dubai, Emerald Escapes) | Partnerships |
| 3.5 million visitors by 2030, travel times, "exclusively on Hayat Island" | About. One home is on Marjan Island |
| Layla Fernandez, Operations Director, Guest Experience Lead | About. Demo content or stock photos |

## Testimonials: need client approval

Khalid A., Sarah M., Nadia S. and Omar J. appeared on the homepage, About and For
Property Owners. Khalid's words differ between pages. Nadia S. is from Dubai on one
page and from the United Kingdom on another. None is shown now. Publishing one needs
the real person, the original words and written permission.

## Commission: 20% or 15%

| Where | Text |
|---|---|
| Commission page: header, "Your 20% Fee", closing text; its search description | 20% |
| Homepage owner section, About, Services, How It Works | 20% |
| ROI Calculator, cost note | 15% |
| For Real Estate Agencies, worked example (AED 16,000 revenue, AED 2,400 fee) | 15% |

No percentage is shown now. The site uses one neutral notice, `FEE_NOTICE` in
`src/content/ownerContent.js`.

## ROI calculator

- Formula (`src/lib/estimate.js`): monthly revenue = nightly rate × 30.4 × occupancy. Fee = revenue × fee percentage. Result = revenue − fee − other costs. Yearly figures = monthly × 12.
- The fee percentage is typed in by the visitor. No rate is suggested, and there is no result without one.
- Removed defaults: AED 650 a night, 75% occupancy, AED 2,000 costs. The visitor now enters every figure.
- The old net result could leave out the management fee, because the AED 2,000 was only a preset. The fee now has its own field, and the page lists every other cost.
- Still to decide: the fee and what it is charged on, seasonal results, and who pays which cost.

## Contact details

| Detail | Status |
|---|---|
| +971 50 152 2647, +971 58 501 8581 | Shown. Confirmed on 31 December 2026 |
| info@, reservations@, aline@ and fadi@holidayhomehost.ae | Shown. Confirmed on 31 December 2026. hello@ was not confirmed and is not used |
| WhatsApp | +971 58 501 8581. Confirmed on 31 December 2026 |
| Company registration | In the footer, in the client's exact words. No badge, no further certification |
| Instagram | Shown. Linked from the company's website |
| LinkedIn | Removed from the page head. Not verified |
