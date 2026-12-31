# Image sources

Checked on 31 December 2026.

## Destination photos from Wikimedia Commons

Used on `/explore-rak`. Each photo was looked at, and shows the place that is named beside it. The licences allow commercial use if the author, the licence, a link to both and a note about changes are given. The section "Photo Credits" at the end of the page does this. The data is in `src/content/destinationPhotos.js`, and a test fails when a credit is missing.

| Files in `public/` | Shows | Author | Licence | Source |
|---|---|---|---|---|
| `rak-marjan-sea-*.webp` | Al Marjan Island | Tashmetova808 | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Sea_view,_Marjan_island,_Ras_al_Khaimah,_UAE.jpg) |
| `rak-jebel-jais-*.webp` | Jebel Jais | Tashmetova808 | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Mountain_view_during_sunset,_Jebel_Jais,_Ras_al_Khaimah,_UAE.jpg) |
| `rak-mangroves-*.webp` | Mangroves at Khor Al Muzahmi, beside Mina Al Arab | OuterspaceSNM | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Khor_Al_Muzahmi_-_11_-_25_43_43_N_55_51_52_E.jpg) |
| `rak-dhayah-fort-*.webp` | Dhayah Fort | Ansari M Joshi | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Dahyah_Fort_Sunset.jpg) |
| `rak-national-museum-*.webp` | National Museum of Ras Al Khaimah | Rankin73 | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:The_National_Museum_of_Ras_Al_Khaimah.jpg) |
| `rak-al-jazeera-al-hamra-*.webp` | Al Jazeera Al Hamra | Karachun | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Al_Jazirah_Al_Hamra_2026-01.jpg) |
| `rak-al-hamra-*.webp` | Al Hamra Village | Bob McCaffrey | CC BY-SA 2.0 | [Commons](https://commons.wikimedia.org/wiki/File:Al_Hamra_Village_Ras_Al_Khaimah.jpg) |

- **Changes:** cropped, resized and saved as WebP. Colours were not changed. "BY-SA" means that these edited versions stay under the same licence.
- **How they were obtained:** from the preview sizes that Commons shows in a browser, not from the full-size originals. The originals can replace them later under the same file names.
- **Licences were read from each file's data on Commons.** The owner may prefer own or commissioned photos. Then replace the entry in `destinationPhotos.js`, and remove its `credit`.
- The title of the Al Hamra photo says "Al Hamra Village", while its description mentions Mina Al Arab. The golf course and lagoon belong to Al Hamra, so the page uses the title.

## Places without a photo

No photo with a suitable licence was found for **Flamingo Beach, Al Hamra Mall, Manar Mall and Al Hamra Marina**. The page shows them as text. It does not use a picture of another place. (Commons has one file for Manar Mall. It shows a shop stand with recognisable people, so it is not used.)

## Photos that the project already had

`beach_hayat.jpeg` (Hayat Island, Mina Al Arab) and `pacific-apt-15.webp` (Al Marjan Island) came with the project. **The client should confirm that the company may use them**, as for all other property photos.

## Browser icon

`favicon.svg`, `favicon.ico`, `favicon-16.png`, `favicon-32.png` and `apple-touch-icon.png` show the HHH monogram of the official logo (`hhh-black.webp`). Its outline was traced by a program and compared with the original (average difference below 1 of 255 brightness steps). Colours: `#15333B` and `#F7F7E9`.

## Country flags

`flags.webp` was made from [country-flag-icons](https://www.npmjs.com/package/country-flag-icons) 1.6 (MIT licence).
