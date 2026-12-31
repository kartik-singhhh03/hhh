import { contactLink } from "./enquiryLinks";

/**
 * Guest FAQ. Rules for this file:
 *
 * - Facts about homes come from Lodgify at the moment of reading. They are never
 *   written here, so they cannot go out of date.
 * - Where the owner has not approved a policy, the answer says where the guest
 *   finds the terms. It never states an amount, a deadline or a promise.
 *
 * An answer is `{ text, list?, links? }`, or a function of the property list.
 */
import { formatTime, getPropertyRoutePath, publicTitle } from "../lib/propertyDisplay";

export const SEE_BOOKING_TERMS = "Please refer to the terms provided during your booking.";
export const CONFIRM_FIRST = "Contact our team for confirmation before arrival.";
export const SECURITY_MESSAGE =
  "Any security, damage-protection or card-authorisation requirements applicable to your reservation will be communicated through the booking process and applicable reservation agreement. Please review these terms before completing your booking.";

const CONTACT = { to: "/contact", label: "Contact our team" };
/** For guests who have already booked: the form starts with "Existing Reservation". */
const MY_STAY = { to: contactLink("reservation"), label: "Ask about your reservation" };
const TERMS = { to: "/booking-terms", label: "About booking terms" };
const HOMES = { to: "/#property", label: "See all holiday homes" };
const homeLinks = (properties) => (properties.length ? properties.map((p) => ({ to: getPropertyRoutePath(p), label: publicTitle(p) })) : [HOMES]);

const amenityItems = (property) => property.amenities.flatMap((group) => group.items);
/** One line per home, only for homes where Lodgify gives the fact. */
const perHome = (properties, describe) =>
  properties.map((p) => ({ name: publicTitle(p), fact: describe(p) })).filter(({ fact }) => fact).map(({ name, fact }) => `${name}: ${fact}`);

/** "3:00 PM" when all homes agree, otherwise a list. */
function timeAnswer(properties, field, before, after) {
  const known = properties.filter((p) => formatTime(p[field]));
  const times = [...new Set(known.map((p) => formatTime(p[field])))];
  if (times.length === 0) return { text: `The ${after} time is shown on each property page and in your booking details.`, links: homeLinks(properties) };
  if (times.length === 1 && known.length === properties.length) return { text: `${before} ${times[0]} for all our homes. It is also shown on each property page.` };
  return { text: `It depends on the home:`, list: perHome(known, (p) => formatTime(p[field])) };
}

export const FAQ_CATEGORIES = [
  {
    id: "booking", title: "Booking and Reservations", icon: "event_available",
    questions: [
      { id: "how-to-book", q: "How do I book a holiday home?", a: (properties) => ({
        text: "Open the page of the home you like, choose your dates and number of guests, and check the price. Then select “Continue to Secure Checkout”. Your reservation is completed through our secure booking platform, Lodgify.",
        links: homeLinks(properties) }) },
      { id: "check-availability", q: "How do I check availability?", a: { text: "Each home has its own live calendar on its page. It shows which dates are free and which dates can be used for arrival.", links: [HOMES] } },
      { id: "booking-price", q: "How do I receive my booking price?", a: { text: "Choose your dates and guests on the property page and select “Check price”. You see the current total for exactly that stay, with the charges listed. Prices can change until you complete your booking." } },
      { id: "confirmation", q: "Where is my reservation confirmed?", a: { text: "Lodgify confirms your reservation after you complete the checkout there. Choosing dates, checking a price or opening the checkout does not reserve anything." } },
      { id: "modify", q: "Can I modify my reservation?", a: { text: `Changes depend on the terms of your reservation and on availability. ${SEE_BOOKING_TERMS} Our team can tell you what is possible.`, links: [TERMS, MY_STAY] } },
      { id: "booking-help", q: "Who should I contact for booking assistance?", a: { text: "Our team is happy to help before, during and after your booking.", links: [CONTACT] } },
    ],
  },
  {
    id: "homes", title: "Property Information", icon: "apartment",
    questions: [
      { id: "which-homes", q: "What properties are available?", a: (properties) => ({
        text: properties.length ? "These are our current holiday homes:" : "You find all our current holiday homes on the homepage.", links: homeLinks(properties) }) },
      { id: "where", q: "Where are the properties located?", a: (properties) => ({
        text: "All our homes are in Ras Al Khaimah, United Arab Emirates. We show the general area here. You receive arrival details for your home after booking.", list: perHome(properties, (p) => p.city) }) },
      { id: "capacity", q: "How many guests can each property accommodate?", a: (properties) => ({
        text: "Each home has a maximum number of guests. The price check does not accept more.", list: perHome(properties, (p) => p.maxGuests && `up to ${p.maxGuests} guests`) }) },
      { id: "facilities", q: "What facilities are available?", a: (properties) => ({
        text: "Facilities differ from home to home. The property page lists what is recorded for that home. If something is important to you and not listed, please ask us first.", links: [...homeLinks(properties), CONTACT] }) },
      { id: "wifi-parking", q: "Are Wi-Fi and parking available?", a: (properties) => ({
        text: properties.length ? "This is what is recorded for each home:" : "Please see the facilities on each property page.",
        list: perHome(properties, (p) => amenityItems(p).filter((item) => /wi-?fi|parking/i.test(item)).join(", ")) }) },
      { id: "families", q: "Are the properties suitable for families?", a: (properties) => ({
        text: `Homes differ in size and in the guests they can host. Please read the capacity and house rules on the property page. If you travel with children, contact us before you book.`, links: [...homeLinks(properties), CONTACT] }) },
    ],
  },
  {
    id: "arrival", title: "Check-in and Check-out", icon: "key",
    questions: [
      { id: "check-in", q: "What time is check-in?", a: (properties) => timeAnswer(properties, "checkInTime", "Check-in is from", "check-in") },
      { id: "check-out", q: "What time is check-out?", a: (properties) => timeAnswer(properties, "checkOutTime", "Check-out is by", "check-out") },
      { id: "instructions", q: "How will I receive check-in instructions?", a: { text: "The instructions for your home are sent to you before your arrival. If you have not received them, please contact our team.", links: [CONTACT] } },
      { id: "early", q: "Is early check-in available?", a: { text: `It is not guaranteed. It depends on availability and may cost extra. ${CONFIRM_FIRST}`, links: [CONTACT] } },
      { id: "late", q: "Is late checkout available?", a: { text: `It is not guaranteed. It depends on availability and may cost extra. Contact our team for confirmation before you plan around it.`, links: [CONTACT] } },
    ],
  },
  {
    id: "payment", title: "Payments and Cancellation", icon: "credit_card",
    questions: [
      { id: "payments", q: "How are payments handled?", a: { text: "You pay on Lodgify’s checkout page, not on this website. The checkout shows what is due for your reservation, and when, before you complete it." } },
      { id: "methods", q: "What payment methods are accepted?", a: { text: "The checkout page shows the payment methods available for your reservation." } },
      { id: "cancellation", q: "What is the cancellation policy?", a: { text: `The cancellation terms that apply to your stay are shown during the booking. ${SEE_BOOKING_TERMS}`, links: [TERMS] } },
      { id: "refunds", q: "Are refunds available?", a: { text: "That depends on the cancellation terms of your reservation. Please read them before you complete your booking.", links: [TERMS, MY_STAY] } },
      { id: "charges", q: "Are there additional charges?", a: { text: "The price check lists the charges that are part of your total, such as cleaning and local taxes. The house rules on each property page mention charges for extra services or lost items.", links: [HOMES, { to: "/security-deposit", label: "About security deposits" }] } },
    ],
  },
  {
    id: "stay", title: "During the Stay", icon: "support_agent",
    questions: [
      { id: "assistance", q: "Who do I contact if I need assistance?", a: { text: "Use the contact details in your arrival message, or contact our team.", links: [CONTACT] } },
      { id: "damage", q: "What should I do if something is damaged?", a: { text: "Tell our team as soon as you notice it, and send a photo if you can. We will explain the next step for your reservation.", links: [MY_STAY] } },
      { id: "maintenance", q: "What happens if I need maintenance assistance?", a: { text: "Report the problem to our team and describe where it is. We will tell you how it will be handled.", links: [CONTACT] } },
      { id: "rules", q: "What are the house rules?", a: (properties) => ({ text: "Each home has its own house rules. You find them on the property page. Please read them before you book.", links: homeLinks(properties) }) },
    ],
  },
  {
    id: "rak", title: "Ras Al Khaimah", icon: "landscape",
    questions: [
      { id: "attractions", q: "What attractions are nearby?", a: { text: "Ras Al Khaimah has beaches, mountains and historic places. Our short guide introduces some of them.", links: [{ to: "/explore-rak", label: "Explore Ras Al Khaimah" }] } },
      { id: "food-beaches", q: "Are restaurants and beaches nearby?", a: { text: "Our homes are in waterfront areas. The description on each property page tells you more about its surroundings.", links: [HOMES, { to: "/explore-rak", label: "Beaches and dining in our guide" }] } },
      { id: "getting-around", q: "How can guests explore Ras Al Khaimah?", a: { text: "The places in our guide are spread across the emirate, so plan your transport ahead. Please check opening times with each place before you go.", links: [{ to: "/explore-rak", label: "Explore Ras Al Khaimah" }] } },
    ],
  },
];

export const answerFor = (question, properties) => (typeof question.a === "function" ? question.a(properties) : question.a);
