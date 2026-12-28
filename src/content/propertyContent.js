/**
 * Edited text for the homes, by Lodgify property ID.
 *
 * - Every statement here comes from that home's own Lodgify text, amenities or
 *   photos. Prices, numbers of guests, rooms and beds, times and amenities are not
 *   written here: the page takes them from Lodgify.
 * - `title` belongs to one exact Lodgify name (`lodgifyName`). When the owner changes
 *   the name in Lodgify, the page shows the new name at once.
 * - `photo` lists Lodgify photo IDs of that same home. All were looked at. When a
 *   photo no longer exists in Lodgify, the room is shown without a picture.
 * - `image` is for a photo of that same home that had to be cropped, for example because
 *   it showed the name of the building.
 * - A home that is not listed here uses Lodgify's own text. Nothing needs to be added.
 */
export const PROPERTY_CONTENT = {
  761286: {
    lodgifyName: "HHH - 1 Bedroom in Hayat Island - MINA - Sea View",
    title: "1 Bedroom Apartment on Hayat Island",
    intro: "A bright apartment in Mina Al Arab with a king-sized bed, an open kitchen and a private balcony that looks towards the sea.",
    about: "The residence was completed in 2026. There is a swimming pool and a fitness centre on site, and the beach is close by. Inside, large windows bring in the daylight, and sliding glass doors connect the living area with the balcony.",
    rooms: [
      { key: "living", title: "Living area", text: "A comfortable sofa, a coffee table and a flat-screen TV, with sliding glass doors to the balcony.", photo: "0687e979-1c6d-4c44-8c12-735815dbb7fc" },
      { key: "bedroom", title: "Bedroom", text: "A king-sized bed with quality linen, built-in wardrobes, and large windows with a view of the sea.", photo: "2280bb61-9c77-4969-aa2d-35c0baa03645" },
      { key: "kitchen", title: "Kitchen", text: "An open kitchen with an oven, a stove, a microwave and a refrigerator. Cookware, utensils and tableware are ready for you.", photo: "e93287f8-53b2-4a1f-be2a-10f8e1fc78d3" },
      { key: "bathroom", title: "Bathroom", text: "A full bathroom with a shower, a vanity with a large mirror, and fresh towels.", photo: "8b4ca52d-bc85-4ecd-aa49-cf4e058a5a40" },
      { key: "balcony", title: "Balcony", text: "A private balcony with a view of the Hayat Island beach. A good place for your morning coffee.", photo: null, image: { src: "/balcony-view.webp", alt: "View from the balcony past curved buildings to the sea", width: 1280, height: 578 } },
    ],
    areaPhoto: "daca7fd2-c43b-4a1f-815c-65f44bd93310",
  },
  796112: {
    lodgifyName: "HHH - 2 BR in Marjan Island - Sea View",
    title: "2 Bedroom Apartment on Marjan Island",
    intro: "Space for a family or a group of friends beside the beach, with an open-plan living area and a private balcony with views of the sea.",
    about: "The community has swimming pools and access to the beach, and there is a gym with a view of the water. Inside, sliding doors open the living area to the balcony, so the sea is part of the room.",
    rooms: [
      { key: "living", title: "Living area", text: "A cosy sofa, a coffee table and a flat-screen TV, with a place to dine and direct access to the balcony.", photo: "a549dcf0-e5ee-42d4-9bfd-9c9fd83d4130" },
      { key: "bedroom", title: "Bedrooms", text: "Comfortable beds with quality linen, built-in wardrobes, and large windows with calming views of the surroundings and the sea.", photo: "f6712439-ac6f-492a-bcf7-8db7df83560e" },
      { key: "kitchen", title: "Kitchen", text: "An open-plan kitchen with an oven, a stovetop and a refrigerator, and with cookware, utensils and tableware.", photo: "f823d83e-9594-4211-8b61-3979bb7021b2" },
      { key: "bathroom", title: "Bathrooms", text: "Fitted with a shower, a vanity unit with a mirror, and fresh towels.", photo: "3cb30a47-f69c-4025-92b5-089afb413dc8" },
      { key: "balcony", title: "Balcony", text: "A private balcony with relaxing views of the sea, for the first coffee of the day or a quiet evening.", photo: "3bb3c613-0a0d-4590-b53f-b65bc9d61286" },
    ],
    areaPhoto: "2a1f19a0-0a84-4642-9b94-e386bce73508",
  },
  848600: {
    lodgifyName: "HHH-Studio-Hayat Island-MINA-Partial Sea View",
    title: "Studio Apartment on Hayat Island",
    intro: "A newly furnished studio in Mina Al Arab for couples, solo travellers and business guests, for a short stay or a longer one.",
    about: "The residence was completed in 2026. There is a swimming pool and a fitness centre on site, and the beach is close by. The studio itself is compact and practical: a place to sleep well, cook for yourself and come back to after a day out.",
    rooms: [
      { key: "bedroom", title: "Sleeping area", text: "A queen-sized bed with quality linen, built-in wardrobes for your things, and large windows for natural light.", photo: "4230b435-581f-4bba-9d5c-a480fcff5416" },
      { key: "living", title: "Living area", text: "A flat-screen TV and free Wi-Fi, beside the kitchen, with sliding glass doors to the balcony.", photo: "364680dd-5056-4fa6-a979-f51c651b41ba" },
      { key: "kitchen", title: "Kitchen", text: "A refrigerator, an electric cooker and a microwave, with the cookware, utensils and tableware to prepare your meals.", photo: "b92ba9cd-2e2d-4d41-b5bd-b0d41bf2efb7" },
      { key: "bathroom", title: "Bathroom", text: "A full bathroom with a shower, a vanity with a large mirror, and fresh towels.", photo: "c5b13ac5-d1ec-4a5c-a8cb-5d0fabc84b2c" },
      { key: "balcony", title: "Balcony", text: "The living area opens onto a private balcony, for a coffee in the morning air.", photo: null },
    ],
    areaPhoto: "01c5ab6c-06f7-43af-8fb7-b5030ebaefdc",
  },
};

/** General descriptions of an area, by the first part of Lodgify's city field. No distances. */
export const AREAS = {
  "Hayat Island": "Hayat Island is part of Mina Al Arab, a waterfront community on the coast of Ras Al Khaimah, with beaches along the water.",
  "Marjan Island": "Marjan Island reaches out from the coast of Ras Al Khaimah into the Arabian Gulf, with beaches on its shores and the sea on every side.",
};
