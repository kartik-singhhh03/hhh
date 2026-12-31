import { NO_HOME } from "../../lib/shared/noHome.mjs";

/**
 * Links to the enquiry forms that already say what the visitor was looking at. The
 * address holds short keys only, and the form accepts only the values below.
 */
const TOPICS = { stay: "Booking a Stay", reservation: "Existing Reservation", offers: "Special Offers and Longer Stays", general: "General Enquiry" };
const SERVICES = {
  management: "Holiday Home Management", "post-handover": "Post-Handover Services", setup: "Property Setup", reporting: "Revenue and Reporting", conversion: "Long-Term to Short-Term Conversion", support: "Existing Owner Support",
};
const PARTNERS = { agency: "Real Estate Agency", travel: "Travel Business", services: "Local Service Provider" };

export const contactLink = (topic, propertyId) => `/contact?topic=${topic}${propertyId ? `&home=${propertyId}` : ""}#enquiry`;
export const ownerLink = (service) => `/property-owners${service ? `?service=${service}` : ""}#enquiry`;
export const partnerLink = (type) => `/partnerships${type ? `?partner=${type}` : ""}#enquiry`;

const pick = (table, key) => (key !== null && Object.hasOwn(table, key) ? table[key] : undefined);

/** First values of a form, from its address. Anything unknown is ignored. */
export function readPrefill(kind, search, properties) {
  const home = properties.find(({ id }) => String(id) === search.get("home"));
  const service = pick(SERVICES, search.get("service"));
  const topic = pick(TOPICS, search.get("topic"));
  const found = {
    contact: { topic, home: home ? String(home.id) : topic === TOPICS.general ? NO_HOME : undefined },
    owner: { services: service && [service] },
    partner: { partnerType: pick(PARTNERS, search.get("partner")) },
  }[kind];
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value !== undefined));
}
