/** Lodgify amenity code → [category, label]. Codes seen in the live account. */
const KNOWN = {
  CookingEatingCoffeeMachine: ["Kitchen", "Coffee machine"],
  CookingEatingCookingUtensils: ["Kitchen", "Cooking utensils"],
  CookingEatingDishWasher: ["Kitchen", "Dishwasher"],
  CookingEatingKitchenStove: ["Kitchen", "Stove"],
  CookingEatingKitchenette: ["Kitchen", "Kitchenette"],
  CookingEatingMicrowave: ["Kitchen", "Microwave"],
  CookingEatingOven: ["Kitchen", "Oven"],
  CookingEatingRefrigerator: ["Kitchen", "Refrigerator"],
  CookingEatingToaster: ["Kitchen", "Toaster"],
  EntertainmentInternet: ["Internet", "Wi-Fi"],
  EntertainmentTVAntenna: ["Entertainment", "TV"],
  HeatingACAirConditioning: ["Heating and cooling", "Air conditioning"],
  HeatingACGeneral: ["Heating and cooling", "Heating"],
  LaundryClothesDryer: ["Laundry", "Clothes dryer"],
  LaundryHangers: ["Laundry", "Hangers"],
  LaundryIronAndBoard: ["Laundry", "Iron and board"],
  LaundryWashingMachine: ["Laundry", "Washing machine"],
  MiscellaneousCarbonMonoxideDetector: ["Safety", "Carbon monoxide detector"],
  MiscellaneousFireExtinguisher: ["Safety", "Fire extinguisher"],
  MiscellaneousFirstAidKit: ["Safety", "First aid kit"],
  MiscellaneousSafe: ["Safety", "Safe"],
  MiscellaneousSmokeDetector: ["Safety", "Smoke detector"],
  ParkingGeneral: ["Parking", "Parking available"],
  ParkingOptionIncluded: ["Parking", "Parking included"],
  SanitaryBidet: ["Bathroom", "Bidet"],
  SanitaryBlowDryer: ["Bathroom", "Hair dryer"],
  SanitaryEssentials: ["Bathroom", "Essentials"],
  SanitaryShower: ["Bathroom", "Shower"],
  SanitaryTowelSet: ["Bathroom", "Towels"],
  SleepingBedLinen: ["Bedroom", "Bed linen"],
};

/** Codes that carry a quantity: [category, singular, plural]. */
const COUNTED = {
  RoomsBalcony: ["Rooms", "balcony", "balconies"],
  RoomsBathroom: ["Rooms", "bathroom", "bathrooms"],
  RoomsBedroom: ["Rooms", "bedroom", "bedrooms"],
  RoomsDiningRoom: ["Rooms", "dining room", "dining rooms"],
  RoomsKitchen: ["Rooms", "kitchen", "kitchens"],
  RoomsLivingRoom: ["Rooms", "living room", "living rooms"],
  RoomsToilet: ["Rooms", "toilet", "toilets"],
  SleepingKingBed: ["Bedroom", "king bed", "king beds"],
  SleepingQueenBed: ["Bedroom", "queen bed", "queen beds"],
  SleepingStudioCouch: ["Bedroom", "sofa bed", "sofa beds"],
};

const GROUP_CATEGORY = {
  cooking: "Kitchen", entertainment: "Entertainment", heating: "Heating and cooling",
  laundry: "Laundry", miscellaneous: "Other", outside: "Outdoor", parking: "Parking",
  sanitary: "Bathroom", sleeping: "Bedroom",
};

function describe(group, amenity) {
  const code = typeof amenity?.name === "string" ? amenity.name : "";
  if (Object.hasOwn(KNOWN, code)) return KNOWN[code];
  if (Object.hasOwn(COUNTED, code)) {
    const [category, one, many] = COUNTED[code];
    const count = Number(amenity.prefix);
    if (!Number.isInteger(count) || count < 1 || count > 50) return null;
    return [category, `${count} ${count === 1 ? one : many}`];
  }
  /*
   * A new amenity added in Lodgify should appear without a code change, but
   * only when Lodgify sends ordinary words rather than an internal code.
   */
  const text = typeof amenity?.text === "string" ? amenity.text.trim() : "";
  const looksInternal = !text || text === code || /[a-z][A-Z]|[_<>{}\d]/.test(text) || text.length > 60;
  if (looksInternal || !Object.hasOwn(GROUP_CATEGORY, group)) return null;
  return [GROUP_CATEGORY[group], text];
}

/** @returns {Array<{ category: string, items: string[] }>} */
export function normalizeAmenities(groups) {
  if (!groups || typeof groups !== "object") return [];
  const categories = new Map();
  for (const [group, amenities] of Object.entries(groups)) {
    if (!Array.isArray(amenities)) continue;
    for (const amenity of amenities) {
      const described = describe(group, amenity);
      if (!described) continue;
      const [category, label] = described;
      if (!categories.has(category)) categories.set(category, new Set());
      categories.get(category).add(label);
    }
  }
  return [...categories].map(([category, items]) => ({ category, items: [...items] }));
}

/** Total beds, from the bed types Lodgify lists. Null when any count is unclear. */
export function countBeds(groups) {
  const beds = (Array.isArray(groups?.sleeping) ? groups.sleeping : []).filter(
    (amenity) => /^Sleeping\w*(?:Bed|Beds|Couch)$/.test(amenity?.name ?? "") && Object.hasOwn(amenity, "prefix") && amenity.prefix !== null,
  );
  let total = 0;
  for (const { prefix } of beds) {
    const count = Number(prefix);
    if (!Number.isInteger(count) || count < 1 || count > 50) return null;
    total += count;
  }
  return total || null;
}
