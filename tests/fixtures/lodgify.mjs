/**
 * Mocked Lodgify v2 responses. Shapes follow the live API on 28 December 2026.
 * Everything in PRIVATE is invented, and must never appear in public output.
 */
export const PRIVATE = Object.freeze({
  internalName: "T9-FLAT 901",
  address: "Example Tower 9, Flat 901, Example Street",
  zip: "99887",
  latitude: 25.7123456,
  longitude: 55.8123456,
  contactName: "Private Owner",
  contactEmail: "private.owner@example.com",
  contactPhone: "+971500000001",
  promoCode: "SECRETPROMO77",
  promoName: "Hidden Friends Discount",
  agreement: "Private agreement wording",
  channelUrl: "https://channel.example.com/rooms/424242",
  apiKey: "test-key-DO-NOT-LEAK-123",
});

const CDN = "//l.icdbcdn.com/oh";
const amenity = (name, text, prefix = null) => ({ name, prefix, bracket: prefix ? "Private" : null, text });

function makeProperty({ id, roomId, name, description, city, eur, aed, address = PRIVATE.address }) {
  return {
    id,
    name,
    internal_name: PRIVATE.internalName,
    description,
    latitude: PRIVATE.latitude,
    longitude: PRIVATE.longitude,
    address,
    hide_address: true,
    zip: PRIVATE.zip,
    city,
    state: "Ras al Khaimah",
    country_code: "AE",
    country: "United Arab Emirates",
    image_url: `${CDN}/${id}-cover.jpg?f=32`,
    agreement_text: PRIVATE.agreement,
    contact: { name: PRIVATE.contactName, email: PRIVATE.contactEmail, phone: PRIVATE.contactPhone },
    rating: 5,
    price_unit_in_days: 1,
    min_price: eur,
    original_min_price: aed,
    max_price: eur * 5,
    original_max_price: aed * 5,
    rooms: [{ id: roomId, name }],
    currency_code: "AED",
    is_active: true,
    subscription_plans: ["Ultimate"],
    channel_listing_urls: [{ channel: "Example", house_id: id, url: PRIVATE.channelUrl }],
  };
}

function makeRooms({ id, roomId, name, bedrooms, bathrooms, guests, area, unit, adultsOnly, eur, aed, extra = [] }) {
  return [
    {
      id: roomId,
      name,
      images: [
        { text: "", url: `${CDN}/${id}-cover.jpg?f=32` },
        { text: "Living room ", url: `${CDN}/${id}-living.jpg?f=32` },
        { text: "Example tower 9 ", url: `${CDN}/${id}-outside.jpg?f=32` },
      ],
      amenities: {
        room: [amenity("RoomsBathroom", `${bathrooms} Bathroom`, String(bathrooms)), amenity("RoomsBedroom", `${bedrooms} Bedroom`, String(bedrooms)), ...extra],
        cooking: [amenity("CookingEatingRefrigerator", "Refrigerator")],
        entertainment: [{ ...amenity("EntertainmentInternet", "Wireless Broadband Internet"), prefix: "WirelessBroadband" }],
        "further-info": [],
        sleeping: [amenity("SleepingQueenBed", `${bedrooms} Queen bed`, String(bedrooms))],
      },
      description: name,
      adults_only: adultsOnly,
      pets_allowed: false,
      image_url: `${CDN}/${id}-cover.jpg?f=32`,
      max_people: guests,
      bedrooms,
      bathrooms,
      area,
      area_unit: unit,
      min_price: eur,
      original_min_price: aed,
      price_unit_in_days: 0,
    },
  ];
}

export function rateSettings(overrides = {}) {
  return {
    check_in_hour: 15,
    check_out_hour: 11,
    booking_window_days: 90,
    currency_code: "AED",
    vat: 0,
    fees: [{ fee_name: "Hidden Cleaning Rule", price: { amount: 4321 } }],
    taxes: [{ tax_name: "Hidden Tax Rule", price: { percentage: 7 } }],
    promotions: [{ name: PRIVATE.promoName, price: { percentage: 20 }, codes: [{ code: PRIVATE.promoCode, is_active: true }] }],
    ...overrides,
  };
}

const STUDIO = {
  id: 848600, roomId: 915765, name: "HHH-Studio-Hayat Island-MINA-Partial Sea View",
  city: "Hayat Island - Mina Al Arab", description: "Welcome to your newly furnished studio in the newly completed Bay Residences (2026). Bedroom - The bedroom has a Queen-sized bed. - Built-in wardrobes. Balcony - The balcony has sea views. Please note the following house rules: Smoking: - Smoking is only allowed on the balcony. - Violation fee of AED 1,500. Pets: - Pets are not allowed.",
  eur: 34.676185619581844, aed: 136, bedrooms: 1, bathrooms: 1, guests: 2, area: 490, unit: "sqf", adultsOnly: true,
};
const ONE_BEDROOM = {
  id: 761286, roomId: 828417, name: "HHH - 1 Bedroom in Hayat Island - MINA - Sea View",
  city: "Hayat Island - Mina Al Arab", description: "<p>Luxury 1BR apartment in the newly completed Bay Residences (2026) near Al Hamra Mall &amp; Golf Club.</p>\n<p>- 24/7 security.</p>\n<p>Please note the following house rules:</p>\n<p>Pets:</p>\n<p>- Pets are not allowed.</p>",
  eur: 53.289138194798575, aed: 209, bedrooms: 1, bathrooms: 1, guests: 3, area: 807, unit: "sqf", adultsOnly: true,
  extra: [amenity("RoomsBalcony", "1 RoomsBalcony", "1")],
};
const TWO_BEDROOM = {
  id: 796112, roomId: 863264, name: "HHH - 2 BR in Pacific - Marjan Island - Sea View",
  city: "Pacific Tower - Marjan Island", description: "<p>Luxury 2 Bedroom apartment in Pacific, Al Marjan Island, within the Pacific community.</p>\n<ul>\n<li>\n<p>Dedicated parking space.</p>\n</li>\n</ul>\n<p><strong>House Rules &amp; Important Information</strong></p>\n<p>No smoking inside.</p>",
  address: "Pacific Residence Marjan, Example Street",
  eur: 109.38296787353391, aed: 429, bedrooms: 2, bathrooms: 3, guests: 5, area: 100.69, unit: "sqm", adultsOnly: false,
};

const build = (spec) => ({ item: makeProperty(spec), rooms: makeRooms(spec), settings: rateSettings() });

/** Fresh copies each time, so one test cannot affect another. */
export const studio = () => build(STUDIO);
export const oneBedroom = () => build(ONE_BEDROOM);
export const twoBedroom = () => build(TWO_BEDROOM);
export const allProperties = () => [studio(), oneBedroom(), twoBedroom()];
export const staySettings = (overrides = {}) => ({ checkInHour: 15, checkOutHour: 11, currencyCode: "AED", ...overrides });

export const json = (body, status = 200, headers = {}) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers });

/**
 * One quote, in the exact shape that GET /v2/quote/{id} returned on 28 December
 * 2026. `total_including_vat` really is empty, and the AED 1,500 authorisation
 * really is separate. Text marked "private" is invented.
 */
export function quoteAnswer({
  propertyId = 848600, roomTypeId = 915765, arrival = "2026-12-29", departure = "2026-12-31", people = 2,
  rate = 750, discount = -22.5, discountName = "Last minute promotion", cleaning = 200, cleaningName = "Studio Cleaning Fee",
  touristTax = 20, destinationFee = 50.92, taxes = 70.92, total = 998.42,
} = {}) {
  const price = (description, amount, extra = {}) => ({
    uid: "private-uid-0001", description, amount, fee_type: null, room_rate_type: null, applies_up_to_nights: null, ...extra,
  });
  const group = (type, description, subtotal, prices) => ({ type, is_negative: type === 1, description, prices, subtotal });
  return [
    {
      total_including_vat: null,
      total_excluding_vat: total,
      total_vat: 0,
      property_id: propertyId,
      date_arrival: `${arrival}T00:00:00`,
      date_departure: `${departure}T00:00:00`,
      currency_code: "AED",
      room_types: [
        {
          room_type_id: roomTypeId,
          name: "",
          people,
          price_types: [
            group(0, "Room rate", rate, [price("HHH - Pacific room name", rate, { room_rate_type: 0 })]),
            group(1, "Promotion", discount, [price(discountName, discount)]),
            group(2, "Fees", cleaning, [price(cleaningName, cleaning, { fee_type: 0 })]),
            group(4, "Taxes", taxes, [price("Tourist tax", touristTax), price("Destination Fees ", destinationFee)]),
          ],
          subtotal: total,
        },
      ],
      add_ons: [],
      other_items: [],
      add_ons_subtotal: 0,
      rate_policy_user_id: null,
      scheduled_payments: [{ type: "Payment", date_due: "On agreement", amount: total, is_current: true, status: "Scheduled" }],
      scheduled_damage_protection: [{ type: "Authorization", date_due: "On agreement", amount: 1500, is_current: true, status: "Scheduled" }],
      security_deposit: 0,
      total_scheduled_payments: total,
      total_to_collect_manually: 0,
      amount_gross: total,
      rental_agreement: PRIVATE.agreement,
      cancellation_policy_text: "100% of paid prepayments refundable when canceled 14 day(s) before arrival or earlier.\n0% refundable if canceled after.",
      security_deposit_text: "A pre-authorization of AED 1500 is held on 1 day(s) before arrival and voided on 2 day(s) after departure",
      is_verification: false,
    },
  ];
}

const STUDIO_STAY = { propertyId: 848600, roomTypeId: 915765 };
const ONE_BEDROOM_STAY = { propertyId: 761286, roomTypeId: 828417, cleaning: 250, cleaningName: "1 BR Cleaning Fee" };
const TWO_BEDROOM_STAY = { propertyId: 796112, roomTypeId: 863264, cleaning: 300, cleaningName: "2 BR Cleaning Fee" };
const LONG_STAY = "Minimum stay promotion";

/** Real amounts that Lodgify returned. Never use them as prices on the site. */
export const VERIFIED_QUOTES = Object.freeze({
  "studio, 2 nights": { ...STUDIO_STAY },
  "1 bedroom, 2 nights in January": { ...ONE_BEDROOM_STAY, arrival: "2027-01-08", departure: "2027-01-10", rate: 619, discount: -18.57, touristTax: 20, destinationFee: 42.03, taxes: 62.03, total: 912.46 },
  "studio, 7 nights in February": { ...STUDIO_STAY, arrival: "2027-02-02", departure: "2027-02-09", rate: 1649, discount: -164.9, discountName: LONG_STAY, touristTax: 70, destinationFee: 103.89, taxes: 173.89, total: 1857.99 },
  "studio, 7 nights": { ...STUDIO_STAY, arrival: "2027-01-31", departure: "2027-02-07", rate: 1648, discount: -164.8, discountName: LONG_STAY, touristTax: 70, destinationFee: 103.82, taxes: 173.82, total: 1857.02 },
  "studio, 28 nights": { ...STUDIO_STAY, arrival: "2027-01-31", departure: "2027-02-28", rate: 6537, discount: -1307.4, discountName: LONG_STAY, touristTax: 280, destinationFee: 366.07, taxes: 646.07, total: 6075.67 },
  "1 bedroom, 2 nights": { ...ONE_BEDROOM_STAY, rate: 1600, discount: -48, touristTax: 20, destinationFee: 108.64, taxes: 128.64, total: 1930.64 },
  "1 bedroom, 7 nights": { ...ONE_BEDROOM_STAY, arrival: "2027-01-20", departure: "2027-01-27", rate: 1919, discount: -191.9, discountName: LONG_STAY, touristTax: 70, destinationFee: 120.9, taxes: 190.9, total: 2168 },
  "1 bedroom, 28 nights": { ...ONE_BEDROOM_STAY, arrival: "2027-02-13", departure: "2027-03-13", rate: 7449, discount: -1489.8, discountName: LONG_STAY, touristTax: 280, destinationFee: 417.14, taxes: 697.14, total: 6906.34 },
  "2 bedroom, 2 nights": { ...TWO_BEDROOM_STAY, rate: 3200, discount: -96, touristTax: 20, destinationFee: 217.28, taxes: 237.28, total: 3641.28 },
  "2 bedroom, 7 nights": { ...TWO_BEDROOM_STAY, arrival: "2027-01-13", departure: "2027-01-20", rate: 4002, discount: -400.2, discountName: LONG_STAY, touristTax: 70, destinationFee: 252.13, taxes: 322.13, total: 4223.93 },
});

/** How Lodgify refuses a stay: status 400, code 666 and a sentence. */
export const quoteRefusal = (message) =>
  json({ message, code: 666, correlation_id: "private-correlation-id", event_id: null }, 400);

const ROOM_OF = { 848600: 915765, 761286: 828417, 796112: 863264 };
const DAY_MS = 86_400_000;
const shift = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** One period. `closed` is the ID of an owner's block. */
export const period = (start, end, available, closed = null) => ({
  start, end, available, closed_period: closed && { id: closed },
  // The contents of a booking are private and were never saved, so this one is invented.
  bookings: available || closed ? [] : [{ id: 1, guest_name: "Hidden Guest" }],
  channel_calendars: [],
});

/** GET /v2/availability/{id}, in the exact shape returned on 28 December 2026. */
export const availabilityAnswer = (propertyId, periods, roomTypeId = ROOM_OF[propertyId]) => [
  { user_id: 990011, property_id: propertyId, room_type_id: roomTypeId, periods },
];

/** What Lodgify really returned that day, for 28 December to 27 March. */
export const VERIFIED_PERIODS = Object.freeze({
  848600: [
    period("2026-12-28", "2027-01-02", 1), period("2027-01-03", "2027-01-30", 0), period("2027-01-31", "2027-03-27", 1),
  ],
  761286: [
    period("2026-12-28", "2026-12-31", 1), period("2027-01-01", "2027-01-07", 0), period("2027-01-08", "2027-01-10", 1),
    period("2027-01-11", "2027-01-19", 0, 5931852), period("2027-01-20", "2027-01-27", 1), period("2027-01-28", "2027-02-12", 0, 6092980),
    period("2027-02-13", "2027-03-27", 1),
  ],
  796112: [
    period("2026-12-28", "2027-01-01", 1), period("2027-01-02", "2027-01-12", 0), period("2027-01-13", "2027-01-28", 1),
    period("2027-01-29", "2027-01-30", 0), period("2027-01-31", "2027-01-31", 1), period("2027-02-01", "2027-03-27", 0, 6016727),
  ],
});

/**
 * What Lodgify's own booking widget showed the same day, for the same 90 nights:
 * runs of [isAvailable, isCheckInAvailable, number of nights]. It comes from the
 * undocumented checkout service, so it is evidence for tests and nothing else.
 */
export const WIDGET_FLAGS = Object.freeze({
  848600: [[1, 1, 5], [1, 0, 1], [0, 1, 28], [1, 1, 56]],
  761286: [[1, 1, 3], [1, 0, 1], [0, 1, 7], [1, 1, 2], [1, 0, 1], [0, 1, 9], [1, 1, 7], [1, 0, 1], [0, 1, 16], [1, 1, 43]],
  796112: [[1, 1, 4], [1, 0, 1], [0, 1, 11], [1, 1, 15], [1, 0, 1], [0, 1, 2], [1, 0, 1], [0, 1, 55]],
});

/** GET /v2/rates/calendar. On 3 January the real minimum is 4 nights, otherwise 2. */
export function rateCalendar(start, end, { minStay = (date) => (date === "2027-01-03" ? 4 : 2), maxStay = () => 365 } = {}) {
  const items = [];
  for (let date = start; date <= end; date = shift(date, 1)) {
    items.push({
      date, is_default: false,
      prices: [{ min_stay: minStay(date), max_stay: maxStay(date), price_per_day: 4321, price_per_additional_guest: 50, additional_guests_starts_from: 2 }],
    });
  }
  return { calendar_items: items, rate_settings: rateSettings() };
}

/** A fake Lodgify API for the given properties. Records every request. */
export function fakeLodgify(entries, { override } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: new URL(url), init });
    const { pathname, searchParams } = new URL(url);
    const custom = await override?.(pathname, searchParams, calls.length);
    if (custom) return custom;
    if (pathname === "/v2/properties") {
      const size = Number(searchParams.get("size"));
      const start = (Number(searchParams.get("page")) - 1) * size;
      return json({ count: entries.length, items: entries.slice(start, start + size).map((e) => e.item) });
    }
    const quoted = /^\/v2\/quote\/(\d+)$/.exec(pathname);
    if (quoted) {
      return json(quoteAnswer({
        propertyId: Number(quoted[1]),
        roomTypeId: Number(searchParams.get("roomTypes[0].Id")),
        arrival: searchParams.get("arrival"),
        departure: searchParams.get("departure"),
        people: Number(searchParams.get("roomTypes[0].guest_breakdown.adults")),
      }));
    }
    const calendarId = /^\/v2\/availability\/(\d+)$/.exec(pathname)?.[1];
    // Free for the whole range, unless a test says otherwise.
    if (calendarId) return json(availabilityAnswer(Number(calendarId), [period(searchParams.get("start"), searchParams.get("end"), 1)]));
    if (pathname === "/v2/rates/calendar") return json(rateCalendar(searchParams.get("StartDate"), searchParams.get("EndDate")));
    const id = Number(/^\/v2\/properties\/(\d+)\/rooms$/.exec(pathname)?.[1] ?? searchParams.get("houseId"));
    const entry = entries.find((e) => e.item.id === id);
    if (!entry) return json({ message: "Raw upstream message", code: 997 }, 404);
    return json(pathname === "/v2/rates/settings" ? entry.settings : entry.rooms);
  };
  return { fetchImpl, calls };
}
