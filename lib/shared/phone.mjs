import { getCountries, getCountryCallingCode, parsePhoneNumberFromString } from "libphonenumber-js/min";

/**
 * Telephone numbers, checked with Google's number rules (libphonenumber). The browser
 * and the server use the same check. A number is always passed on in the international
 * E.164 form, for example "+971501522647".
 */
export const DEFAULT_COUNTRY = "IN";

/** Shown first in the list, before the alphabet. */
const FIRST = ["AE", "IN"];

/** Every country that has telephone numbers: [{ code: "AE", name: "United Arab Emirates", dial: "+971" }] */
export function listCountries() {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const all = getCountries().map((code) => ({ code, name: names.of(code) ?? code, dial: `+${getCountryCallingCode(code)}` }));
  const rank = ({ code }) => (FIRST.includes(code) ? FIRST.indexOf(code) : FIRST.length);
  return all.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "en"));
}

/** What the visitor typed, for the chosen country → { e164, country }, or null when it is not a real number. */
export function readPhone(text, country) {
  const number = parsePhoneNumberFromString(String(text), country);
  return number?.isValid() ? { e164: number.number, country: number.country ?? country } : null;
}

/** True only for a complete, valid international number in E.164 form. */
export const isE164 = (value) => /^\+[1-9]\d{6,14}$/.test(value) && readPhone(value)?.e164 === value;

/** "+971501522647" → "+971 50 152 2647" */
export const formatInternational = (e164) => parsePhoneNumberFromString(e164)?.formatInternational() ?? e164;
