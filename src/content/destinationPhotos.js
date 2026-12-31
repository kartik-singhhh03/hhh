/**
 * Photos of the destination guide. Each one shows the place that is named beside it.
 *
 * The photos with a `credit` come from Wikimedia Commons under a Creative Commons
 * licence. The licence asks for the author, the licence, a link and a note about changes,
 * and the page shows all of them. Do not remove a credit while its photo is in use.
 * Sources and checks: docs/IMAGE_SOURCES.md. The others belong to the site already.
 */
const BY_SA_4 = { name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" };
const BY_SA_2 = { name: "CC BY-SA 2.0", url: "https://creativecommons.org/licenses/by-sa/2.0/" };
const commons = (file) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(" ", "_"))}`;

/** `widths`: the sizes in public/, as `/rak-<file>-<width>.webp`. `height` belongs to the largest. */
const licensed = (file, widths, height, alt, credit) => ({
  src: `/rak-${file}-${widths.at(-1)}.webp`, srcSet: widths.map((width) => `/rak-${file}-${width}.webp ${width}w`).join(", "), width: widths.at(-1), height, alt, credit,
});

export const DESTINATION_PHOTOS = {
  hero: licensed("marjan-sea", [960, 1920], 756, "Turquoise sea, promenade and palm trees on Al Marjan Island", {
    place: "Al Marjan Island (top of the page)", author: "Tashmetova808", source: commons("Sea view, Marjan island, Ras al Khaimah, UAE.jpg"), licence: BY_SA_4,
  }),
  minaAlArab: { src: "/beach_hayat.jpeg", width: 1024, height: 1536, alt: "Sandy beach and calm blue sea on Hayat Island in Mina Al Arab" },
  marjanBay: { src: "/pacific-apt-15.webp", width: 1600, height: 1067, alt: "Bay with clear water, a sandy beach and palm trees on Al Marjan Island" },
  jebelJais: licensed("jebel-jais", [720, 1500], 741, "Rocky ridges of Jebel Jais in evening light, with the mountain road winding below", {
    place: "Jebel Jais", author: "Tashmetova808", source: commons("Mountain view during sunset, Jebel Jais, Ras al Khaimah, UAE.jpg"), licence: BY_SA_4,
  }),
  mangroves: licensed("mangroves", [640, 1280], 619, "Mangroves in shallow, golden water at Khor Al Muzahmi beside Mina Al Arab", {
    place: "Mangroves at Khor Al Muzahmi, beside Mina Al Arab", author: "OuterspaceSNM", source: commons("Khor Al Muzahmi - 11 - 25 43 43 N 55 51 52 E.jpg"), licence: BY_SA_4,
  }),
  dhayahFort: licensed("dhayah-fort", [720, 1280], 850, "Mud-brick tower and walls of Dhayah Fort above palm groves at dusk", {
    place: "Dhayah Fort", author: "Ansari M Joshi", source: commons("Dahyah Fort Sunset.jpg"), licence: BY_SA_4,
  }),
  museum: licensed("national-museum", [640, 1280], 850, "Fort and entrance of the National Museum of Ras Al Khaimah", {
    place: "National Museum of Ras Al Khaimah", author: "Rankin73", source: commons("The National Museum of Ras Al Khaimah.jpg"), licence: BY_SA_4,
  }),
  jazeera: licensed("al-jazeera-al-hamra", [640, 1200], 780, "Courtyard houses of the old village of Al Jazeera Al Hamra", {
    place: "Al Jazeera Al Hamra", author: "Karachun", source: commons("Al Jazirah Al Hamra 2026-01.jpg"), licence: BY_SA_4,
  }),
  alHamra: licensed("al-hamra", [640, 1280], 850, "Lagoon, footbridge and houses in Al Hamra Village", {
    place: "Al Hamra Village", author: "Bob McCaffrey", source: commons("Al Hamra Village Ras Al Khaimah.jpg"), licence: BY_SA_2,
  }),
};

export const PHOTO_CREDITS = Object.values(DESTINATION_PHOTOS).map(({ credit }) => credit).filter(Boolean);
