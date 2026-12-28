# Property content that waits for the client's approval

Everything below stands in the Lodgify texts of the homes. The website does not show it.
`src/content/approvalGate.js` removes these sentences when the property data arrives, so no page, menu, search description or card can show them.

The gate only affects this website. Lodgify, Airbnb and other channels still show their own texts.
The site's own data address (`/api/properties`) still contains Lodgify's original description, because the server was not changed.

## How to publish an item

1. Get the approval in writing and note the date and the person in the table.
2. Set `approved: true` for that ID in `src/content/approvalGate.js`.
3. The sentence then appears exactly as it stands in Lodgify. Correct the wording there first.

`amounts` and `extra-charges` work together: a sentence appears only when every claim in it is approved.

## Items

| ID in the code | What Lodgify says | Homes | Question for the client | Approved by / date |
|---|---|---|---|---|
| `amounts` | Smoking violation fee AED 1,500; lost access card AED 1,000; baby cot or high chair AED 100 per night; extra bed AED 150 per night | all | Are these amounts correct, current and enforceable? | |
| `extra-charges` | Early check-in, late check-out, lost keys and extra cleaning may cost extra | all | What are the conditions and prices? | |
| `deposit` | Not in the texts today. Held back in case it is added | – | Which deposit wording may be shown? | |
| `passport-copies` | Guests must send passport copies before check-in, "due to local laws" | all | Is this the correct process? How are the copies sent and protected? | |
| `licensing` | "This apartment is fully licensed" | all | What is the licence number, and may it be shown? | |
| `round-the-clock` | 24/7 security and customer service; always available; prompt replies | all | Is this accurate, and who provides it? | |
| `resort-rating` | "Atmosphere of a gated five-star resort" | Hayat Island | The building is not a hotel with a star rating. May it be said at all? | |
| `travel-times` | Minutes to hotels, Al Hamra Mall, the airport and Dubai | all | Please confirm each time and place. | |
| `booking-channels` | Contact through Airbnb or "booking channels" | all | Not suitable for direct guests. Better removed in Lodgify. | |
| `support-details` | Contact details "in the check-in message" | all | Which channels apply to direct bookings? | |

## Statements that do not match each other

| Home | Difference | What the site does |
|---|---|---|
| Studio | The text describes a sofa and a balcony with a view of the beach. The amenities list neither, no photo shows a sofa, and the name says "Partial Sea View". | Shows no sofa. Mentions the balcony without a view. Says "Partial sea view". |
| Studio | Lodgify counts 1 bedroom. | Shows Lodgify's number. |
| 2 bedrooms | The text mentions a microwave and a TV. The amenities do not list them. A photo shows the TV. | Mentions the TV, not the microwave. |
| Hayat Island homes | "Private beach" | Says only that the beach is close by. |

## Photos held back

Three Lodgify photos of the 1-bedroom home show the building's name on a sign, among them the view from the balcony. They are listed in `src/config/photoPreferences.js` and stay unchanged in Lodgify. For the balcony the site uses `public/balcony-view.webp`, a crop of the same view without the sign. The files `image-1.webp`, `image-2.webp` and `image-5.webp` in `public` also show the sign. No page uses them, the build leaves them out and Git no longer tracks them. The originals stay in the developer's folder.

## Edited texts

`src/content/propertyContent.js` holds the short titles, introductions and room texts. They were written from the Lodgify texts, amenities and photos. The client should read them once before launch.
