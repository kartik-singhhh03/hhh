import { DESTINATION_PHOTOS } from "./destinationPhotos.js";

/**
 * Text of the other guest pages. Nothing here may state an amount, a deadline, a
 * discount or a refund promise until the owner has approved it.
 */
export const BOOKING_STEPS = [
  { title: "Choose Your Property", text: "Explore our holiday homes and select the one that suits your stay." },
  { title: "Select Your Dates", text: "Use the property’s live availability calendar to choose your arrival and departure." },
  { title: "Review Your Price", text: "Check the current price for your stay, with the rental amount, any discount and the listed charges." },
  { title: "Continue to Secure Checkout", text: "We check the dates and price once more, then open the Lodgify checkout for exactly that home." },
  { title: "Complete Your Reservation", text: "Complete the booking and payment on Lodgify. Your reservation is confirmed only when Lodgify confirms it." },
];

/** Topics that wait for the owner. Each says where the guest finds the answer now. */
export const BOOKING_TERMS = [
  { id: "conditions", title: "Booking conditions", text: "The conditions of your reservation are shown during the Lodgify checkout and in your reservation agreement. Please read them before you complete your booking." },
  { id: "cancellation", title: "Cancellation and refunds", text: "The cancellation terms that apply to your stay are shown during the checkout. Whether a refund is possible depends on those terms." },
  { id: "payment", title: "Payment", text: "You pay on Lodgify’s checkout page. It shows the amount and the payment dates of your reservation before you complete it." },
  { id: "identification", title: "Guest identification", text: "The house rules on the property page describe guest registration for that home. You receive any further instructions through the booking process." },
  { id: "changes", title: "Changes to a reservation", text: "Changes depend on your reservation terms and on availability. Please contact our team before you make other plans." },
  { id: "responsibilities", title: "Guest responsibilities", text: "Please follow the house rules of your home. They are listed on its property page." },
  { id: "access", title: "Access to the property", text: "Arrival and access instructions are sent to you before your stay." },
  { id: "fees", title: "Additional fees", text: "The price check lists the charges included in your total. The house rules mention charges for extra services or lost items." },
];

export const PRE_ARRIVAL = [
  { icon: "fact_check", title: "Before arrival", text: "Read the house rules of your home, and check your dates and number of guests in your booking details." },
  { icon: "mark_email_read", title: "Booking confirmation", text: "Your confirmation comes from Lodgify after you complete the checkout. Keep it with your travel documents." },
  { icon: "badge", title: "Identification and documents", text: "The house rules describe guest registration. You are told what is needed for your reservation through the booking process or by our team." },
  { icon: "key", title: "Check-in and access", text: "The instructions for your home are sent to you before arrival. Contact us if you have not received them." },
  { icon: "support_agent", title: "During your stay", text: "Use the contact details in your arrival message if you need help." },
  { icon: "luggage", title: "Preparing to check out", text: "Check the check-out time on your property page, take all your belongings, and follow the instructions for your home." },
  { icon: "build", title: "Maintenance", text: "Tell our team what is not working and where, so that we can arrange the next step." },
  { icon: "report", title: "Damage or missing items", text: "Tell our team as soon as you notice it. A photo helps." },
];

/**
 * Real places, checked on 28 and 31 December 2026 with Ras Al Khaimah's official
 * tourism site (visitrasalkhaimah.com). No distances, times, prices or opening hours.
 *
 * `url`: a page of that site about the place. Only addresses found there are used.
 * `scene`: another drawing than that of its theme.
 * `photo`: the company's own photo of this place. All others are shown as a drawn card.
 */
const guide = (path) => `https://visitrasalkhaimah.com/${path}/`;

export const EXPLORE_RAK = [
  { id: "beaches", label: "Beach", title: "Beaches and waterfront", text: "Calm water, pale sand, and a coastline that changes from resort islands to quiet lagoons.", places: [
    { name: "Mina Al Arab", text: "A waterfront community with sandy beaches and protected coastal wetlands. Hayat Island is part of it.", url: guide("location/place/mina-al-arab"), photo: DESTINATION_PHOTOS.minaAlArab },
    { name: "Al Marjan Island", text: "A group of man-made islands known for beaches and resorts.", url: guide("blog/the-4-best-beaches-in-ras-al-khaimah"), photo: DESTINATION_PHOTOS.marjanIsland },
    { name: "Flamingo Beach", icon: "beach_access", text: "Named after the flamingos that visit the mangroves nearby.", url: guide("discover/attractions/flamingo-beach") },
  ] },
  { id: "nature", label: "Nature", title: "Nature and mountains", text: "From the ridges of the Hajar range down to still water at the edge of the Gulf.", places: [
    { name: "Jebel Jais", icon: "landscape", text: "A mountain in the Hajar range with viewing decks. Many visitors come for sunset.", url: guide("location/place/jebel-jais") },
    { name: "Mangroves of Mina Al Arab", icon: "waves", scene: "beaches", text: "Shallow coastal waters that are home to birdlife.", url: guide("location/place/mina-al-arab") },
  ] },
  { id: "culture", label: "Culture", title: "Culture and history", text: "Forts, a museum and an old coastal village tell the story of the emirate.", places: [
    { name: "Dhayah Fort", icon: "shield", text: "A restored hilltop fort from the emirate’s past.", url: guide("discover/attractions/dhayah-fort") },
    { name: "National Museum of Ras Al Khaimah", icon: "account_balance", text: "Archaeology and local history, inside a fort that was once a home of the ruling family.", url: guide("discover/attractions/national-museum-of-ras-al-khaimah") },
    { name: "Al Jazeera Al Hamra", icon: "home_work", text: "A traditional neighbourhood that shows how people lived here in the past.", url: guide("discover/attractions/al-jazeera-al-hamra") },
  ] },
  { id: "family", label: "Shopping and dining", title: "Family days, shopping and dining", text: "For an easy afternoon indoors, or an evening by the water.", places: [
    { name: "Al Hamra Mall", icon: "family_restroom", text: "Shops, a food court and entertainment in Al Hamra Village.", url: guide("discover/shopping/al-hamra-mall") },
    { name: "Manar Mall", icon: "apartment", text: "A waterfront mall in the centre of the city.", url: guide("discover/shopping/manar-mall") },
    { name: "Al Hamra Marina", icon: "waves", scene: "beaches", text: "A meeting place for sailing and water sports.", url: guide("location/place/al-hamra") },
  ] },
];
