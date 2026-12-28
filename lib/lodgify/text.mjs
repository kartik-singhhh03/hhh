/** Turns Lodgify text into safe plain text. The output never contains HTML. */

const MAX_LENGTH = 20_000;
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", bull: "•", deg: "°", eacute: "é" };

function decodeEntities(text) {
  return text.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (match, body) => {
    if (body[0] !== "#") return ENTITIES[body.toLowerCase()] ?? match;
    const code = /^#x/i.test(body) ? parseInt(body.slice(2), 16) : Number(body.slice(1));
    const valid = code >= 32 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
    return valid ? String.fromCodePoint(code) : "";
  });
}

function stripTags(text) {
  return text
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/<(script|style|iframe|object|svg|template|noscript)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li\b[^>]*>\s*(?:<p\b[^>]*>\s*)?/gi, "\n- ")
    .replace(/<\/?(?:p|div|ul|ol|li|h[1-6]|section|article|table|tr|blockquote)\b[^>]*>/gi, "\n")
    .replace(/<\/?[a-z!?][^>]*(?:>|$)/gi, "");
}

/*
 * Personal and unit-identifying details that an owner may type into free text.
 * This is a safety net. It errs towards removing too much.
 */
const PRIVATE_PATTERNS = [
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, // email
  /(?:\+|\b00)\d[\d\s().-]{7,}\d/g, // international phone
  /\b0?5\d[\s-]?\d{3}[\s-]?\d{4}\b/g, // UAE mobile
  /\bT\d+\s*[-–/]?\s*(?:flat|apt|apartment|unit)\s*(?:no\.?\s*|#\s*)?\d+\w*/gi, // T1-FLAT 101
  // Unit 101, Apt-10, Flat No. B-12, but not "Apartment 2 bedrooms"
  /\b(?:flat|unit|apt|apartment|villa|room)(?:\.?\s*(?:number|no\.?|#)?\s*|[-–])[a-z]?-?\d+\w*\b(?!\s*(?:bed|br\b|bath|guest|person|people|min|m\b|km|sq|%))/gi,
  /\b(?:tower|building|block|floor)\s*(?:number\s*|no\.?\s*|#\s*)?\d+\w*/gi,
  /\b[A-Z]-?\d{3,4}\b/g, // A-101
];

export function removePrivateDetails(text) {
  return PRIVATE_PATTERNS.reduce((result, pattern) => result.replace(pattern, ""), text);
}

export function containsPrivateDetails(text) {
  return removePrivateDetails(text) !== text;
}

/*
 * Building names. The approved policy is area, emirate and country only.
 * A building is recognised by the word that follows its name ("Bay Residences",
 * "Pacific Tower"). A name used alone cannot be recognised by itself, so it is
 * learned from the property's private address and city first.
 */
const BUILDING_WORD = "(?:[Tt]owers?|TOWERS?|[Rr]esidences?|RESIDENCES?|[Rr]esidency|[Bb]uildings?|BUILDINGS?)";
const NAME_WORD = "(?:(?!(?:The|This|Our|Your|Their|Each|Every|Luxury|New|In|At|Of|And|To|With)\\b)[A-Z][\\w’']*)";
const NAMED_BUILDING = `((?:${NAME_WORD}\\s+){1,3})${BUILDING_WORD}(?:\\s+${BUILDING_WORD})?(?:\\s+(?:[Nn]o\\.?\\s*)?\\d+[A-Z]?\\b)?`;
// Too ordinary to remove when they stand alone.
const ORDINARY = new Set(["bay", "sea", "beach", "marina", "island", "palm", "park", "view", "gulf", "coral", "royal", "grand", "ocean", "hayat", "marjan", "mina", "arab", "hamra"]);

/** Learns building names from private fields. Never return the result publicly. */
export function findBuildingNames(...privateTexts) {
  const names = new Set();
  for (const text of privateTexts) {
    if (typeof text !== "string") continue;
    for (const match of text.matchAll(new RegExp(NAMED_BUILDING, "g"))) {
      const name = match[1].trim();
      if (name.length >= 4 && !ORDINARY.has(name.toLowerCase())) names.add(name);
    }
  }
  return [...names];
}

export function removeBuildingNames(text, names = []) {
  if (typeof text !== "string") return text;
  let result = text
    .replace(new RegExp(`\\b([Ii]n|[Aa]t)\\s+${NAMED_BUILDING}`, "g"), "$1 a residence")
    .replace(new RegExp(NAMED_BUILDING, "g"), "residence");
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result
      .replace(new RegExp(`\\b${escaped}\\s*[-–,]\\s*`, "gi"), "") // "in Pacific - Marjan" → "in Marjan"
      .replace(new RegExp(`\\s*\\b${escaped}\\b`, "gi"), "");
  }
  return result.replace(/ {2,}/g, " ").trim();
}

/** True when text still names a building, by its form or by a known name. */
export function mentionsBuilding(text, names = []) {
  return (
    new RegExp(NAMED_BUILDING).test(text) ||
    names.some((name) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text))
  );
}

/** Rewrites building names, then drops any paragraph that still has one. */
export function toPublicParagraphs(text, names = []) {
  const kept = (text ?? "")
    .split("\n\n")
    .map((paragraph) => removeBuildingNames(paragraph, names))
    .filter((paragraph) => paragraph && !mentionsBuilding(paragraph, names));
  return kept.length ? kept.join("\n\n") : null;
}

/** Some owners type one long line with " - " between points. Restore the lines. */
function restoreLines(text) {
  if (text.includes("\n") || (text.match(/\s-\s?[A-Z]/g) ?? []).length < 3) return text;
  return text
    .replace(/([.!?:])\s+((?:[A-Z][\w&-]*:?(?:\s+(?:and|&|or|Or))?\s+){1,4})-\s?(?=[A-Z])/g, "$1\n\n$2\n\n- ")
    .replace(/\s+-\s?(?=[A-Z])/g, "\n\n- ")
    .split("\n\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n\n");
}

const RULES_HEADING = /^(?:.*\bhouse rules:|house rules\b.{0,40})$/i;

/**
 * Lodgify has no house-rules field. Owners write them in the description, under
 * a line that says so. Splits there; without that line there are no rules.
 */
export function splitHouseRules(text) {
  if (!text) return { description: null, houseRules: null };
  const parts = text
    .split("\n\n")
    .flatMap((part) => {
      // "…we will help. Please note the following house rules: Licensing: - …"
      const inline = /^(.*?)([^.!?]*\bhouse rules:)\s+(?=\S)/i.exec(part);
      return inline ? [inline[1].trim(), inline[2].trim(), part.slice(inline[0].length)] : [part];
    })
    .flatMap((part) => restoreLines(part).split("\n\n"))
    .filter(Boolean);
  const heading = parts.findIndex((part) => RULES_HEADING.test(part));
  if (heading === -1) return { description: parts.join("\n\n"), houseRules: null };
  const rules = parts.slice(heading + 1);
  return {
    description: parts.slice(0, heading).join("\n\n") || null,
    houseRules: rules.length ? rules : null,
  };
}

/** Keeps only the area parts of a place such as "Pacific Tower - Marjan Island". */
export function toGeneralArea(value, names = []) {
  const line = toPlainLine(value);
  if (!line) return null;
  const isBuilding = (part) =>
    new RegExp(`\\b${BUILDING_WORD}\\b`).test(part) ||
    names.some((name) => part.toLowerCase().includes(name.toLowerCase()));
  const parts = line.split(/\s*(?:\s[-–|/]\s|,|\|)\s*/).filter((part) => part && !isBuilding(part));
  return parts.join(" - ") || null;
}

/** One line of plain text, or null. */
export function toPlainLine(value) {
  const text = toPlainText(value);
  return text ? text.replace(/\s+/g, " ").trim() : null;
}

/** Plain text with paragraphs separated by a blank line, or null. */
export function toPlainText(value) {
  if (typeof value !== "string") return null;
  let text = value.slice(0, MAX_LENGTH);
  // Repeat, so that encoded or nested markup cannot survive one pass.
  for (let pass = 0; pass < 5; pass += 1) {
    const next = decodeEntities(stripTags(text));
    if (next === text) break;
    text = next;
  }
  text = removePrivateDetails(text.replace(/[<>]/g, ""))
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, " ");
  const paragraphs = text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").replace(/\s+([,.;:])/g, "$1").trim())
    .filter((line) => /[\p{L}\p{N}]/u.test(line));
  return paragraphs.length ? paragraphs.join("\n\n") : null;
}
