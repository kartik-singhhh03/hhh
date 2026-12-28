const DIGITS = /^[1-9]\d{7,14}$/;

/** A wa.me link with a first message, or null when the number is not a full international one. */
export function buildWhatsAppUrl(number, message) {
  if (!DIGITS.test(number ?? "")) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** The first message. The visitor can change it before sending. */
export const WHATSAPP_GREETING = "Hello Holiday Home Host! I'd like to know more about your holiday homes.";
