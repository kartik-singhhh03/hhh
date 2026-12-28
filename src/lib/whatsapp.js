const DIGITS = /^[1-9]\d{7,14}$/;

/** A wa.me link with a first message, or null when the number is not a full international one. */
export function buildWhatsAppUrl(number, message) {
  if (!DIGITS.test(number ?? "")) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

const OWNER_PAGES = new Set(["/property-owners", "/services", "/post-handover-services", "/how-it-works", "/commission", "/roi-calculator"]);

/** The first message, by page. The visitor can change it before sending. */
export function greetingFor(pathname, homeTitle) {
  if (homeTitle) return `Hello Holiday Home Host, I have a question about the ${homeTitle}.`;
  if (OWNER_PAGES.has(pathname)) return "Hello Holiday Home Host, I would like to talk about my property in Ras Al Khaimah.";
  return "Hello Holiday Home Host, I have a question about your holiday homes in Ras Al Khaimah.";
}
