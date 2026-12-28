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
  // The number the company publishes on its own website, read on 28 December 2026.
  publicPhone: approved("+971501522647"),
  // A mobile number is not proof of WhatsApp. When the client confirms the number, write
  // approved("971…"), digits only. The floating button and all WhatsApp links then appear.
  whatsappNumber: pending(),
  // Three addresses are in use: hello@, reservations@ and info@. None is confirmed.
  enquiryEmail: pending(),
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

/**
 * Every contact detail that may be shown, and nothing else. All pages use this
 * list, so an approved change above appears everywhere.
 */
export function getContactDetails() {
  const phone = getApprovedBusinessValue("publicPhone");
  const whatsapp = getApprovedBusinessValue("whatsappNumber");
  const email = getApprovedBusinessValue("enquiryEmail");
  const instagram = getApprovedBusinessValue("instagramUrl");
  return [
    phone && { id: "phone", icon: "call", label: "Phone", text: formatPhone(phone), href: `tel:${phone}` },
    whatsapp && { id: "whatsapp", icon: "whatsapp", label: "WhatsApp", text: formatPhone(`+${whatsapp}`), href: `https://wa.me/${whatsapp}` },
    email && { id: "email", icon: "mail", label: "Email", text: email, href: `mailto:${email}` },
    instagram && { id: "instagram", icon: "instagram", label: "Instagram", text: "@holidayhomehost", href: instagram },
  ].filter(Boolean);
}
