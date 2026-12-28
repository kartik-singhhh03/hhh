import { publicTitle } from "../lib/propertyDisplay";

/**
 * Links to the enquiry forms that already say what the visitor was looking at. The
 * address holds short keys only, and the form accepts only the values below.
 */
const TOPICS = { stay: "Booking a Stay", management: "Holiday Home Management", general: "General Enquiry" };
const SERVICES = {
  management: "Holiday Home Management", "post-handover": "Post-Handover Services", setup: "Property Setup", reporting: "Revenue and Reporting", conversion: "Long-Term to Short-Term Conversion",
};
const PARTNERS = { agency: "Real Estate Agency", travel: "Travel Business", services: "Local Service Provider" };

export const contactLink = (topic, propertyId) => `/contact?topic=${topic}${propertyId ? `&home=${propertyId}` : ""}`;
export const ownerLink = (service) => `/property-owners${service ? `?service=${service}` : ""}#enquiry`;
export const partnerLink = (type) => `/partnerships${type ? `?partner=${type}` : ""}#enquiry`;

const pick = (table, key) => (key !== null && Object.hasOwn(table, key) ? table[key] : undefined);

/** First values of a form, from its address. Anything unknown is ignored. */
export function readPrefill(kind, search, properties) {
  const home = properties.find(({ id }) => String(id) === search.get("home"));
  const service = pick(SERVICES, search.get("service"));
  const found = {
    contact: { topic: pick(TOPICS, search.get("topic")), home: home && publicTitle(home) },
    owner: { services: service && [service] },
    partner: { partnerType: pick(PARTNERS, search.get("partner")) },
  }[kind];
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value !== undefined));
}
