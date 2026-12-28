/**
 * Claims in Lodgify's texts that Holiday Home Host has not approved for this
 * website yet. A sentence that matches is not shown anywhere on the site.
 *
 * To publish one after the client's written approval, set `approved: true`. The
 * sentence then appears exactly as it stands in Lodgify. Amounts are never written
 * here. The full list, with the questions for the client, is in
 * docs/PENDING_PROPERTY_CONTENT.md.
 */
export const CLAIMS = [
  { id: "amounts", approved: false, pattern: /\bAED\s*[\d,.]+|[\d,.]+\s*(?:AED|dirhams?)\b|\d+\s*%/i },
  { id: "extra-charges", approved: false, pattern: /\b(?:additional|extra|replacement|violation)\s+(?:costs?|charges?|fees?)\b|\breplacement fees?\b|\bwill incur\b|\bfor an extra charge\b/i },
  { id: "deposit", approved: false, pattern: /\bdeposit\b/i },
  { id: "passport-copies", approved: false, pattern: /\bpassports?\b|\bcomply with this requirement\b/i },
  { id: "licensing", approved: false, pattern: /\blicen[sc]/i },
  { id: "round-the-clock", approved: false, pattern: /\b24\s*[/x]\s*7\b|\b24[- ]hours?\b|\balways available\b|\bavailable whenever\b|\brespond promptly\b/i },
  { id: "resort-rating", approved: false, pattern: /\b(?:five|5)[- ]star\b/i },
  { id: "travel-times", approved: false, pattern: /\b\d+\s*(?:min(?:ute)?s?|hours?)\b|\bminutes from\b|\bsteps from\b/i },
  { id: "booking-channels", approved: false, pattern: /\bairbnb\b|\bbooking(?:\.com| channels?)\b|\bvrbo\b|\bexpedia\b/i },
  { id: "support-details", approved: false, pattern: /\bcontact information\b|\bcheck[- ]?in message\b|^(?:- )?(?:phone|email|availability|in-person assistance)\b\s*[:–-]|\bshared before check-in\b/i },
];

/** One sentence or list item per entry. "1) …" and a run-on " - …" start a new one. */
export function splitSentences(text) {
  return text.split(/(?<=[.!?])\s+|\s+(?=\d\)\s)/).map((part) => part.replace(/^\d\)\s*/, "").trim()).filter(Boolean);
}

export const isWithheld = (sentence, claims = CLAIMS) => claims.some(({ approved, pattern }) => !approved && pattern.test(sentence));

/** The text without its unapproved sentences. An empty string when none is left. */
export function publicText(text, claims = CLAIMS) {
  const kept = splitSentences(text ?? "").filter((sentence) => !isWithheld(sentence, claims));
  const result = kept.join(" ").trim();
  return /^[-–]?$/.test(result) ? "" : result;
}
