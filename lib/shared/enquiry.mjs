import { checkContactDate, isSlotPast, TIME_SLOTS } from "./contactTime.mjs";
import { NO_HOME } from "./noHome.mjs";
import { isE164 } from "./phone.mjs";

/**
 * The enquiry forms: their fields, limits and checks. The browser uses this
 * to help the visitor. The server uses it again, and only the server's answer counts.
 */
const EMAIL = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]{2,}$/;
const HOME_ID = /^[1-9]\d{0,14}$/;

/** Every form starts with the same questions. `group` decides where the form shows a field. */
const CONTACT_FIELDS = [
  { name: "email", label: "Email Address", type: "email", required: true, max: 200, autoComplete: "email", wide: true, group: "you" },
  { name: "firstName", label: "First Name", required: true, max: 60, autoComplete: "given-name", group: "you" },
  { name: "lastName", label: "Last Name", required: true, max: 60, autoComplete: "family-name", group: "you" },
  { name: "phone", label: "Phone Number", type: "phone", required: true, max: 20, autoComplete: "tel", wide: true, group: "you" },
  { name: "date", label: "Preferred Contact Date", type: "date", required: true, max: 10, group: "when" },
  { name: "time", label: "Preferred Contact Time", type: "time", required: true, max: 5, group: "when" },
];
const NOTES = {
  name: "message", label: "How can we help you?", type: "textarea", max: 2000, wide: true, group: "about",
  placeholder: "Tell us a little about your enquiry, preferred stay or any questions you have.",
};
const CONSENT = { name: "consent", label: "Consent", type: "consent", required: true, group: "consent" };

const STAY = "Booking a Stay";
const GENERAL = "General Enquiry";
/** These, and every question about one of the homes, are for the reservations team. */
const GUEST_TOPICS = [STAY, "Existing Reservation", "Special Offers and Longer Stays"];
const OWNER_TOPIC = "Property Owner Enquiry";

export const ENQUIRY_FORMS = Object.freeze({
  contact: [
    ...CONTACT_FIELDS,
    // The page offers the homes that Lodgify lists. The server looks the number up again.
    { name: "home", label: "Rental", type: "home", required: true, max: 15, wide: true, group: "about" },
    { name: "topic", label: "What is it about?", type: "select", options: [...GUEST_TOPICS, OWNER_TOPIC, GENERAL], wide: true, group: "about" },
    NOTES, CONSENT,
  ],
  owner: [
    ...CONTACT_FIELDS,
    { name: "location", label: "Property Location or Community", max: 120, group: "about" },
    { name: "propertyType", label: "Property Type", type: "select", options: ["Apartment", "Villa", "Townhouse", "Other"], group: "about" },
    { name: "bedrooms", label: "Bedrooms", type: "select", options: ["Studio", "1", "2", "3", "4 or more"], group: "about" },
    { name: "status", label: "Current Status", type: "select", options: ["New", "Furnished", "Tenanted", "Vacant", "Other"], group: "about" },
    { name: "residence", label: "Where are you based?", type: "select", options: ["In the UAE", "Overseas"], group: "about" },
    { name: "services", label: "Services You Are Interested In", type: "checkboxes", wide: true, group: "about", options: [
      "Holiday Home Management", "Post-Handover Services", "Property Setup", "Revenue and Reporting", "Long-Term to Short-Term Conversion", "Existing Owner Support",
    ] },
    { ...NOTES, placeholder: "Tell us a little about your property and what you have in mind." }, CONSENT,
  ],
  partner: [
    ...CONTACT_FIELDS,
    { name: "company", label: "Company", max: 120, autoComplete: "organization", group: "about" },
    { name: "partnerType", label: "Type of Business", type: "select", required: true, options: ["Real Estate Agency", "Travel Business", "Local Service Provider", "Other"], group: "about" },
    { ...NOTES, placeholder: "Tell us about your business and how you would like to work together." }, CONSENT,
  ],
});

/** What an enquiry is about, in the words of the emails. A chosen home without a topic is a question about a stay. */
export function categoryOf(kind, { topic, home, services } = {}) {
  if (kind === "partner") return "Partnership Enquiry";
  if (kind === "owner") return services?.length === 1 ? `${OWNER_TOPIC}: ${services[0]}` : OWNER_TOPIC;
  return topic ?? (home && home !== NO_HOME ? STAY : GENERAL);
}

/** Whether the reservations team should answer it, instead of the general mailbox. */
export const isForReservations = (kind, { topic, home } = {}) =>
  kind === "contact" && topic !== OWNER_TOPIC && (GUEST_TOPICS.includes(topic) || Boolean(home && home !== NO_HOME));

/** Short number of an enquiry, for the visitor and the team. It is the same for a repeated try. */
export const referenceOf = (submissionId) => `HHH-${submissionId.slice(0, 8).toUpperCase()}`;

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** Removes control characters. Only a message may keep its line breaks. */
function clean(value, keepLines) {
  const text = value.replace(/\r\n?/g, "\n").replace(keepLines ? /[^\P{Cc}\n]/gu : /\p{Cc}+/gu, keepLines ? "" : " ");
  return text.trim();
}

const CHECKS = {
  email: (value) => (EMAIL.test(value) ? null : "invalid"),
  phone: (value) => (isE164(value) ? null : "invalid"),
  home: (value) => (value === NO_HOME || HOME_ID.test(value) ? null : "invalid"),
  date: (value, now) => checkContactDate(value, now),
  time: (value, now, values) => {
    if (!TIME_SLOTS.includes(value)) return "invalid";
    return values.date && isSlotPast(values.date, value, now) ? "past" : null;
  },
};

/**
 * @returns {{ values: object, errors: Record<string, "required" | "invalid" | "too_long" | "past" | "too_far"> }}
 *   Unknown fields are dropped. `errors` is empty when the enquiry may be sent.
 */
export function checkEnquiry(kind, input, now = Date.now()) {
  const values = {};
  const errors = {};
  const source = isObject(input) ? input : {};
  for (const field of ENQUIRY_FORMS[kind]) {
    const raw = Object.hasOwn(source, field.name) ? source[field.name] : undefined;
    if (field.type === "consent") {
      if (raw === true) values[field.name] = true; // anything else is no consent
      else errors[field.name] = "required";
      continue;
    }
    if (field.type === "checkboxes") {
      if (raw === undefined) continue;
      if (!Array.isArray(raw) || raw.some((item) => !field.options.includes(item))) errors[field.name] = "invalid";
      else if (raw.length) values[field.name] = [...new Set(raw)];
      continue;
    }
    if (raw !== undefined && typeof raw !== "string") {
      errors[field.name] = "invalid";
      continue;
    }
    const value = clean(raw ?? "", field.type === "textarea");
    if (!value) {
      if (field.required) errors[field.name] = "required";
      continue;
    }
    const problem =
      field.max && value.length > field.max ? "too_long"
        : field.options && !field.options.includes(value) ? "invalid"
          : CHECKS[field.type]?.(value, now, values) ?? null;
    if (problem) errors[field.name] = problem;
    else values[field.name] = value;
  }
  return { values, errors };
}
