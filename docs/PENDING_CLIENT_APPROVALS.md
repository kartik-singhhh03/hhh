# Waiting for the client

State of 31 December 2026. The website shows none of these items until they are confirmed
in writing. "Blocks" says what cannot go live without the answer.

| # | What is needed from the client | Website today | Blocks | Where it goes |
|---|---|---|---|---|
| 1 | **Privacy policy**, approved text | Page not published, enquiry forms off on the public website | Enquiry forms | `src/content/legalPages.js` |
| 2 | **Sender address and DNS access** for the Resend domain | – | Enquiry forms | `ENQUIRY_FROM`, `RESEND_SETUP.md` |
| 3 | **Cancellation and refund policy**, also for long stays and date changes | "Shown at checkout" | Launch, unless the client accepts Lodgify's checkout as the only place | `legalPages.js`, `src/content/guestPages.js` |
| 4 | **Payment terms**: when and how guests pay | "Shown at checkout" | Same as 3 | `src/content/guestPages.js` |
| 5 | **Security deposit**: amount, card authorisation or payment, collection, release, disputes. Lodgify shows an authorisation of AED 1,500 | General wording, no amount | Same as 3 | `src/content/guestPages.js` |
| 6 | **Guest identification**: is a passport copy required, how is it sent and protected? | Not mentioned as a rule | Same as 3 | `PENDING_PROPERTY_CONTENT.md` |
| 7 | **Website terms**, and a cookie policy if the adviser wants one | Not published | Client's adviser decides | `legalPages.js` |
| 8 | **Holiday home permits**: do the individual homes need a permit or number, and may it be shown? (The company licence is confirmed, see below) | Company registration in the footer. No permit per home | Client decides | `legalPages.js`, `/licence` |
| 9 | **Commission: 20% or 15%?** What is it charged on, what does it include, who pays which cost? | No percentage. The calculator asks owners for the agreed rate | Commission figure only | `src/content/ownerContent.js`, `BUSINESS_CLAIMS.md` |
| 10 | **Property texts**: short titles, introductions, room texts; the fees, travel times and other sentences held back | Reviewed neutral text | Please read once before launch | `PENDING_PROPERTY_CONTENT.md` |
| 11 | **Contradictions in Lodgify**: studio sofa and balcony view, microwave in the 2-bedroom home, "private beach" | The careful version | No | Correct in Lodgify |
| 12 | **Photos**: rights to all of them; replacements for the three that show the building's sign | Those three are hidden | Rights: before launch | Lodgify |
| 13 | **Children**: Lodgify marks the two smaller homes as adults only. Correct? Is a child's price different? | The rule is shown as in Lodgify. Every guest is priced as an adult | Please confirm before launch | Lodgify |
| 14 | **Founder and team**: Daria's portrait, short biography and permission; other team members, and what Aline and Fadi do. Their addresses are shown without a name or role | "Daria, Founder" only | No | `src/config/business.js` |
| 15 | **Testimonials**: real person, original words, written permission | None | No | – |
| 16 | **Claims and partnerships**: proof for experience, results, support hours, booking platforms, partner agencies | None shown | No | `BUSINESS_CLAIMS.md` |
| 17 | **Areas** where the company offers its services, beyond Ras Al Khaimah in general | "Ras Al Khaimah" | No | `serviceAreas` in `business.js` |
| 18 | **Promotions**: may long-stay discounts be advertised with a percentage? | Discounts appear only in a live price | No | – |
| 19 | **Accounts**: who owns GitHub, Vercel, Resend and the domain, and who pays for the plans | – | Launch | `PRODUCTION.md` |
| 20 | **Destination photos**, if wanted: own or bought photos of Jebel Jais, the forts, the museum and the malls | Drawn cards. Photos only of Mina Al Arab and Al Marjan Island | No | `src/content/guestPages.js` |
| 21 | **Contact hours**: the form offers 09:00 AM to 08:00 PM. Does the team work then? | Offered as a wish, not as an appointment | Please confirm before launch | `lib/shared/contactTime.mjs` |

## Confirmed by the client on 31 December 2026

| Detail | Value |
|---|---|
| Phone, second phone | +971 50 152 2647, +971 58 501 8581 |
| WhatsApp | +971 58 501 8581. It replaces the number used until then |
| Email | info@, reservations@, aline@ and fadi@holidayhomehost.ae |
| Mailboxes for the enquiry forms | reservations@ for stays, info@ for everything else |
| Registration | Holiday Home Host FZ-LLC, Licensed by Ras Al Khaimah Economic Zone (RAKEZ), Trade License No. 45032334, Ras Al Khaimah, United Arab Emirates |
| Brand colours | #F7F7E9, #E7E1D3, #8FBBC1, #2D7D8A, #15333B, #202426 |

## Short message for the client

> To launch bookings we need: your decision on
> cancellation, payment, deposit and ID rules (or that Lodgify's checkout text is enough),
> your OK for the property texts and photos, and access to the domain.
> To launch the enquiry forms we also need: the approved privacy policy and access to the
> domain for the sender address.
> Everything else can follow after the launch.
