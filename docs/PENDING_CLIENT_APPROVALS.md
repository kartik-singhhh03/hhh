# Waiting for the client

State of 28 December 2026. The website shows none of these items until they are confirmed
in writing. "Blocks" says what cannot go live without the answer.

| # | What is needed from the client | Website today | Blocks | Where it goes |
|---|---|---|---|---|
| 1 | **Privacy policy**, approved text | Page not published, enquiry forms off on the public website | Enquiry forms | `src/content/legalPages.js` |
| 2 | **Mailbox for enquiries**, one address that somebody reads | Forms ask visitors to call | Enquiry forms | `ENQUIRY_TO` in Vercel |
| 3 | **Sender address and DNS access** for the Resend domain | – | Enquiry forms | `ENQUIRY_FROM`, `RESEND_SETUP.md` |
| 4 | **Official phone.** Is +971 50 152 2647 the right number for guests and owners? | Shown, because the company's own website publishes it | Please confirm before launch | `src/config/business.js` |
| 5 | **WhatsApp.** Exact words needed: "+971 … is our business WhatsApp number and may be shown on the website" | Button finished, switched off | WhatsApp only | `whatsappNumber` in `src/config/business.js` |
| 6 | **Public email.** hello@, reservations@ or info@? | None shown | Email link only | `enquiryEmail` in the same file |
| 7 | **Cancellation and refund policy**, also for long stays and date changes | "Shown at checkout" | Launch, unless the client accepts Lodgify's checkout as the only place | `legalPages.js`, `src/content/guestPages.js` |
| 8 | **Payment terms**: when and how guests pay | "Shown at checkout" | Same as 7 | `src/content/guestPages.js` |
| 9 | **Security deposit**: amount, card authorisation or payment, collection, release, disputes. Lodgify shows an authorisation of AED 1,500 | General wording, no amount | Same as 7 | `src/content/guestPages.js` |
| 10 | **Guest identification**: is a passport copy required, how is it sent and protected? | Not mentioned as a rule | Same as 7 | `PENDING_PROPERTY_CONTENT.md` |
| 11 | **Website terms**, and a cookie policy if the adviser wants one | Not published | Client's adviser decides | `legalPages.js` |
| 12 | **Licence**: authority, number, holder, validity, homes covered, permission to publish | Not mentioned | Client decides | `legalPages.js`, `/licence` |
| 13 | **Commission: 20% or 15%?** What is it charged on, what does it include, who pays which cost? | No percentage. The calculator asks owners for the agreed rate | Commission figure only | `src/content/ownerContent.js`, `BUSINESS_CLAIMS.md` |
| 14 | **Property texts**: short titles, introductions, room texts; the fees, travel times and other sentences held back | Reviewed neutral text | Please read once before launch | `PENDING_PROPERTY_CONTENT.md` |
| 15 | **Contradictions in Lodgify**: studio sofa and balcony view, microwave in the 2-bedroom home, "private beach" | The careful version | No | Correct in Lodgify |
| 16 | **Photos**: rights to all of them; replacements for the three that show the building's sign | Those three are hidden | Rights: before launch | Lodgify |
| 17 | **Children**: Lodgify marks the two smaller homes as adults only. Correct? Is a child's price different? | The rule is shown as in Lodgify. Every guest is priced as an adult | Please confirm before launch | Lodgify |
| 18 | **Founder and team**: Daria's portrait, short biography and permission; other team members | "Daria, Founder" only | No | `src/config/business.js` |
| 19 | **Testimonials**: real person, original words, written permission | None | No | – |
| 20 | **Claims and partnerships**: proof for experience, results, support hours, booking platforms, partner agencies | None shown | No | `BUSINESS_CLAIMS.md` |
| 21 | **Areas** where the company offers its services, beyond Ras Al Khaimah in general | "Ras Al Khaimah" | No | `serviceAreas` in `business.js` |
| 22 | **Promotions**: may long-stay discounts be advertised with a percentage? | Discounts appear only in a live price | No | – |
| 23 | **Accounts**: who owns GitHub, Vercel, Resend and the domain, and who pays for the plans | – | Launch | `PRODUCTION.md` |

## Short message for the client

> To launch bookings we need: confirmation of the phone number, your decision on
> cancellation, payment, deposit and ID rules (or that Lodgify's checkout text is enough),
> your OK for the property texts and photos, and access to the domain.
> To launch the enquiry forms we also need: the approved privacy policy and the mailbox
> that should receive the messages.
> Everything else can follow after the launch.
