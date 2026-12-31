/**
 * Business information that Lodgify does not provide.
 *
 * A value may be used on the website only when its status is "approved".
 * "pending" entries hold null: do not fill them with guesses or demo data.
 * Property facts, prices and availability belong to Lodgify, not here.
 * This file can reach the browser, so it must never contain secrets.
 */
const approved = (value) => Object.freeze({ status: "approved", value });
const pending = () => Object.freeze({ status: "pending", value: null });

export const businessConfig = Object.freeze({
  legalName: approved("Holiday Home Host FZ-LLC"), // supplied by the client, 28 December 2026
  founderName: approved("Daria"), // confirmed 28 December 2026
  founderBiography: pending(),
  founderPhotograph: pending(),
  team: pending(),
  commissionPercentage: pending(),
  // Contact details and registration: confirmed by the client, 31 December 2026.
  publicPhone: approved("+971501522647"),
  secondaryPhone: approved("+971585018581"),
  whatsappNumber: approved("971585018581"), // digits only; the floating button and all WhatsApp links use it
  generalEmail: approved("info@holidayhomehost.ae"), // also receives the enquiry forms
  bookingEmail: approved("reservations@holidayhomehost.ae"), // also receives enquiries about a stay
  otherEmails: approved(Object.freeze(["aline@holidayhomehost.ae", "fadi@holidayhomehost.ae"])), // no role is known
  licence: approved(Object.freeze({
    authority: "Licensed by Ras Al Khaimah Economic Zone (RAKEZ)",
    number: "45032334",
    place: "Ras Al Khaimah, United Arab Emirates",
  })),
  serviceAreas: pending(),
  raktdaLicence: pending(),
  privacyPolicy: pending(),
  termsOfService: pending(),
  instagramUrl: approved("https://www.instagram.com/holidayhomehost"), // linked from the company's own website
  linkedinUrl: pending(),
  securityDepositPolicy: pending(),
});

/** "+971501522647" → "+971 50 152 2647" */
export const formatPhone = (phone) => phone.replace(/^(\+971)(\d{2})(\d{3})(\d{4})$/, "$1 $2 $3 $4");

/** Returns an approved value, or null when the owner has not confirmed it. */
export function getApprovedBusinessValue(key) {
  if (!Object.hasOwn(businessConfig, key)) {
    throw new Error(`Unknown business setting: ${key}`);
  }
  const entry = businessConfig[key];
  return entry.status === "approved" ? entry.value : null;
}

const emailDetail = (id, label, address) => address && { id, icon: "mail", label, text: address, href: `mailto:${address}` };

/**
 * Every contact detail that may be shown, and nothing else. All pages use this
 * list, so an approved change above appears everywhere.
 *
 * @param {{ all?: boolean }} [options] `all` adds the second phone and the other addresses, for the contact page.
 */
export function getContactDetails({ all = false } = {}) {
  const phone = getApprovedBusinessValue("publicPhone");
  const whatsapp = getApprovedBusinessValue("whatsappNumber");
  const second = all ? getApprovedBusinessValue("secondaryPhone") : null;
  const others = all ? getApprovedBusinessValue("otherEmails") ?? [] : [];
  const instagram = getApprovedBusinessValue("instagramUrl");
  return [
    phone && { id: "phone", icon: "call", label: "Phone", text: formatPhone(phone), href: `tel:${phone}` },
    second && { id: "phone-2", icon: "call", label: "Second phone", text: formatPhone(second), href: `tel:${second}` },
    whatsapp && { id: "whatsapp", icon: "whatsapp", label: "WhatsApp chat", text: formatPhone(`+${whatsapp}`), href: `https://wa.me/${whatsapp}` },
    emailDetail("email", "General enquiries", getApprovedBusinessValue("generalEmail")),
    emailDetail("email-bookings", "Bookings and reservations", getApprovedBusinessValue("bookingEmail")),
    ...others.map((address) => emailDetail(address, "Email", address)),
    instagram && { id: "instagram", icon: "instagram", label: "Instagram", text: "@holidayhomehost", href: instagram },
  ].filter(Boolean);
}
