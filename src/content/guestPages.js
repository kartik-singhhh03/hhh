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
 * Real places, checked on 28 December 2026 with Ras Al Khaimah's official tourism
 * site (visitrasalkhaimah.com). No distances, times, prices or opening hours.
 */
export const OFFICIAL_GUIDE_URL = "https://visitrasalkhaimah.com/";
export const EXPLORE_RAK = [
  { id: "beaches", icon: "beach_access", title: "Beaches and waterfront", places: [
    { name: "Mina Al Arab", text: "A waterfront community with sandy beaches and protected coastal wetlands. Hayat Island is part of it." },
    { name: "Al Marjan Island", text: "A group of man-made islands known for beaches and resorts." },
    { name: "Flamingo Beach", text: "Named after the flamingos that visit the mangroves nearby." },
  ] },
  { id: "nature", icon: "landscape", title: "Nature and mountains", places: [
    { name: "Jebel Jais", text: "A mountain in the Hajar range with viewing decks. Many visitors come for sunset." },
    { name: "Mangroves of Mina Al Arab", text: "Shallow coastal waters that are home to birdlife." },
  ] },
  { id: "culture", icon: "account_balance", title: "Culture and history", places: [
    { name: "National Museum of Ras Al Khaimah", text: "Archaeology and local history, inside a fort that was once a home of the ruling family." },
    { name: "Dhayah Fort", text: "A restored hilltop fort from the emirate’s past." },
    { name: "Al Jazeera Al Hamra", text: "A traditional neighbourhood that shows how people lived here in the past." },
  ] },
  { id: "family", icon: "family_restroom", title: "Family days, shopping and dining", places: [
    { name: "Al Hamra Mall", text: "Shops, a food court and entertainment in Al Hamra Village." },
    { name: "Manar Mall", text: "A waterfront mall in the centre of the city." },
    { name: "Al Hamra Marina", text: "A meeting place for sailing and water sports." },
  ] },
];
