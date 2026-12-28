/**
 * The enquiry forms: their fields, limits and checks. The browser uses this
 * to help the visitor. The server uses it again, and only the server's answer counts.
 */
const EMAIL = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]{2,}$/;
const PHONE = /^[+\d][\d\s().-]{5,}$/;

const name = { name: "name", label: "Full name", required: true, max: 100, autoComplete: "name" };
const email = { name: "email", label: "Email address", type: "email", required: true, max: 200, autoComplete: "email" };
const phone = { name: "phone", label: "Phone", type: "tel", max: 40, autoComplete: "tel" };
const location = { name: "location", label: "Property location or community", max: 120 };

/** How an enquiry is called in the emails. */
export const ENQUIRY_NAMES = Object.freeze({ contact: "Website enquiry", owner: "Property owner enquiry", partner: "Partnership enquiry" });

export const ENQUIRY_FORMS = Object.freeze({
  contact: [
    name, email, phone,
    { name: "topic", label: "Enquiry type", type: "select", required: true, options: [
      "Booking a Stay", "Holiday Home Management", "Post-Handover Services", "Property Setup", "Existing Owner Support", "General Enquiry",
    ] },
    // The page offers the homes that Lodgify lists. The server only treats it as text.
    { name: "home", label: "Holiday home", type: "home", max: 120 },
    location,
    { name: "message", label: "Message", type: "textarea", required: true, max: 3000 },
  ],
  owner: [
    name, email, phone, location,
    { name: "propertyType", label: "Property type", type: "select", options: ["Apartment", "Villa", "Townhouse", "Other"] },
    { name: "bedrooms", label: "Bedrooms", type: "select", options: ["Studio", "1", "2", "3", "4 or more"] },
    { name: "status", label: "Current status", type: "select", options: ["New", "Furnished", "Tenanted", "Vacant", "Other"] },
    { name: "residence", label: "Where are you based?", type: "select", options: ["In the UAE", "Overseas"] },
    { name: "services", label: "Services you are interested in", type: "checkboxes", options: [
      "Holiday Home Management", "Post-Handover Services", "Property Setup", "Revenue and Reporting", "Long-Term to Short-Term Conversion",
    ] },
    { name: "message", label: "Anything else we should know?", type: "textarea", max: 3000 },
  ],
  partner: [
    name, email, phone,
    { name: "company", label: "Company", max: 120, autoComplete: "organization" },
    { name: "partnerType", label: "Type of business", type: "select", required: true, options: ["Real Estate Agency", "Travel Business", "Local Service Provider", "Other"] },
    { name: "message", label: "How would you like to work together?", type: "textarea", required: true, max: 3000 },
  ],
});

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** Removes control characters. Only a message may keep its line breaks. */
function clean(value, keepLines) {
  const text = value.replace(/\r\n?/g, "\n").replace(keepLines ? /[^\P{Cc}\n]/gu : /\p{Cc}+/gu, keepLines ? "" : " ");
  return text.trim();
}

/**
 * @returns {{ values: object, errors: Record<string, "required" | "invalid" | "too_long"> }}
 *   Unknown fields are dropped. `errors` is empty when the enquiry may be sent.
 */
export function checkEnquiry(kind, input) {
  const values = {};
  const errors = {};
  const source = isObject(input) ? input : {};
  for (const field of ENQUIRY_FORMS[kind]) {
    const raw = Object.hasOwn(source, field.name) ? source[field.name] : undefined;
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
    if (field.max && value.length > field.max) errors[field.name] = "too_long";
    else if (field.options && !field.options.includes(value)) errors[field.name] = "invalid";
    else if (field.type === "email" && !EMAIL.test(value)) errors[field.name] = "invalid";
    else if (field.type === "tel" && !PHONE.test(value)) errors[field.name] = "invalid";
    else values[field.name] = value;
  }
  return { values, errors };
}
